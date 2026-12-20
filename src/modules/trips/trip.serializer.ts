import type { LiveLocation, Trip, TripMember } from '@prisma/client';

export type TripWithRelations = Trip & {
  members: TripMember[];
  locations: (LiveLocation & {
    member: Pick<TripMember, 'displayName' | 'role' | 'vehicleType'>;
  })[];
};

export function serializeMember(member: TripMember) {
  return {
    id: member.id,
    tripId: member.tripId,
    userId: member.userId,
    displayName: member.displayName,
    vehicleType: member.vehicleType,
    role: member.role,
    isActive: member.isActive,
    joinedAt: member.joinedAt.toISOString(),
    leftAt: member.leftAt ? member.leftAt.toISOString() : null,
  };
}

export function serializeLocation(
  location: LiveLocation & {
    member: Pick<TripMember, 'displayName' | 'role' | 'vehicleType'>;
  },
) {
  return {
    tripId: location.tripId,
    memberId: location.memberId,
    userId: location.userId,
    displayName: location.member.displayName,
    role: location.member.role,
    vehicleType: location.member.vehicleType,
    latitude: location.latitude,
    longitude: location.longitude,
    heading: location.heading,
    speed: location.speed,
    accuracy: location.accuracy,
    updatedAt: location.updatedAt.toISOString(),
  };
}

export function serializeTrip(trip: TripWithRelations) {
  return {
    id: trip.id,
    name: trip.name,
    destination: trip.destination,
    destinationLat: trip.destinationLat,
    destinationLng: trip.destinationLng,
    vehicleType: trip.vehicleType,
    inviteCode: trip.inviteCode,
    status: trip.status,
    leadUserId: trip.leadUserId,
    plannedRoute: trip.plannedRoute ?? null,
    startedAt: trip.startedAt ? trip.startedAt.toISOString() : null,
    endedAt: trip.endedAt ? trip.endedAt.toISOString() : null,
    createdAt: trip.createdAt.toISOString(),
    updatedAt: trip.updatedAt.toISOString(),
    members: trip.members.map(serializeMember),
    locations: trip.locations.map(serializeLocation),
  };
}

export function serializeTripPreview(trip: TripWithRelations) {
  return {
    ...serializeTrip(trip),
    // Never expose live GPS coordinates before the caller actually joins the trip
    locations: [],
  };
}
