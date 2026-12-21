import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { HttpError } from '../../middleware/errorHandler';
import { serializeUser, syncFirebaseUser } from '../../services/authService';

const syncProfileSchema = z
  .object({
    displayName: z.string().trim().min(2).max(60).optional(),
  })
  .optional();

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
