import type { FastifyReply, FastifyRequest } from 'fastify';
import { emitLocationUpdated } from '../../config/webSocket';
import { HttpError } from '../../middleware/errorHandler';
import { upsertLocation } from '../../services/tripService';
import { updateLocationSchema } from '../../utils/tripSchemas';

/**
 * POST /trips/:id/locations
 * Active members only: upserts live GPS coordinate during an active trip.
 */
export async function updateLocationHandler(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  const user = request.dbUser!;
  const parsed = updateLocationSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new HttpError(400, 'Invalid location payload.', parsed.error.flatten().fieldErrors);
  }

  const tripId = String(request.params.id);
  const location = await upsertLocation(tripId, user.id, parsed.data);
  emitLocationUpdated(tripId, location);
  return reply.code(200).send(location);
}
