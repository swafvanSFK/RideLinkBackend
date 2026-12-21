import type { FastifyReply, FastifyRequest } from 'fastify';
import { emitRouteUpdated, emitTripUpdated } from '../../config/webSocket';
import { HttpError } from '../../middleware/errorHandler';
import { updateTripRoute } from '../../services/tripService';
import { updateRouteSchema } from '../../utils/tripSchemas';

/**
 * PATCH /trips/:id/route
 * Lead-only: updates the shared planned route.
 */
export async function updateRouteHandler(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  const user = request.dbUser!;
  const parsed = updateRouteSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new HttpError(400, 'Invalid route payload.', parsed.error.flatten().fieldErrors);
  }

  const trip = await updateTripRoute(String(request.params.id), user.id, parsed.data.plannedRoute);
  if (trip.plannedRoute) {
    emitRouteUpdated(trip.id, trip.destination, trip.plannedRoute);
  }
  emitTripUpdated(trip.id, trip);
  return reply.code(200).send(trip);
}
