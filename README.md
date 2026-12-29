# InterviewX

InterviewX is a full-stack interview practice app: React + Vite client, Express API, Firebase Authentication and Firestore, and server-side Google Gemini question generation and answer coaching.

## Requirements

- Node.js 22 or newer and npm
- A Firebase project with Email/Password Authentication enabled and a Firestore database
- A Google Gemini API key from [Google AI Studio](https://aistudio.google.com/app/apikey)

## Configure

1. Copy `.env.example` to `.env` in the project root.
2. In Firebase Console, create a Web app and fill in `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_APP_ID`.
3. In **Authentication → Sign-in method**, enable **Email/Password**.
4. Create a Firestore database. The API stores interview records at `users/{uid}/interviews/{interviewId}`.
5. Add a Firebase Admin service account JSON to `FIREBASE_SERVICE_ACCOUNT_JSON`, or set `GOOGLE_APPLICATION_CREDENTIALS` to its absolute path. Prefer Application Default Credentials in managed production environments. The server identity needs permission to use Firebase Authentication and read/write Firestore.
6. Add your Google AI Studio key to `GEMINI_API_KEY`. The key stays on the server; do not rename it to a `VITE_` variable. `GEMINI_MODEL` defaults to `gemini-2.5-flash`.

The Firebase Web config is public client configuration, not an Admin credential. Never commit `.env` or expose service-account JSON / Gemini keys. Rotate any credentials that have accidentally been exposed.

## Install and run

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The API listens on port `8787`; Vite proxies `/api` requests to it. Without Firebase Web config the frontend stays usable as a setup/sign-in screen. Without Firebase Admin credentials the API starts in a degraded state and reports authentication as unavailable. Gemini-backed features return a clear configuration error until `GEMINI_API_KEY` is set.

For a live single-service deployment, push this repository to GitHub and use the included [`render.yaml`](./render.yaml) Blueprint at [Render](https://render.com/deploy?repo=https://github.com/aniruddhyadav227/InterviewX). Render builds the Vite client and serves it from Express, with `/api` handled by the same HTTPS service. During Blueprint setup, provide the Firebase web config, Firebase Admin service-account JSON, and Gemini API key when prompted; these are required for live sign-in and AI features. The blueprint uses the free web-service plan, which may spin down when idle. For other production hosts, build with `npm run build`, serve `client/dist` from Express or a static host, set `CLIENT_ORIGIN` to the exact client origin, configure `TRUST_PROXY_HOPS` for your proxy, keep server secrets in the provider's secret manager, enable HTTPS, and use least-privilege Firebase credentials.

## Workflows

- Create an account and sign in with Firebase Email/Password.
- In development, choose **Skip login · Try demo mode** on the sign-in screen to explore without cloud credentials. Demo sessions use isolated, in-memory sample data and deterministic sample feedback; they do not call Firebase or Gemini and reset when the API restarts. Demo login is disabled in production. Set `ENABLE_DEMO_MODE=false` to disable demo API access, or `VITE_DEMO_MODE=false` to hide the development button.
- Create a technical or People & HR interview for a role and experience level.
- Generate 3, 5, or 8 role-specific questions with Gemini.
- Submit an answer for each question and receive a score, specific feedback, improvement suggestions, and a sample answer.
- Reopen sessions and see progress, average score, and history filters.

In normal mode, every API route except `/api/health` requires a Firebase ID token. Firestore records are scoped to the verified token UID; the API does not accept a client-supplied UID. Development demo tokens are accepted only when demo mode is enabled, are scoped to a random demo session, and use an isolated in-memory repository. Request bodies are validated, payload sizes and request rates are limited, and the Gemini key is only used by the server.

`server/firestore.rules` denies direct client access to Firestore. Deploy those rules if the project uses the provided data model; the backend uses Firebase Admin, which is not governed by client security rules.

## Checks

```bash
npm test
npm run build
```
