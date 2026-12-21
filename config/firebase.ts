import fs from 'node:fs';
import path from 'node:path';
import admin, { type app as FirebaseApp, type auth as FirebaseAuth } from 'firebase-admin';

let firebaseApp: FirebaseApp.App | null = null;

export function hasFirebaseConfig(): boolean {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim()) {
    return true;
  }
  return Boolean(
    process.env.FIREBASE_PROJECT_ID?.trim() &&
      process.env.FIREBASE_CLIENT_EMAIL?.trim() &&
      process.env.FIREBASE_PRIVATE_KEY?.trim(),
  );
}

function resolveServiceAccount(): admin.ServiceAccount {
  // Option A: Local service account JSON file path
  if (process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim()) {
    const resolvedPath = path.resolve(
      process.cwd(),
      process.env.FIREBASE_SERVICE_ACCOUNT_PATH.trim(),
    );
    if (!fs.existsSync(resolvedPath)) {
      throw new Error(
        `Firebase service account file not found at "${resolvedPath}". ` +
          'Download it from Firebase Console -> Project Settings -> Service accounts.',
      );
    }
    const raw = fs.readFileSync(resolvedPath, 'utf-8');
    return JSON.parse(raw) as admin.ServiceAccount;
  }

  // Option B: Inline environment variables (recommended for production/CI)
  if (
    process.env.FIREBASE_PROJECT_ID?.trim() &&
    process.env.FIREBASE_CLIENT_EMAIL?.trim() &&
    process.env.FIREBASE_PRIVATE_KEY?.trim()
  ) {
    return {
      projectId: process.env.FIREBASE_PROJECT_ID.trim(),
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL.trim(),
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    };
  }

  throw new Error(
    'Firebase Admin credentials are not configured. ' +
      'Set FIREBASE_SERVICE_ACCOUNT_PATH or FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY in .env.',
  );
}

export function getFirebaseAuth(): FirebaseAuth.Auth {
  if (!firebaseApp) {
    if (admin.apps.length > 0 && admin.apps[0]) {
      firebaseApp = admin.apps[0];
    } else {
      const serviceAccount = resolveServiceAccount();
      firebaseApp = admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
    }
  }
  return firebaseApp.auth();
}
