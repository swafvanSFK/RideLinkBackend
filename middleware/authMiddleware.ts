import type { FastifyRequest } from 'fastify';
import { getFirebaseAuth } from '../config/firebase';
import { prisma } from '../config/prisma';
import { HttpError } from './errorHandler';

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
 * and attaches the decoded token to `request.firebaseUser`.
 */
export async function requireFirebaseAuth(request: FastifyRequest): Promise<void> {
  const idToken = extractBearerToken(request.headers.authorization);
  if (!idToken) {
    throw new HttpError(401, 'Missing or invalid Authorization Bearer token.');
  }

  try {
    const decoded = await getFirebaseAuth().verifyIdToken(idToken);
    request.firebaseUser = decoded;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid or expired Firebase ID token.';
    const isConfigError =
      message.includes('Firebase Admin credentials') ||
      message.includes('service account file not found');
    throw new HttpError(
      isConfigError ? 500 : 401,
      isConfigError ? message : 'Invalid or expired Firebase ID token.',
    );
  }
}

/**
 * Resolves the authenticated Firebase user to their PostgreSQL `User` row
 * and attaches it to `request.dbUser`. Must run after `requireFirebaseAuth`.
 */
export async function requireDbUser(request: FastifyRequest): Promise<void> {
  const firebaseUid = request.firebaseUser?.uid;
  if (!firebaseUid) {
    throw new HttpError(401, 'Unauthorized');
  }

  const user = await prisma.user.findUnique({ where: { firebaseUid } });
  if (!user) {
    throw new HttpError(403, 'Rider profile not registered. Call POST /auth/google first.');
  }
  request.dbUser = user;
}
