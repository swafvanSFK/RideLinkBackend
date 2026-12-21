import type { FastifyPluginAsync } from 'fastify';
import {
  createNewTrip,
  endTripHandler,
  getTrip,
  getTripPreviewByCode,
  joinTrip,
  leaveTripHandler,
  listTrips,
  startTripHandler,
  updateLocationHandler,
  updateRouteHandler,
} from '../controller/tripHandler';
import { requireDbUser, requireFirebaseAuth } from '../middleware/authMiddleware';

export const tripRouter: FastifyPluginAsync = async (fastify) => {
  // Every /trips endpoint requires a verified Firebase ID token + registered PostgreSQL rider
  fastify.addHook('preHandler', requireFirebaseAuth);
  fastify.addHook('preHandler', requireDbUser);

  fastify.get('/', listTrips);
  fastify.get('/by-code/:inviteCode', getTripPreviewByCode);
  fastify.post('/', createNewTrip);
  fastify.post('/join', joinTrip);
  fastify.get('/:id', getTrip);
  fastify.post('/:id/start', startTripHandler);
  fastify.post('/:id/end', endTripHandler);
  fastify.post('/:id/leave', leaveTripHandler);
  fastify.patch('/:id/route', updateRouteHandler);
  fastify.post('/:id/locations', updateLocationHandler);
};
