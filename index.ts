import 'dotenv/config';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import middie from '@fastify/middie';
import Fastify from 'fastify';
import morgan from 'morgan';
import { hasFirebaseConfig } from './config/firebase';
import { checkDatabaseConnection, disconnectDatabase } from './config/prisma';
import { closeRealtimeServer, initRealtimeServer } from './config/webSocket';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { authRouter } from './Routers/authRouter';
import { tripRouter } from './Routers/tripRouter';

const app = Fastify({ logger: false, bodyLimit: 1024 * 1024 });

const port = Number(process.env.PORT) || 3001;
const host = process.env.HOST || '0.0.0.0';
const corsOrigin = process.env.CORS_ORIGIN || '*';

const allowedOrigins = corsOrigin === '*' ? true : corsOrigin
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);

async function startServer() {
  
  await app.register(helmet);
  await app.register(cors, {  origin: allowedOrigins, credentials: true, });
  await app.register(middie);
  app.use(morgan('dev'));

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

  app.get('*', async function (_req, responds) {
    return responds
      .status(200)
      .send(`app is running.. ${process.env.BACKEND_URL ?? ''} V${process.env.npm_package_version ?? ''}`);
  });

  app.setNotFoundHandler(notFoundHandler);
  app.setErrorHandler(errorHandler);

  initRealtimeServer(app.server);

  const dbConnected = await checkDatabaseConnection();
  console.log(
    dbConnected
      ? '[Database] Connected to PostgreSQL'
      : '[Database] WARNING: Could not connect to PostgreSQL. Check DATABASE_URL in .env.',
  );
  console.log(
    hasFirebaseConfig()
      ? '[Firebase] Admin credentials configured'
      : '[Firebase] WARNING: Credentials not configured yet. Add service account JSON and update .env.',
  );

  await app.listen({ port, host });
  console.log(`Server listening on http://${host}:${port}`);
}

const shutdown = async (signal: string) => {
  console.log(`[Server] Received ${signal}, shutting down gracefully...`);
  await closeRealtimeServer();
  await app.close();
  await disconnectDatabase();
  process.exit(0);
};

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

void startServer();
