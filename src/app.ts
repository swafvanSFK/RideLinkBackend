import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env, hasFirebaseConfig } from './config/env';
import { checkDatabaseConnection } from './config/prisma';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { authRouter } from './modules/auth/auth.routes';
import { tripsRouter } from './modules/trips/trip.routes';

export function createApp() {
  const app = express();

  const allowedOrigins =
    env.CORS_ORIGIN === '*'
      ? true
      : env.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  if (env.NODE_ENV !== 'production') {
    app.use((req, res, next) => {
      const start = Date.now();
      res.on('finish', () => {
        console.log(`[HTTP] ${req.method} ${req.originalUrl} ${res.statusCode} (${Date.now() - start}ms)`);
      });
      next();
    });
  }


  app.get('/health', async (_req, res) => {
    const dbConnected = await checkDatabaseConnection();
    res.status(dbConnected ? 200 : 503).json({
      status: dbConnected ? 'ok' : 'degraded',
      database: dbConnected ? 'connected' : 'disconnected',
      firebaseConfigured: hasFirebaseConfig(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/auth', authRouter);
  app.use('/trips', tripsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
