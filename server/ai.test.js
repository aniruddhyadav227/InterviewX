import test from 'node:test';
import assert from 'node:assert/strict';
import { createGeminiService } from './ai.js';

function responseWith(text) {
  return new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text }] } }],
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

test('sends the Gemini key server-side and returns the requested questions', async () => {
  const expected = [
    'How would you design a reliable background job processor?',
    'Tell me about a difficult production issue you resolved.',
    'How do you decide what to test in a new service?',
  ];
  let requestUrl;
  let requestOptions;
  const ai = createGeminiService({
    apiKey: 'server-only-secret',
    fetchFn: async (url, options) => {
      requestUrl = url;
      requestOptions = options;
      return responseWith(JSON.stringify({ questions: expected }));
    },
  });

  const questions = await ai.generateQuestions({
    category: 'technical', role: 'Backend Engineer', level: 'mid', count: 3,
  });

  assert.deepEqual(questions, expected);
  assert.equal(new URL(requestUrl).search, '');
  assert.equal(requestOptions.headers['x-goog-api-key'], 'server-only-secret');
  assert.match(JSON.parse(requestOptions.body).contents[0].parts[0].text, /Backend Engineer/);
});

test('rejects malformed Gemini output with a gateway error', async () => {
  const ai = createGeminiService({
    apiKey: 'test-key',
    fetchFn: async () => responseWith(JSON.stringify({ questions: ['Only one question'] })),
  });
  await assert.rejects(
    ai.generateQuestions({ category: 'hr', role: 'Designer', level: 'entry', count: 3 }),
    (error) => error.status === 502,
  );
});

test('returns a clear configuration error when Gemini is not configured', async () => {
  const ai = createGeminiService({ apiKey: '' });
  await assert.rejects(
    ai.evaluateAnswer({ category: 'hr', role: 'Designer', level: 'entry', question: 'Tell me about yourself.', answer: 'I enjoy solving customer problems.' }),
    (error) => error.status === 503 && /GEMINI_API_KEY/.test(error.message),
  );
});
