import type { FastifyReply, FastifyRequest } from 'fastify';
import { HttpError } from '../../middleware/errorHandler';
import { getUserByFirebaseUid, serializeUser } from '../../services/authService';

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
