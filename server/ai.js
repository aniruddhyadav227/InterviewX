import { z } from 'zod';
import { config } from './config.js';

const questionsSchema = z.object({
  questions: z.array(z.string().trim().min(12).max(500)).min(1).max(8),
});

const evaluationSchema = z.object({
  score: z.number().min(0).max(100),
  summary: z.string().trim().min(1).max(700),
  strengths: z.array(z.string().trim().min(1).max(240)).max(5),
  improvements: z.array(z.string().trim().min(1).max(240)).max(5),
  sampleAnswer: z.string().trim().min(1).max(1600),
});

function extractJson(text) {
  const normalized = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const firstBrace = normalized.indexOf('{');
  const lastBrace = normalized.lastIndexOf('}');
  if (firstBrace < 0 || lastBrace < firstBrace) throw new Error('The AI returned an unreadable response.');
  return JSON.parse(normalized.slice(firstBrace, lastBrace + 1));
}

function validateAiResponse(schema, payload) {
  try {
    return schema.parse(payload);
  } catch {
    throw Object.assign(new Error('The AI returned an unexpected response. Please try again.'), { status: 502 });
  }
}

export function createGeminiService({ apiKey = config.GEMINI_API_KEY, model = config.GEMINI_MODEL, fetchFn = fetch } = {}) {
  async function generate(prompt) {
    if (!apiKey) throw Object.assign(new Error('AI feedback is not configured. Add GEMINI_API_KEY to the server environment.'), { status: 503 });
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    let response;
    try {
      response = await fetchFn(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.65 },
        }),
        signal: AbortSignal.timeout(30000),
      });
    } catch (error) {
      const timedOut = error.name === 'TimeoutError';
      throw Object.assign(
        new Error(timedOut ? 'The AI service took too long to respond. Please try again.' : 'The AI service is temporarily unavailable. Please try again.'),
        { status: timedOut ? 504 : 502 },
      );
    }
    if (!response.ok) {
      console.error(`Gemini request failed (${response.status}).`);
      throw Object.assign(new Error('The AI service could not complete this request. Please try again.'), { status: 502 });
    }
    try {
      const payload = await response.json();
      const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('');
      if (!text) throw new Error('Empty AI response');
      return extractJson(text);
    } catch {
      throw Object.assign(new Error('The AI returned an unreadable response. Please try again.'), { status: 502 });
    }
  }

  return {
    async generateQuestions({ category, role, level, count }) {
      const categoryName = category === 'technical' ? 'technical' : 'human resources and behavioral';
      const result = await generate(
        `You are a thoughtful interview coach. Create exactly ${count} distinct ${categoryName} interview questions for a ${level} candidate applying for "${role}". Questions must be specific, fair, and clearly worded. Return JSON only: {"questions":["..."]}.`,
      );
      const questions = validateAiResponse(questionsSchema, result).questions;
      if (questions.length !== count) {
        throw Object.assign(new Error('The AI did not return the requested number of questions. Please try again.'), { status: 502 });
      }
      return questions;
    },
    async evaluateAnswer({ category, role, level, question, answer }) {
      const result = await generate(
        `You are an evidence-based interview coach. Assess this ${category} interview response for a ${level} candidate interviewing for "${role}". Score relevance, clarity, completeness, and (for technical responses) correctness. Be constructive and specific. Do not reward length alone. The score is 0-100. Return valid JSON only, matching this shape exactly: {"score":0,"summary":"...","strengths":["..."],"improvements":["..."],"sampleAnswer":"..."}.\n\nQuestion: ${question}\nCandidate answer: ${answer}`,
      );
      return validateAiResponse(evaluationSchema, result);
    },
  };
}

export { evaluationSchema, questionsSchema };
