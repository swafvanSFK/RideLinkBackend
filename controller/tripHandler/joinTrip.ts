import type { FastifyReply, FastifyRequest } from 'fastify';
import { emitMemberJoined, emitTripUpdated } from '../../config/webSocket';
import { HttpError } from '../../middleware/errorHandler';
import { joinTripByCode } from '../../services/tripService';
import { joinTripSchema } from '../../utils/tripSchemas';

/**
 * POST /trips/join
 * Joins a trip using its 6-character invite code.
 */
export async function joinTrip(request: FastifyRequest, reply: FastifyReply) {
  const user = request.dbUser!;
  const parsed = joinTripSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new HttpError(400, 'Invalid join payload.', parsed.error.flatten().fieldErrors);
  }

  const trip = await joinTripByCode(user, parsed.data);
  emitMemberJoined(trip.id, user.id);
  emitTripUpdated(trip.id, trip);
  return reply.code(200).send(trip);
}
