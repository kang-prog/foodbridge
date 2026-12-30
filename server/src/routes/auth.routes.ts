import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { requireAuth } from '../middlewares/auth';
import { authLimiter } from '../middlewares/rateLimit';
import { validate } from '../middlewares/validate';
import {
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../validators/auth.validators';

export const authRouter = Router();

authRouter.post('/register', authLimiter, validate({ body: registerSchema }), authController.register);
authRouter.post('/login', authLimiter, validate({ body: loginSchema }), authController.login);
authRouter.post('/refresh', authController.refresh);
authRouter.post('/logout', authController.logout);
authRouter.get('/me', requireAuth, authController.me);
authRouter.patch(
  '/me',
  requireAuth,
  validate({ body: updateProfileSchema }),
  authController.updateMe
);
