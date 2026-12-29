import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import path from 'node:path';
import { z } from 'zod';

const createInterviewSchema = z.object({
  category: z.enum(['technical', 'hr']),
  role: z.string().trim().min(2).max(100),
  level: z.enum(['entry', 'mid', 'senior']),
  count: z.number().int().min(3).max(8),
});
const answerSchema = z.object({
  questionIndex: z.number().int().min(0).max(7),
  answer: z.string().trim().min(10).max(5000),
});

export function createApp({
  auth, interviews, ai, demoMode = false, demoInterviews, demoAi, origin = 'http://localhost:5173',
  staticDirectory, trustProxyHops = 0,
}) {
  const app = express();
  app.disable('x-powered-by');
  if (trustProxyHops > 0) app.set('trust proxy', trustProxyHops);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        connectSrc: ["'self'", 'https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com'],
        styleSrc: ["'self'", "'unsafe-inline'"],
      },
    },
  }));
  app.use(cors({ origin, methods: ['GET', 'POST'], allowedHeaders: ['Content-Type', 'Authorization'] }));
  app.use(express.json({ limit: '20kb' }));
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 40, standardHeaders: 'draft-7', legacyHeaders: false }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

  app.use('/api', async (req, res, next) => {
    if (req.path === '/health') return next();
    const match = req.get('authorization')?.match(/^Bearer (.+)$/i);
    if (!match) return res.status(401).json({ error: 'Sign in to continue.' });
    const demoToken = match[1].match(/^demo:([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i);
    if (demoMode && demoToken) {
      req.user = { uid: `demo-${demoToken[1].toLowerCase()}`, isDemo: true };
      return next();
    }
    if (!auth) return res.status(503).json({ error: 'Authentication is not configured on this server.' });
    try {
      const decoded = await auth.verifyIdToken(match[1]);
      req.user = { uid: decoded.uid };
      return next();
    } catch {
      return res.status(401).json({ error: 'Your session has expired. Sign in again.' });
    }
  });

  app.get('/api/interviews', async (req, res, next) => {
    try {
      const repository = req.user.isDemo ? demoInterviews : interviews;
      const items = await repository.list(req.user.uid);
      return res.json({ interviews: items });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/interviews', async (req, res, next) => {
    const parsed = createInterviewSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Check the role, interview type, level, and question count.' });
    try {
      const { category, role, level, count } = parsed.data;
      const questionService = req.user.isDemo ? demoAi : ai;
      const repository = req.user.isDemo ? demoInterviews : interviews;
      const questions = await questionService.generateQuestions(parsed.data);
      const now = new Date().toISOString();
      const record = await repository.create(req.user.uid, {
        category, role, level, questions, answers: {}, createdAt: now, updatedAt: now,
      });
      return res.status(201).json({ interview: record });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/interviews/:id', async (req, res, next) => {
    try {
      const repository = req.user.isDemo ? demoInterviews : interviews;
      const interview = await repository.get(req.user.uid, req.params.id);
      return interview
        ? res.json({ interview })
        : res.status(404).json({ error: 'Interview not found.' });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/interviews/:id/answers', async (req, res, next) => {
    const parsed = answerSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Enter an answer of at least 10 characters.' });
    try {
      const repository = req.user.isDemo ? demoInterviews : interviews;
      const evaluationService = req.user.isDemo ? demoAi : ai;
      const interview = await repository.get(req.user.uid, req.params.id);
      if (!interview) return res.status(404).json({ error: 'Interview not found.' });
      const { questionIndex, answer } = parsed.data;
      const question = interview.questions[questionIndex];
      if (!question) return res.status(400).json({ error: 'That question does not exist in this interview.' });
      const evaluation = await evaluationService.evaluateAnswer({
        category: interview.category, role: interview.role, level: interview.level, question, answer,
      });
      const answers = { ...interview.answers, [questionIndex]: { answer, evaluation } };
      const scores = Object.values(answers).map((entry) => entry.evaluation.score);
      const updated = await repository.update(req.user.uid, interview.id, {
        answers,
        averageScore: Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length),
        updatedAt: new Date().toISOString(),
      });
      return res.json({ interview: updated, evaluation });
    } catch (error) {
      return next(error);
    }
  });

  if (staticDirectory) {
    app.use(express.static(staticDirectory, { index: false }));
    app.get('*', (req, res, next) => {
      if (req.path === '/api' || req.path.startsWith('/api/')) return next();
      return res.sendFile(path.join(staticDirectory, 'index.html'), { headers: { 'Cache-Control': 'no-cache' } }, (error) => {
        if (error) next(error);
      });
    });
  }

  app.use((error, _req, res, _next) => {
    if (error instanceof z.ZodError) return res.status(400).json({ error: 'The request could not be validated.' });
    if (error.status && error.status < 500) return res.status(error.status).json({ error: error.message });
    if ([502, 503, 504].includes(error.status)) return res.status(error.status).json({ error: error.message });
    console.error('Unhandled API error:', error);
    return res.status(500).json({ error: 'An unexpected error occurred. Please try again.' });
  });

  return app;
}
