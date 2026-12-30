import { Router } from 'express';
import { prisma } from '../config/db';
import { adminController } from '../controllers/admin.controller';
import { asyncHandler } from '../utils/asyncHandler';

export const publicRouter = Router();

publicRouter.get(
  '/health',
  asyncHandler(async (_req, res) => {
    const result = await prisma.$queryRaw<Array<{ postgis_version: string }>>`
      SELECT PostGIS_Version() AS "postgis_version"
    `;
    res.json({
      status: 'ok',
      database: 'connected',
      postgis: result[0]?.postgis_version ?? 'unknown',
      timestamp: new Date().toISOString(),
    });
  })
);

publicRouter.get('/impact/public', adminController.getPublicImpact);
