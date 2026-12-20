import { Router } from 'express';
import { requireDbUser, requireFirebaseAuth } from '../../middleware/auth.middleware';
import { HttpError } from '../../middleware/error.middleware';
import {
  emitLocationUpdated,
  emitMemberJoined,
  emitMemberLeft,
  emitRouteUpdated,
  emitTripEnded,
  emitTripStarted,
  emitTripUpdated,
} from '../../realtime/socket';
import {
  createTripSchema,
  inviteCodeParamSchema,
  joinTripSchema,
  updateLocationSchema,
  updateRouteSchema,
} from './trip.schemas';
import {
  createTrip,
  endTrip,
  getTripByInviteCode,
  getTripForUser,
  joinTripByCode,
  leaveTrip,
  listTripsForUser,
  startTrip,
  updateTripRoute,
  upsertLocation,
} from './trip.service';

export const tripsRouter = Router();

// Every /trips endpoint requires a verified Firebase ID token + registered PostgreSQL rider
tripsRouter.use(requireFirebaseAuth, requireDbUser);

/**
 * GET /trips
 * Lists trips led by or joined by the authenticated rider.
 */
tripsRouter.get('/', async (req, res) => {
  const user = req.dbUser!;
  const trips = await listTripsForUser(user.id);
  res.status(200).json(trips);
});

/**
 * GET /trips/by-code/:inviteCode
 * Looks up a trip preview by its 6-character invite code (live GPS hidden until joined).
 */
tripsRouter.get('/by-code/:inviteCode', async (req, res) => {
  const user = req.dbUser!;
  const parsedCode = inviteCodeParamSchema.safeParse(req.params.inviteCode);
  if (!parsedCode.success) {
    throw new HttpError(400, 'Invalid invite code format.');
  }

  const trip = await getTripByInviteCode(parsedCode.data, user.id);
  res.status(200).json(trip);
});

/**
 * POST /trips
 * Creates a new trip in DRAFT lobby status with the caller as LEAD.
 */
tripsRouter.post('/', async (req, res) => {
  const user = req.dbUser!;
  const parsed = createTripSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new HttpError(400, 'Invalid trip payload.', parsed.error.flatten().fieldErrors);
  }

  const trip = await createTrip(user, parsed.data);
  res.status(201).json(trip);
});

/**
 * POST /trips/join
 * Joins a trip using its 6-character invite code.
 */
tripsRouter.post('/join', async (req, res) => {
  const user = req.dbUser!;
  const parsed = joinTripSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new HttpError(400, 'Invalid join payload.', parsed.error.flatten().fieldErrors);
  }

  const trip = await joinTripByCode(user, parsed.data);
  emitMemberJoined(trip.id, user.id);
  emitTripUpdated(trip.id, trip);
  res.status(200).json(trip);
});

/**
 * GET /trips/:id
 * Returns trip details (members + live GPS only if caller is an active member).
 */
tripsRouter.get('/:id', async (req, res) => {
  const user = req.dbUser!;
  const trip = await getTripForUser(String(req.params.id), user.id);
  res.status(200).json(trip);
});

/**
 * POST /trips/:id/start
 * Lead-only: moves trip from DRAFT to ACTIVE.
 */
tripsRouter.post('/:id/start', async (req, res) => {
  const user = req.dbUser!;
  const trip = await startTrip(String(req.params.id), user.id);
  emitTripStarted(trip.id, trip);
  res.status(200).json(trip);
});

/**
 * POST /trips/:id/end
 * Lead-only: ends the trip and deletes all live GPS locations.
 */
tripsRouter.post('/:id/end', async (req, res) => {
  const user = req.dbUser!;
  const trip = await endTrip(String(req.params.id), user.id);
  emitTripEnded(trip.id, trip.endedAt ?? new Date().toISOString());
  emitTripUpdated(trip.id, trip);
  res.status(200).json(trip);
});

/**
 * POST /trips/:id/leave
 * Non-lead member: marks inactive and deletes their live GPS location.
 */
tripsRouter.post('/:id/leave', async (req, res) => {
  const user = req.dbUser!;
  const tripId = String(req.params.id);
  const result = await leaveTrip(tripId, user.id);
  emitMemberLeft(tripId, user.id);
  res.status(200).json(result);
});

/**
 * PATCH /trips/:id/route
 * Lead-only: updates the shared planned route.
 */
tripsRouter.patch('/:id/route', async (req, res) => {
  const user = req.dbUser!;
  const parsed = updateRouteSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new HttpError(400, 'Invalid route payload.', parsed.error.flatten().fieldErrors);
  }

  const trip = await updateTripRoute(String(req.params.id), user.id, parsed.data.plannedRoute);
  if (trip.plannedRoute) {
    emitRouteUpdated(trip.id, trip.destination, trip.plannedRoute);
  }
  emitTripUpdated(trip.id, trip);
  res.status(200).json(trip);
});

/**
 * POST /trips/:id/locations
 * Active members only: upserts live GPS coordinate during an active trip.
 */
tripsRouter.post('/:id/locations', async (req, res) => {
  const user = req.dbUser!;
  const parsed = updateLocationSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new HttpError(400, 'Invalid location payload.', parsed.error.flatten().fieldErrors);
  }

  const tripId = String(req.params.id);
  const location = await upsertLocation(tripId, user.id, parsed.data);
  emitLocationUpdated(tripId, location);
  res.status(200).json(location);
});
