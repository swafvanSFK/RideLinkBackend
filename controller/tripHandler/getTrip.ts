import type { FastifyReply, FastifyRequest } from 'fastify';
import { getTripForUser } from '../../services/tripService';

/**
 * GET /trips/:id
 * Returns trip details (members + live GPS only if caller is an active member).
 */
export async function getTrip(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  const user = request.dbUser!;
  const trip = await getTripForUser(String(request.params.id), user.id);
  return reply.code(200).send(trip);
}
