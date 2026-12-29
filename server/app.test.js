import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from './app.js';

function makeHarness({ demoMode = false, staticDirectory } = {}) {
  const records = new Map();
  let nextId = 0;
  const interviews = {
    async create(uid, interview) {
      const record = { ...interview, id: `session-${++nextId}` };
      records.set(`${uid}/${record.id}`, record);
      return record;
    },
    async list(uid) {
      return [...records.entries()].filter(([key]) => key.startsWith(`${uid}/`)).map(([, item]) => item);
    },
    async get(uid, id) {
      return records.get(`${uid}/${id}`) || null;
    },
    async update(uid, id, fields) {
      const key = `${uid}/${id}`;
      const current = records.get(key);
      if (!current) throw new Error('Missing interview');
      const updated = { ...current, ...fields };
      records.set(key, updated);
      return updated;
    },
  };
  const ai = {
    async generateQuestions() {
      return ['Tell me about a technical challenge you solved.', 'How do you approach collaboration?', 'What would you improve in a recent project?'];
    },
    async evaluateAnswer() {
      return { score: 82, summary: 'Clear and relevant.', strengths: ['Good context'], improvements: ['Add a measurable result'], sampleAnswer: 'I would explain the situation, action, and outcome.' };
    },
  };
  const app = createApp({
    auth: { async verifyIdToken(token) {
      if (!token.startsWith('user:')) throw new Error('Invalid token');
      return { uid: token.slice('user:'.length) };
    } },
    interviews,
    ai,
    demoMode,
    demoInterviews: interviews,
    demoAi: ai,
    staticDirectory,
  });
  return { app, interviews, ai };
}

async function withServer(app, run) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

const authHeaders = { Authorization: 'Bearer user:alice', 'Content-Type': 'application/json' };

test('requires a Firebase bearer token for interview data', async () => {
  const { app } = makeHarness();
  await withServer(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/interviews`);
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: 'Sign in to continue.' });
  });
});

test('allows an isolated demo session only when demo mode is enabled', async () => {
  const { app } = makeHarness({ demoMode: true });
  const sessionId = '123e4567-e89b-42d3-a456-426614174000';
  const demoHeaders = { Authorization: `Bearer demo:${sessionId}`, 'Content-Type': 'application/json' };
  await withServer(app, async (baseUrl) => {
    const createdResponse = await fetch(`${baseUrl}/api/interviews`, {
      method: 'POST', headers: demoHeaders,
      body: JSON.stringify({ category: 'hr', role: 'Designer', level: 'entry', count: 3 }),
    });
    assert.equal(createdResponse.status, 201);
    const { interview } = await createdResponse.json();

    const listResponse = await fetch(`${baseUrl}/api/interviews`, { headers: demoHeaders });
    assert.equal((await listResponse.json()).interviews.length, 1);

    const otherDemoResponse = await fetch(`${baseUrl}/api/interviews/${interview.id}`, {
      headers: { Authorization: 'Bearer demo:123e4567-e89b-42d3-a456-426614174001' },
    });
    assert.equal(otherDemoResponse.status, 404);
  });
});

test('rejects demo tokens when demo mode is disabled', async () => {
  const { app } = makeHarness();
  await withServer(app, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/interviews`, {
      headers: { Authorization: 'Bearer demo:123e4567-e89b-42d3-a456-426614174000' },
    });
    assert.equal(response.status, 401);
  });
});

test('serves the built client for production page routes', async () => {
  const staticDirectory = await mkdtemp(path.join(tmpdir(), 'interviewx-static-'));
  try {
    await writeFile(path.join(staticDirectory, 'index.html'), '<!doctype html><title>InterviewX test</title>');
    const { app } = makeHarness({ staticDirectory });
    await withServer(app, async (baseUrl) => {
      const rootResponse = await fetch(baseUrl);
      assert.equal(rootResponse.status, 200);
      assert.match(rootResponse.headers.get('content-type'), /text\/html/);
      assert.match(await rootResponse.text(), /InterviewX test/);
    });
  } finally {
    await rm(staticDirectory, { recursive: true, force: true });
  }
});

test('generates a session, evaluates answers, and keeps records scoped to the signed-in user', async () => {
  const { app, ai } = makeHarness();
  let receivedInput;
  ai.generateQuestions = async (input) => {
    receivedInput = input;
    return ['Tell me about a technical challenge you solved.', 'How do you approach collaboration?', 'What would you improve in a recent project?'];
  };
  await withServer(app, async (baseUrl) => {
    const createResponse = await fetch(`${baseUrl}/api/interviews`, {
      method: 'POST', headers: authHeaders,
      body: JSON.stringify({ category: 'technical', role: 'Backend Engineer', level: 'mid', count: 3 }),
    });
    assert.equal(createResponse.status, 201);
    const { interview } = await createResponse.json();
    assert.equal(interview.questions.length, 3);
    assert.equal(receivedInput.role, 'Backend Engineer');

    const answerResponse = await fetch(`${baseUrl}/api/interviews/${interview.id}/answers`, {
      method: 'POST', headers: authHeaders,
      body: JSON.stringify({ questionIndex: 0, answer: 'I isolated the issue, tested a fix, and shared the result with my team.' }),
    });
    assert.equal(answerResponse.status, 200);
    const answered = await answerResponse.json();
    assert.equal(answered.evaluation.score, 82);
    assert.equal(answered.interview.averageScore, 82);
    assert.equal(answered.interview.answers[0].answer.startsWith('I isolated'), true);

    const otherUserResponse = await fetch(`${baseUrl}/api/interviews/${interview.id}`, {
      headers: { Authorization: 'Bearer user:bob' },
    });
    assert.equal(otherUserResponse.status, 404);
  });
});

test('rejects invalid interview inputs and answer question indexes', async () => {
  const { app } = makeHarness();
  await withServer(app, async (baseUrl) => {
    const invalidCreate = await fetch(`${baseUrl}/api/interviews`, {
      method: 'POST', headers: authHeaders,
      body: JSON.stringify({ category: 'other', role: 'X', level: 'mid', count: 99 }),
    });
    assert.equal(invalidCreate.status, 400);

    const createResponse = await fetch(`${baseUrl}/api/interviews`, {
      method: 'POST', headers: authHeaders,
      body: JSON.stringify({ category: 'hr', role: 'Program Manager', level: 'senior', count: 3 }),
    });
    const { interview } = await createResponse.json();
    const invalidAnswer = await fetch(`${baseUrl}/api/interviews/${interview.id}/answers`, {
      method: 'POST', headers: authHeaders,
      body: JSON.stringify({ questionIndex: 7, answer: 'This is a sufficiently long answer.' }),
    });
    assert.equal(invalidAnswer.status, 400);
    assert.deepEqual(await invalidAnswer.json(), { error: 'That question does not exist in this interview.' });
  });
});
