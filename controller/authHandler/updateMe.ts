import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { HttpError } from '../../middleware/errorHandler';
import { serializeUser, updateUserProfile } from '../../services/authService';

const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(60).optional(),
  defaultVehicleType: z.enum(['MOTORCYCLE', 'CAR']).optional(),
});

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
