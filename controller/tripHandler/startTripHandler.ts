import type { FastifyReply, FastifyRequest } from 'fastify';
import { emitTripStarted } from '../../config/webSocket';
import { startTrip } from '../../services/tripService';

/**
 * POST /trips/:id/start
 * Lead-only: moves trip from DRAFT to ACTIVE.
 */
export async function startTripHandler(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  const user = request.dbUser!;
  const trip = await startTrip(String(request.params.id), user.id);
  emitTripStarted(trip.id, trip);
  return reply.code(200).send(trip);
}
