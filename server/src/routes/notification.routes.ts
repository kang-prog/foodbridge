import { Router } from 'express';
import { notificationController } from '../controllers/notification.controller';
import { requireAuth } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { paginationQuerySchema } from '../validators/admin.validators';
import { uuidParamSchema } from '../validators/auth.validators';

export const notificationRouter = Router();

notificationRouter.use(requireAuth);

notificationRouter.get(
  '/',
  validate({ query: paginationQuerySchema }),
  notificationController.list
);
notificationRouter.patch('/read-all', notificationController.markAllRead);
notificationRouter.patch(
  '/:id/read',
  validate({ params: uuidParamSchema }),
  notificationController.markRead
);
