import fs from 'node:fs';
import path from 'node:path';
import admin, { type app as FirebaseApp, type auth as FirebaseAuth } from 'firebase-admin';
import { env } from './env';

let firebaseApp: FirebaseApp.App | null = null;

function resolveServiceAccount(): admin.ServiceAccount {
  // Option A: Local service account JSON file path
  if (env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim()) {
    const resolvedPath = path.resolve(process.cwd(), env.FIREBASE_SERVICE_ACCOUNT_PATH.trim());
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
    env.FIREBASE_PROJECT_ID?.trim() &&
    env.FIREBASE_CLIENT_EMAIL?.trim() &&
    env.FIREBASE_PRIVATE_KEY?.trim()
  ) {
    return {
      projectId: env.FIREBASE_PROJECT_ID.trim(),
      clientEmail: env.FIREBASE_CLIENT_EMAIL.trim(),
      privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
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
