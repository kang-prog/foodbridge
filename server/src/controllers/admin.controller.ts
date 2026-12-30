import type { Request, Response } from 'express';
import { adminService } from '../services/admin.service';
import { asyncHandler } from '../utils/asyncHandler';

export const adminController = {
  listUsers: asyncHandler(async (req: Request, res: Response) => {
    const data = await adminService.listUsers(req.query as never);
    res.json(data);
  }),

  updateVerification: asyncHandler(async (req: Request, res: Response) => {
    const user = await adminService.updateVerification(
      req.params.id,
      req.user!.id,
      req.body.status
    );
    res.json({ user });
  }),

  getStats: asyncHandler(async (_req: Request, res: Response) => {
    const stats = await adminService.getStats();
    res.json({ stats });
  }),

  getPublicImpact: asyncHandler(async (_req: Request, res: Response) => {
    const impact = await adminService.getPublicImpact();
    res.json({ impact });
  }),
};
