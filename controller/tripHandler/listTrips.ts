import type { FastifyReply, FastifyRequest } from 'fastify';
import { listTripsForUser } from '../../services/tripService';

/**
 * GET /trips
 * Lists trips led by or joined by the authenticated rider.
 */
export async function listTrips(request: FastifyRequest, reply: FastifyReply) {
  const user = request.dbUser!;
  const trips = await listTripsForUser(user.id);
  return reply.code(200).send(trips);
}
