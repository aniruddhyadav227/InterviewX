import { config, demoModeEnabled } from './config.js';
import { createApp } from './app.js';
import { createGeminiService } from './ai.js';
import { createDemoAiService, createDemoRepository } from './demo.js';
import { createFirestoreRepository, getFirebaseServices } from './firebase.js';
import { fileURLToPath } from 'node:url';

let auth = null;
let interviews = null;
try {
  const services = getFirebaseServices();
  auth = services.auth;
  interviews = createFirestoreRepository(services.db);
} catch (error) {
  console.warn(error.message);
}

const app = createApp({
  auth,
  interviews,
  ai: createGeminiService(),
  demoMode: demoModeEnabled,
  demoInterviews: demoModeEnabled ? createDemoRepository() : null,
  demoAi: demoModeEnabled ? createDemoAiService() : null,
  origin: config.CLIENT_ORIGIN,
  staticDirectory: config.NODE_ENV === 'production'
    ? fileURLToPath(new URL('../client/dist/', import.meta.url))
    : undefined,
  trustProxyHops: config.TRUST_PROXY_HOPS,
});

app.listen(config.PORT, '0.0.0.0', () => {
  console.log(`InterviewX API listening on http://localhost:${config.PORT}`);
});
