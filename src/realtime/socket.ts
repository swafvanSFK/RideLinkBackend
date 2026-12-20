import type http from 'node:http';
import type { User } from '@prisma/client';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import { z } from 'zod';
import { env } from '../config/env';
import { getFirebaseAuth } from '../config/firebase';
import { prisma } from '../config/prisma';
import { updateLocationSchema } from '../modules/trips/trip.schemas';
import { upsertLocation } from '../modules/trips/trip.service';

interface SocketData {
  user: User;
}

const tripRoomPayloadSchema = z.object({
  tripId: z.string().trim().min(1).max(128),
});

const socketLocationPayloadSchema = updateLocationSchema.extend({
  tripId: z.string().trim().min(1).max(128),
});

let ioInstance: SocketIOServer | null = null;

function roomName(tripId: string): string {
  return `trip:${tripId}`;
}

function extractSocketToken(socket: Socket): string | null {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === 'string' && authToken.trim()) {
    return authToken.trim();
  }
  const header = socket.handshake.headers.authorization;
  if (typeof header === 'string') {
    const [scheme, token] = header.split(' ');
    if (scheme === 'Bearer' && token?.trim()) {
      return token.trim();
    }
  }
  return null;
}

function resolveCorsOrigin() {
  if (env.CORS_ORIGIN === '*') {
    return '*';
  }
  return env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function initRealtimeServer(httpServer: http.Server): SocketIOServer {
  const corsOrigin = resolveCorsOrigin();
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: corsOrigin,
      credentials: corsOrigin !== '*',
    },
    transports: ['websocket', 'polling'],
  });

  // Authenticate every socket connection via Firebase ID token -> PostgreSQL User
  io.use(async (socket, next) => {
    const token = extractSocketToken(socket);
    if (!token) {
      return next(new Error('Unauthorized: missing Firebase ID token.'));
    }

    try {
      const decoded = await getFirebaseAuth().verifyIdToken(token);
      const user = await prisma.user.findUnique({
        where: { firebaseUid: decoded.uid },
      });
      if (!user) {
        return next(new Error('Forbidden: rider profile not registered.'));
      }
      (socket.data as SocketData).user = user;
      return next();
    } catch {
      return next(new Error('Unauthorized: invalid or expired Firebase ID token.'));
    }
  });

  io.on('connection', (socket) => {
    const { user } = socket.data as SocketData;

    socket.on('trip:join', async (rawPayload: unknown, ack?: (res: { ok: boolean; error?: string }) => void) => {
      const parsed = tripRoomPayloadSchema.safeParse(rawPayload);
      if (!parsed.success) {
        ack?.({ ok: false, error: 'Invalid tripId.' });
        return;
      }

      const { tripId } = parsed.data;
      try {
        const trip = await prisma.trip.findUnique({
          where: { id: tripId },
          select: {
            leadUserId: true,
            members: {
              where: { userId: user.id, isActive: true },
              select: { id: true },
            },
          },
        });

        const isAuthorized = Boolean(
          trip && (trip.leadUserId === user.id || trip.members.length > 0),
        );
        if (!isAuthorized) {
          ack?.({ ok: false, error: 'Not authorized to join this trip room.' });
          return;
        }

        await socket.join(roomName(tripId));
        ack?.({ ok: true });
      } catch (err) {
        console.error('[Socket] trip:join error:', err);
        ack?.({ ok: false, error: 'Failed to join trip room.' });
      }
    });

    socket.on('trip:leave', async (rawPayload: unknown) => {
      const parsed = tripRoomPayloadSchema.safeParse(rawPayload);
      if (!parsed.success) {
        return;
      }
      await socket.leave(roomName(parsed.data.tripId));
    });

    socket.on(
      'location:update',
      async (rawPayload: unknown, ack?: (res: { ok: boolean; error?: string }) => void) => {
        const parsed = socketLocationPayloadSchema.safeParse(rawPayload);
        if (!parsed.success) {
          ack?.({ ok: false, error: 'Invalid location payload.' });
          return;
        }

        const { tripId, ...coords } = parsed.data;
        try {
          const location = await upsertLocation(tripId, user.id, coords);
          emitLocationUpdated(tripId, location);
          ack?.({ ok: true });
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Failed to update location.';
          ack?.({ ok: false, error: message });
        }
      },
    );
  });

  ioInstance = io;
  return io;
}

export function getIO(): SocketIOServer | null {
  return ioInstance;
}

export function closeRealtimeServer(): Promise<void> {
  return new Promise((resolve) => {
    if (!ioInstance) {
      resolve();
      return;
    }
    ioInstance.close(() => {
      ioInstance = null;
      resolve();
    });
  });
}

// Broadcast helpers matching Frontend event names in src/features/trips/hooks.ts
export function emitTripUpdated(tripId: string, trip: unknown): void {
  ioInstance?.to(roomName(tripId)).emit('trip:updated', trip);
}

export function emitTripStarted(tripId: string, trip: unknown): void {
  ioInstance?.to(roomName(tripId)).emit('trip:started', trip);
}

export function emitTripEnded(tripId: string, endedAt: string): void {
  ioInstance?.to(roomName(tripId)).emit('trip:ended', { tripId, endedAt });
}

export function emitMemberJoined(tripId: string, userId: string): void {
  ioInstance?.to(roomName(tripId)).emit('member:joined', { tripId, userId });
}

export function emitMemberLeft(tripId: string, userId: string): void {
  ioInstance?.to(roomName(tripId)).emit('member:left', { tripId, userId });
}

export function emitLocationUpdated(tripId: string, location: unknown): void {
  ioInstance?.to(roomName(tripId)).emit('location:updated', location);
}

export function emitRouteUpdated(
  tripId: string,
  destination: string,
  plannedRoute: unknown,
): void {
  ioInstance?.to(roomName(tripId)).emit('route:updated', {
    tripId,
    destination,
    plannedRoute,
  });
}
