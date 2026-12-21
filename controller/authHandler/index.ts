import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { HttpError } from '../../middleware/errorHandler';
import {
  getUserByFirebaseUid,
  serializeUser,
  syncFirebaseUser,
  updateUserProfile,
} from '../../services/authService';

const syncProfileSchema = z
  .object({
    displayName: z.string().trim().min(2).max(60).optional(),
  })
  .optional();

const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(60).optional(),
  defaultVehicleType: z.enum(['MOTORCYCLE', 'CAR']).optional(),
});

/**
 * POST /auth/google (and alias POST /auth/sync)
 * Verifies the Firebase token and upserts the rider in PostgreSQL.
 */
export async function syncUser(request: FastifyRequest, reply: FastifyReply) {
  const firebaseUser = request.firebaseUser;
  if (!firebaseUser) {
    throw new HttpError(401, 'Unauthorized');
  }

  const parsed = syncProfileSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new HttpError(400, 'Invalid auth payload.', parsed.error.flatten().fieldErrors);
  }

  const user = await syncFirebaseUser(firebaseUser, parsed.data?.displayName);
  return reply.code(200).send({ user: serializeUser(user) });
}

/**
 * GET /auth/me
 * Returns the authenticated rider's profile from PostgreSQL.
 */
export async function getMe(request: FastifyRequest, reply: FastifyReply) {
  const firebaseUser = request.firebaseUser;
  if (!firebaseUser) {
    throw new HttpError(401, 'Unauthorized');
  }

  const user = await getUserByFirebaseUid(firebaseUser.uid);
  if (!user) {
    throw new HttpError(404, 'Rider profile not found. Call POST /auth/google first.');
  }

  return reply.code(200).send({ user: serializeUser(user) });
}

/**
 * PATCH /auth/me
 * Updates the authenticated rider's displayName or defaultVehicleType.
 */
export async function updateMe(request: FastifyRequest, reply: FastifyReply) {
  const firebaseUser = request.firebaseUser;
  if (!firebaseUser) {
    throw new HttpError(401, 'Unauthorized');
  }

  const parsed = updateProfileSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new HttpError(400, 'Invalid profile payload.', parsed.error.flatten().fieldErrors);
  }

  const user = await updateUserProfile(firebaseUser.uid, parsed.data);
  return reply.code(200).send({ user: serializeUser(user) });
}
