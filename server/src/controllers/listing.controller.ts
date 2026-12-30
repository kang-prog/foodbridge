import type { Request, Response } from 'express';
import { storageService } from '../middlewares/upload';
import { listingService } from '../services/listing.service';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/errors';
import { createListingSchema } from '../validators/listing.validators';
import { ZodError } from 'zod';

export const listingController = {
  create: asyncHandler(async (req: Request, res: Response) => {
    let parsedBody;
    try {
      parsedBody = createListingSchema.parse(req.body);
    } catch (err) {
      // Remove uploaded file if body validation fails to prevent orphan disk files
      if (req.file) {
        await storageService.removeFile(storageService.getPublicUrl(req.file.filename));
      }
      if (err instanceof ZodError) {
        throw AppError.badRequest(
          'Validation failed',
          'VALIDATION_ERROR',
          err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }))
        );
      }
      throw err;
    }

    const photoUrl = req.file ? storageService.getPublicUrl(req.file.filename) : null;
    try {
      const listing = await listingService.createListing(req.user!.id, {
        ...parsedBody,
        photoUrl,
      });
      res.status(201).json({ listing });
    } catch (err) {
      await storageService.removeFile(photoUrl);
      throw err;
    }
  }),

  nearby: asyncHandler(async (req: Request, res: Response) => {
    const data = await listingService.getNearbyListings(req.user!, req.query as never);
    res.json(data);
  }),

  mine: asyncHandler(async (req: Request, res: Response) => {
    const data = await listingService.getMyListings(req.user!, req.query as never);
    res.json(data);
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const listing = await listingService.getListingById(req.params.id, req.user!);
    res.json({ listing });
  }),

  claim: asyncHandler(async (req: Request, res: Response) => {
    const listing = await listingService.claimListing(req.params.id, req.user!.id);
    res.json({ listing });
  }),

  pickup: asyncHandler(async (req: Request, res: Response) => {
    const listing = await listingService.markPickedUp(req.params.id, req.user!.id);
    res.json({ listing });
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    await listingService.deleteListing(req.params.id, req.user!.id);
    res.status(204).send();
  }),
};
