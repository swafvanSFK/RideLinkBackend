import crypto from 'node:crypto';
import type { Prisma, User } from '@prisma/client';
import { prisma } from '../config/prisma';
import { HttpError } from '../middleware/errorHandler';
import type {
  CreateTripInput,
  JoinTripInput,
  PlannedRouteInput,
  UpdateLocationInput,
} from '../utils/tripSchemas';
import {
  serializeLocation,
  serializeTrip,
  serializeTripPreview,
  type TripWithRelations,
} from '../utils/tripSerializer';

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const INVITE_LENGTH = 6;
const MAX_CODE_RETRIES = 10;

const tripInclude = {
  members: {
    orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
  },
  locations: {
    include: {
      member: {
        select: {
          displayName: true,
          role: true,
          vehicleType: true,
        },
      },
    },
  },
} satisfies Prisma.TripInclude;

function generateInviteCode(): string {
  let code = '';
  for (let i = 0; i < INVITE_LENGTH; i++) {
    code += INVITE_ALPHABET[crypto.randomInt(0, INVITE_ALPHABET.length)];
  }
  return code;
}

async function generateUniqueInviteCode(): Promise<string> {
  for (let attempt = 0; attempt < MAX_CODE_RETRIES; attempt++) {
    const candidate = generateInviteCode();
    const existing = await prisma.trip.findUnique({
      where: { inviteCode: candidate },
      select: { id: true },
    });
    if (!existing) {
      return candidate;
    }
  }
  throw new HttpError(503, 'Could not generate a unique invite code. Please try again.');
}

async function getTripOrThrow(tripId: string): Promise<TripWithRelations> {
  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    include: tripInclude,
  });
  if (!trip) {
    throw new HttpError(404, 'Trip not found.');
  }
  return trip;
}

function assertMemberOrLead(trip: TripWithRelations, userId: string): void {
  const isMember = trip.members.some((m) => m.userId === userId);
  if (trip.leadUserId !== userId && !isMember) {
    throw new HttpError(403, 'You are not a member of this trip.');
  }
}

export async function listTripsForUser(userId: string) {
  const trips = await prisma.trip.findMany({
    where: {
      OR: [
        { leadUserId: userId },
        { members: { some: { userId } } },
      ],
    },
    include: tripInclude,
    orderBy: { createdAt: 'desc' },
  });

  return trips.map((trip) => {
    const isActiveMember = trip.members.some((m) => m.userId === userId && m.isActive);
    return isActiveMember ? serializeTrip(trip) : serializeTripPreview(trip);
  });
}

export async function getTripForUser(tripId: string, userId: string) {
  const trip = await getTripOrThrow(tripId);
  assertMemberOrLead(trip, userId);

  const isActiveMember = trip.members.some((m) => m.userId === userId && m.isActive);
  return isActiveMember ? serializeTrip(trip) : serializeTripPreview(trip);
}

export async function getTripByInviteCode(inviteCode: string, userId: string) {
  const normalized = inviteCode.trim().toUpperCase();
  const trip = await prisma.trip.findUnique({
    where: { inviteCode: normalized },
    include: tripInclude,
  });
  if (!trip) {
    throw new HttpError(404, `No trip found with invite code "${normalized}".`);
  }

  const isActiveMember = trip.members.some((m) => m.userId === userId && m.isActive);
  return isActiveMember ? serializeTrip(trip) : serializeTripPreview(trip);
}

export async function createTrip(user: User, input: CreateTripInput) {
  const inviteCode = await generateUniqueInviteCode();
  const memberVehicle =
    input.vehicleType === 'MIXED' ? user.defaultVehicleType : input.vehicleType;

  const trip = await prisma.trip.create({
    data: {
      name: input.name,
      destination: input.destination,
      destinationLat: input.destinationLat ?? null,
      destinationLng: input.destinationLng ?? null,
      vehicleType: input.vehicleType,
      inviteCode,
      status: 'DRAFT',
      leadUserId: user.id,
      members: {
        create: {
          userId: user.id,
          displayName: user.displayName,
          vehicleType: memberVehicle,
          role: 'LEAD',
          isActive: true,
        },
      },
    },
    include: tripInclude,
  });

  return serializeTrip(trip);
}

export async function joinTripByCode(user: User, input: JoinTripInput) {
  const existingTrip = await prisma.trip.findUnique({
    where: { inviteCode: input.inviteCode },
    include: { members: true },
  });

  if (!existingTrip) {
    throw new HttpError(404, `No trip found with invite code "${input.inviteCode}".`);
  }
  if (existingTrip.status === 'ENDED') {
    throw new HttpError(400, 'This trip has already ended and cannot be joined.');
  }

  const displayName = input.displayName ?? user.displayName;
  const vehicleType = input.vehicleType ?? user.defaultVehicleType;

  await prisma.tripMember.upsert({
    where: {
      tripId_userId: {
        tripId: existingTrip.id,
        userId: user.id,
      },
    },
    create: {
      tripId: existingTrip.id,
      userId: user.id,
      displayName,
      vehicleType,
      role: 'MEMBER',
      isActive: true,
    },
    update: {
      displayName,
      vehicleType,
      isActive: true,
      leftAt: null,
    },
  });

  const updated = await getTripOrThrow(existingTrip.id);
  return serializeTrip(updated);
}

export async function startTrip(tripId: string, userId: string) {
  const trip = await getTripOrThrow(tripId);
  if (trip.leadUserId !== userId) {
    throw new HttpError(403, 'Only the trip lead can start the ride.');
  }
  if (trip.status === 'ENDED') {
    throw new HttpError(400, 'Cannot start a trip that has already ended.');
  }
  if (trip.status === 'ACTIVE') {
    return serializeTrip(trip);
  }

  const updated = await prisma.trip.update({
    where: { id: tripId },
    data: {
      status: 'ACTIVE',
      startedAt: new Date(),
    },
    include: tripInclude,
  });

  return serializeTrip(updated);
}

export async function endTrip(tripId: string, userId: string) {
  const trip = await getTripOrThrow(tripId);
  if (trip.leadUserId !== userId) {
    throw new HttpError(403, 'Only the trip lead can end the trip.');
  }
  if (trip.status === 'ENDED') {
    return serializeTrip(trip);
  }

  const [, updated] = await prisma.$transaction([
    // Privacy rule: wipe all live GPS locations as soon as the trip ends
    prisma.liveLocation.deleteMany({ where: { tripId } }),
    prisma.trip.update({
      where: { id: tripId },
      data: {
        status: 'ENDED',
        endedAt: new Date(),
      },
      include: tripInclude,
    }),
  ]);

  return serializeTrip(updated);
}

export async function leaveTrip(tripId: string, userId: string) {
  const trip = await getTripOrThrow(tripId);
  if (trip.leadUserId === userId) {
    throw new HttpError(
      400,
      'The trip lead cannot leave. End the trip for everyone instead.',
    );
  }

  const member = trip.members.find((m) => m.userId === userId && m.isActive);
  if (!member) {
    throw new HttpError(404, 'You are not an active member of this trip.');
  }

  await prisma.$transaction([
    // Privacy rule: delete departing member's live GPS record immediately
    prisma.liveLocation.deleteMany({ where: { tripId, userId } }),
    prisma.tripMember.update({
      where: { id: member.id },
      data: {
        isActive: false,
        leftAt: new Date(),
      },
    }),
  ]);

  return { ok: true };
}

export async function updateTripRoute(
  tripId: string,
  userId: string,
  plannedRoute: PlannedRouteInput,
) {
  const trip = await getTripOrThrow(tripId);
  if (trip.leadUserId !== userId) {
    throw new HttpError(403, 'Only the trip lead can update the shared route.');
  }
  if (trip.status === 'ENDED') {
    throw new HttpError(400, 'Cannot modify the route of an ended trip.');
  }

  const routeWithMeta = {
    ...plannedRoute,
    updatedAt: new Date().toISOString(),
    updatedBy: userId,
  };

  const updated = await prisma.trip.update({
    where: { id: tripId },
    data: {
      destination: plannedRoute.destinationName,
      destinationLat: plannedRoute.destinationLat,
      destinationLng: plannedRoute.destinationLng,
      plannedRoute: routeWithMeta as unknown as Prisma.InputJsonValue,
    },
    include: tripInclude,
  });

  return serializeTrip(updated);
}

export async function upsertLocation(
  tripId: string,
  userId: string,
  input: UpdateLocationInput,
) {
  const trip = await getTripOrThrow(tripId);
  if (trip.status !== 'ACTIVE') {
    throw new HttpError(400, 'Live location sharing is only allowed during an active trip.');
  }

  const member = trip.members.find((m) => m.userId === userId && m.isActive);
  if (!member) {
    throw new HttpError(403, 'Only active trip members can share live location.');
  }

  const location = await prisma.liveLocation.upsert({
    where: { memberId: member.id },
    create: {
      tripId,
      memberId: member.id,
      userId,
      latitude: input.latitude,
      longitude: input.longitude,
      heading: input.heading ?? null,
      speed: input.speed ?? null,
      accuracy: input.accuracy ?? null,
    },
    update: {
      latitude: input.latitude,
      longitude: input.longitude,
      heading: input.heading ?? null,
      speed: input.speed ?? null,
      accuracy: input.accuracy ?? null,
    },
    include: {
      member: {
        select: {
          displayName: true,
          role: true,
          vehicleType: true,
        },
      },
    },
  });

  return serializeLocation(location);
}
