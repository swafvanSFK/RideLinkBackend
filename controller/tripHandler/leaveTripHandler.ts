import type { FastifyReply, FastifyRequest } from 'fastify';
import { emitMemberLeft } from '../../config/webSocket';
import { leaveTrip } from '../../services/tripService';

/**
 * POST /trips/:id/leave
 * Non-lead member: marks inactive and deletes their live GPS location.
 */
export async function leaveTripHandler(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  const user = request.dbUser!;
  const tripId = String(request.params.id);
  const result = await leaveTrip(tripId, user.id);
  emitMemberLeft(tripId, user.id);
  return reply.code(200).send(result);
}
