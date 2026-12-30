import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { logger } from './config/logger';
import { openApiSpec } from './docs/openapi';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { generalLimiter } from './middlewares/rateLimit';
import { uploadsAbsolutePath } from './middlewares/upload';
import { adminRouter } from './routes/admin.routes';
import { authRouter } from './routes/auth.routes';
import { listingRouter } from './routes/listing.routes';
import { notificationRouter } from './routes/notification.routes';
import { publicRouter } from './routes/public.routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      // Allow frontend origin to render uploaded food photos across origins in dev/prod
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || env.corsOrigins.includes(origin)) {
          cb(null, true);
          return;
        }
        cb(null, false);
      },
      credentials: true,
    })
  );

  if (env.NODE_ENV !== 'test') {
    app.use(pinoHttp({ logger }));
  }

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  // Serve validated image uploads safely without directory listing or executable headers
  app.use(
    '/uploads',
    express.static(uploadsAbsolutePath, {
      dotfiles: 'ignore',
      index: false,
      maxAge: '7d',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  // Interactive OpenAPI documentation
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
  app.get('/api/docs.json', (_req, res) => {
    res.json(openApiSpec);
  });

  app.use('/api', generalLimiter);
  app.use('/api', publicRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/listings', listingRouter);
  app.use('/api/notifications', notificationRouter);
  app.use('/api/admin', adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
