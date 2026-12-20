import type { RequestHandler } from 'express';
import { getFirebaseAuth } from '../config/firebase';
import { prisma } from '../config/prisma';
import { HttpError } from './error.middleware';

function extractBearerToken(authHeader?: string): string | null {
  if (!authHeader) {
    return null;
  }
  const [scheme, token] = authHeader.split(' ');
  if (scheme !== 'Bearer' || !token?.trim()) {
    return null;
  }
  return token.trim();
}

/**
 * Verifies the Firebase ID token from `Authorization: Bearer <token>`
 * and attaches the decoded token to `req.firebaseUser`.
 */
export const requireFirebaseAuth: RequestHandler = async (req, _res, next) => {
  const idToken = extractBearerToken(req.headers.authorization);
  if (!idToken) {
    return next(new HttpError(401, 'Missing or invalid Authorization Bearer token.'));
  }

  try {
    const decoded = await getFirebaseAuth().verifyIdToken(idToken);
    req.firebaseUser = decoded;
    return next();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid or expired Firebase ID token.';
    const isConfigError =
      message.includes('Firebase Admin credentials') ||
      message.includes('service account file not found');
    return next(
      new HttpError(
        isConfigError ? 500 : 401,
        isConfigError ? message : 'Invalid or expired Firebase ID token.',
      ),
    );
  }
};

/**
 * Resolves the authenticated Firebase user to their PostgreSQL `User` row
 * and attaches it to `req.dbUser`. Must run after `requireFirebaseAuth`.
 */
export const requireDbUser: RequestHandler = async (req, _res, next) => {
  const firebaseUid = req.firebaseUser?.uid;
  if (!firebaseUid) {
    return next(new HttpError(401, 'Unauthorized'));
  }

  try {
    const user = await prisma.user.findUnique({ where: { firebaseUid } });
    if (!user) {
      return next(
        new HttpError(403, 'Rider profile not registered. Call POST /auth/google first.'),
      );
    }
    req.dbUser = user;
    return next();
  } catch (err) {
    return next(err);
  }
};
