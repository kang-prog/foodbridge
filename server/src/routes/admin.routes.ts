import { Router } from 'express';
import { adminController } from '../controllers/admin.controller';
import { requireAuth, requireRole } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { adminUsersQuerySchema, verifyUserSchema } from '../validators/admin.validators';
import { uuidParamSchema } from '../validators/auth.validators';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.get('/users', validate({ query: adminUsersQuerySchema }), adminController.listUsers);
adminRouter.patch(
  '/users/:id/verification',
  validate({ params: uuidParamSchema, body: verifyUserSchema }),
  adminController.updateVerification
);
adminRouter.get('/stats', adminController.getStats);
