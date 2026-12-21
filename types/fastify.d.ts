import type { User } from '@prisma/client';
import type { DecodedIdToken } from 'firebase-admin/auth';

declare module 'fastify' {
  interface FastifyRequest {
    firebaseUser?: DecodedIdToken;
    dbUser?: User;
  }
}
