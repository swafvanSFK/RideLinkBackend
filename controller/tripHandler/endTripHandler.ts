import type { FastifyReply, FastifyRequest } from 'fastify';
import { emitTripEnded, emitTripUpdated } from '../../config/webSocket';
import { endTrip } from '../../services/tripService';

/**
 * POST /trips/:id/end
 * Lead-only: ends the trip and deletes all live GPS locations.
 */
export async function endTripHandler(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  const user = request.dbUser!;
  const trip = await endTrip(String(request.params.id), user.id);
  emitTripEnded(trip.id, trip.endedAt ?? new Date().toISOString());
  emitTripUpdated(trip.id, trip);
  return reply.code(200).send(trip);
}
