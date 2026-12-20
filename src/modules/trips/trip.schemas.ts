import { z } from 'zod';

export const vehicleTypeSchema = z.enum(['MOTORCYCLE', 'CAR', 'MIXED']);

export const coordinateSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
});

export const plannedRouteSchema = z.object({
  destinationName: z.string().trim().min(2).max(120),
  destinationLat: z.number().finite().min(-90).max(90),
  destinationLng: z.number().finite().min(-180).max(180),
  originLat: z.number().finite().min(-90).max(90).optional(),
  originLng: z.number().finite().min(-180).max(180).optional(),
  coordinates: z.array(coordinateSchema).min(1).max(2000),
  distanceKm: z.number().finite().min(0).max(20000).optional(),
  durationMinutes: z.number().finite().min(0).max(50000).optional(),
});

export const createTripSchema = z.object({
  name: z.string().trim().min(2).max(80),
  destination: z.string().trim().min(2).max(120),
  destinationLat: z.number().finite().min(-90).max(90).optional(),
  destinationLng: z.number().finite().min(-180).max(180).optional(),
  vehicleType: vehicleTypeSchema.default('MOTORCYCLE'),
});

export const joinTripSchema = z.object({
  inviteCode: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .pipe(z.string().regex(/^[A-Z0-9]{6}$/, 'Invite code must be 6 alphanumeric characters.')),
  displayName: z.string().trim().min(2).max(60).optional(),
  vehicleType: vehicleTypeSchema.optional(),
});

export const inviteCodeParamSchema = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .pipe(z.string().regex(/^[A-Z0-9]{6}$/, 'Invite code must be 6 alphanumeric characters.'));

export const updateRouteSchema = z.object({
  plannedRoute: plannedRouteSchema,
});

export const updateLocationSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  heading: z.number().finite().min(0).max(360).nullable().optional(),
  speed: z.number().finite().min(0).max(200).nullable().optional(),
  accuracy: z.number().finite().min(0).max(10000).nullable().optional(),
});

export type CreateTripInput = z.infer<typeof createTripSchema>;
export type JoinTripInput = z.infer<typeof joinTripSchema>;
export type PlannedRouteInput = z.infer<typeof plannedRouteSchema>;
export type UpdateLocationInput = z.infer<typeof updateLocationSchema>;
