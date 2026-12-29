function sampleEvaluation(score, role) {
  return {
    score,
    summary: 'This sample score is for trying the interview workflow. Real Gemini feedback will be available after you configure your API key.',
    strengths: ['You addressed the question directly.', 'Your answer gives the interviewer a useful starting point.'],
    improvements: ['Add a concrete example and your specific contribution.', 'Close with a measurable outcome or what you learned.'],
    sampleAnswer: `For a ${role} example, briefly explain the situation, the action you personally took, and the result. Add specific details so the interviewer can understand your impact.`,
  };
}

function seedInterview(id, category, role, level, question, score, ageInDays) {
  const updatedAt = new Date(Date.now() - ageInDays * 86_400_000).toISOString();
  return {
    id,
    category,
    role,
    level,
    questions: [
      question,
      `Tell me about a time you had to make a difficult decision as a ${role}.`,
      'What would you like to learn or improve in your next role?',
    ],
    answers: {
      0: {
        answer: 'I gathered context, compared a few options, and worked with my team on a practical solution. We reviewed the outcome and documented what we learned.',
        evaluation: sampleEvaluation(score, role),
      },
    },
    averageScore: score,
    createdAt: updatedAt,
    updatedAt,
  };
}

export function createDemoRepository() {
  const records = new Map();
  const seededUsers = new Set();
  let nextId = 0;

  function collectionFor(uid) {
    if (!seededUsers.has(uid)) {
      const technical = seedInterview(
        'demo-technical', 'technical', 'Frontend Engineer', 'mid',
        'How would you make a complex interface feel fast and responsive?', 82, 2,
      );
      const hr = seedInterview(
        'demo-people', 'hr', 'Product Manager', 'senior',
        'Tell me about a time you aligned people around a difficult decision.', 88, 5,
      );
      records.set(`${uid}/${technical.id}`, technical);
      records.set(`${uid}/${hr.id}`, hr);
      seededUsers.add(uid);
    }
    return uid;
  }

  return {
    async create(uid, interview) {
      collectionFor(uid);
      const record = { ...interview, id: `demo-session-${++nextId}` };
      records.set(`${uid}/${record.id}`, record);
      return record;
    },
    async list(uid) {
      collectionFor(uid);
      return [...records.entries()]
        .filter(([key]) => key.startsWith(`${uid}/`))
        .map(([, item]) => item)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 50);
    },
    async get(uid, id) {
      collectionFor(uid);
      return records.get(`${uid}/${id}`) || null;
    },
    async update(uid, id, fields) {
      collectionFor(uid);
      const key = `${uid}/${id}`;
      const current = records.get(key);
      if (!current) throw new Error('Demo interview no longer exists.');
      const updated = { ...current, ...fields };
      records.set(key, updated);
      return updated;
    },
  };
}

export function createDemoAiService() {
  return {
    async generateQuestions({ category, role, count }) {
      const questions = category === 'technical'
        ? [
          `How would you break down a challenging problem you might face as a ${role}?`,
          `What trade-offs would you consider when designing a solution for a ${role} project?`,
          `Tell me about a piece of work you would improve if you could revisit it today.`,
          `How do you make sure your work is reliable and easy for others to maintain?`,
          `Describe a time you had to learn a new tool or concept to get a project moving.`,
          `How would you investigate an issue that is difficult to reproduce?`,
          `How do you balance a quick delivery with long-term quality?`,
          `What would you measure to know that your solution is working well?`,
        ]
        : [
          `Tell me about a time you handled a disagreement with a teammate.`,
          `How do you decide what to prioritize when several people need your help?`,
          `Describe a piece of feedback that changed how you work.`,
          `Tell me about a time you had to adapt to a change you did not expect.`,
          `How do you build trust with a new team?`,
          `Describe a mistake you made and how you handled it.`,
          `What kind of team environment helps you do your best work?`,
          `Tell me about a time you helped a group move through uncertainty.`,
        ];
      return questions.slice(0, count);
    },
    async evaluateAnswer({ role, answer }) {
      const wordCount = answer.trim().split(/\s+/).filter(Boolean).length;
      const score = Math.max(55, Math.min(94, 58 + Math.floor(wordCount / 4)));
      return sampleEvaluation(score, role);
    },
  };
}
