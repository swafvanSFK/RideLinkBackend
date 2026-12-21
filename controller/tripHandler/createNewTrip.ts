import type { FastifyReply, FastifyRequest } from 'fastify';
import { HttpError } from '../../middleware/errorHandler';
import { createTrip } from '../../services/tripService';
import { createTripSchema } from '../../utils/tripSchemas';

/**
 * POST /trips
 * Creates a new trip in DRAFT lobby status with the caller as LEAD.
 */
export async function createNewTrip(request: FastifyRequest, reply: FastifyReply) {
  const user = request.dbUser!;
  const parsed = createTripSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new HttpError(400, 'Invalid trip payload.', parsed.error.flatten().fieldErrors);
  }

  const trip = await createTrip(user, parsed.data);
  return reply.code(201).send(trip);
}
