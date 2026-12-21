import { createApp } from './app';
import { env, hasFirebaseConfig } from './config/env';
import { checkDatabaseConnection, disconnectDatabase } from './config/prisma';
import { closeRealtimeServer, initRealtimeServer } from './config/webSocket';

async function bootstrap() {
  const app = await createApp();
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

  await app.listen({ port: env.PORT, host: env.HOST });
  console.log(`[Server] RideLink backend listening on http://${env.HOST}:${env.PORT}`);
  console.log('[Socket.IO] Realtime server ready');

  const shutdown = async (signal: string) => {
    console.log(`[Server] Received ${signal}, shutting down gracefully...`);
    await closeRealtimeServer();
    await app.close();
    await disconnectDatabase();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrap();
