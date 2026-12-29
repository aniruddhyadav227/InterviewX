import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { config } from './config.js';

let firebaseServices;

export function getFirebaseServices() {
  if (firebaseServices) return firebaseServices;
  if (getApps().length) {
    firebaseServices = { auth: getAuth(), db: getFirestore() };
    return firebaseServices;
  }

  const projectId = config.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT;
  const credentialJson = config.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (credentialJson) {
    let serviceAccount;
    try {
      serviceAccount = JSON.parse(credentialJson);
    } catch {
      throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON must be valid JSON.');
    }
    initializeApp({
      credential: cert(serviceAccount),
      ...(projectId ? { projectId } : {}),
    });
  } else {
    try {
      initializeApp({
        credential: applicationDefault(),
        ...(projectId ? { projectId } : {}),
      });
    } catch (error) {
      throw new Error(`Firebase Admin credentials are unavailable: ${error.message}`);
    }
  }

  firebaseServices = { auth: getAuth(), db: getFirestore() };
  return firebaseServices;
}

export function createFirestoreRepository(db) {
  const collectionFor = (uid) => db.collection('users').doc(uid).collection('interviews');
  return {
    async create(uid, interview) {
      const ref = collectionFor(uid).doc();
      const record = { ...interview, id: ref.id };
      await ref.set(record);
      return record;
    },
    async list(uid) {
      const snapshot = await collectionFor(uid).orderBy('updatedAt', 'desc').limit(50).get();
      return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    },
    async get(uid, id) {
      const doc = await collectionFor(uid).doc(id).get();
      return doc.exists ? { id: doc.id, ...doc.data() } : null;
    },
    async update(uid, id, fields) {
      const ref = collectionFor(uid).doc(id);
      await ref.update(fields);
      const updated = await ref.get();
      return { id: updated.id, ...updated.data() };
    },
  };
}
