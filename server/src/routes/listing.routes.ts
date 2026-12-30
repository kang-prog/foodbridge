import { Router } from 'express';
import { listingController } from '../controllers/listing.controller';
import { requireAuth, requireRole, requireVerified } from '../middlewares/auth';
import { claimLimiter } from '../middlewares/rateLimit';
import { listingPhotoUpload } from '../middlewares/upload';
import { validate } from '../middlewares/validate';
import { uuidParamSchema } from '../validators/auth.validators';
import { mineQuerySchema, nearbyQuerySchema } from '../validators/listing.validators';

export const listingRouter = Router();

listingRouter.use(requireAuth);

listingRouter.get(
  '/nearby',
  requireRole('NGO', 'ADMIN'),
  validate({ query: nearbyQuerySchema }),
  listingController.nearby
);

listingRouter.get(
  '/mine',
  requireRole('RESTAURANT', 'NGO'),
  validate({ query: mineQuerySchema }),
  listingController.mine
);

listingRouter.get(
  '/:id',
  validate({ params: uuidParamSchema }),
  listingController.getById
);

listingRouter.post(
  '/',
  requireRole('RESTAURANT'),
  requireVerified,
  listingPhotoUpload.single('photo'),
  listingController.create
);

listingRouter.post(
  '/:id/claim',
  requireRole('NGO'),
  requireVerified,
  claimLimiter,
  validate({ params: uuidParamSchema }),
  listingController.claim
);

listingRouter.post(
  '/:id/pickup',
  requireRole('NGO'),
  requireVerified,
  validate({ params: uuidParamSchema }),
  listingController.pickup
);

listingRouter.delete(
  '/:id',
  requireRole('RESTAURANT'),
  validate({ params: uuidParamSchema }),
  listingController.remove
);
