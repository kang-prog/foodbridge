import http from 'node:http';
import { createApp } from './app';
import { prisma } from './config/db';
import { env } from './config/env';
import { logger } from './config/logger';
import { startExpiryJob, stopExpiryJob } from './jobs/expiryJob';
import { initSocket } from './realtime/socket';

async function bootstrap() {
  const app = createApp();
  const httpServer = http.createServer(app);

  initSocket(httpServer);
  startExpiryJob(env.EXPIRY_SWEEP_INTERVAL_SECONDS);

  httpServer.listen(env.PORT, () => {
    logger.info(`FoodBridge API running on http://localhost:${env.PORT}`);
    logger.info(`OpenAPI docs available at http://localhost:${env.PORT}/api/docs`);
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down gracefully...');
    stopExpiryJob();
    httpServer.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error({ err }, 'Fatal startup error');
  process.exit(1);
});
