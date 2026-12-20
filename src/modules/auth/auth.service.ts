import type { PreferredVehicle, User } from '@prisma/client';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { prisma } from '../../config/prisma';
import { HttpError } from '../../middleware/error.middleware';

export function serializeUser(user: User) {
  return {
    id: user.id,
    firebaseUid: user.firebaseUid,
    email: user.email,
    displayName: user.displayName,
    photoUrl: user.photoUrl,
    defaultVehicleType: user.defaultVehicleType,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

/**
 * Syncs a verified Firebase account (Google or Email/Password) into the PostgreSQL `users` table.
 */
export async function syncFirebaseUser(
  decoded: DecodedIdToken,
  preferredDisplayName?: string,
): Promise<User> {
  if (!decoded.email) {
    throw new HttpError(400, 'Firebase account does not contain an email address.');
  }

  const fallbackName = decoded.email.split('@')[0] || 'Rider';
  const displayName = preferredDisplayName?.trim() || decoded.name?.trim() || fallbackName;
  const photoUrl = decoded.picture ?? null;

  const user = await prisma.user.upsert({
    where: { firebaseUid: decoded.uid },
    create: {
      firebaseUid: decoded.uid,
      email: decoded.email.toLowerCase(),
      displayName,
      photoUrl,
    },
    update: {
      email: decoded.email.toLowerCase(),
      ...(photoUrl !== null ? { photoUrl } : {}),
    },
  });

  return user;
}

export async function getUserByFirebaseUid(firebaseUid: string): Promise<User | null> {
  return prisma.user.findUnique({ where: { firebaseUid } });
}

export async function updateUserProfile(
  firebaseUid: string,
  patch: { displayName?: string; defaultVehicleType?: PreferredVehicle },
): Promise<User> {
  const existing = await prisma.user.findUnique({ where: { firebaseUid } });
  if (!existing) {
    throw new HttpError(404, 'User not found. Call POST /auth/google first to register.');
  }

  return prisma.user.update({
    where: { firebaseUid },
    data: {
      ...(patch.displayName !== undefined ? { displayName: patch.displayName } : {}),
      ...(patch.defaultVehicleType !== undefined
        ? { defaultVehicleType: patch.defaultVehicleType }
        : {}),
    },
  });
}
