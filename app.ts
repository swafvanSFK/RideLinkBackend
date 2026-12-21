import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import Fastify from 'fastify';
import { env, hasFirebaseConfig } from './config/env';
import { checkDatabaseConnection } from './config/prisma';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { authRouter } from './Routers/authRouter';
import { tripRouter } from './Routers/tripRouter';

export async function createApp() {
  const app = Fastify({
    logger: env.NODE_ENV !== 'production',
    bodyLimit: 1024 * 1024, // 1 MiB
  });

  const allowedOrigins =
    env.CORS_ORIGIN === '*'
      ? true
      : env.CORS_ORIGIN.split(',')
          .map((origin) => origin.trim())
          .filter(Boolean);

  await app.register(helmet);
  await app.register(cors, {
    origin: allowedOrigins,
    credentials: true,
  });

  app.get('/health', async (_request, reply) => {
    const dbConnected = await checkDatabaseConnection();
    return reply.code(dbConnected ? 200 : 503).send({
      status: dbConnected ? 'ok' : 'degraded',
      database: dbConnected ? 'connected' : 'disconnected',
      firebaseConfigured: hasFirebaseConfig(),
      timestamp: new Date().toISOString(),
    });
  });

  await app.register(authRouter, { prefix: '/auth' });
  await app.register(tripRouter, { prefix: '/trips' });

  app.setNotFoundHandler(notFoundHandler);
  app.setErrorHandler(errorHandler);

  return app;
}
