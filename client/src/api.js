import { auth } from './firebase';

export async function api(path, options = {}) {
  const demoSession = window.sessionStorage.getItem('interviewx-demo-session');
  const token = demoSession
    ? `demo:${demoSession}`
    : auth?.currentUser ? await auth.currentUser.getIdToken() : null;
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || 'Something went wrong. Please try again.');
  }
  return body;
}
