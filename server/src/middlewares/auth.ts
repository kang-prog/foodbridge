import type { Request, Response, NextFunction } from 'express';
import type { UserRole } from '@prisma/client';
import { prisma } from '../config/db';
import { verifyAccessToken } from '../utils/crypto';
import { AppError } from '../utils/errors';

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next(AppError.unauthorized('Missing or invalid Authorization header'));
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    next(AppError.unauthorized('Missing bearer token'));
    return;
  }

  try {
    req.user = verifyAccessToken(token);
    next();
  } catch {
    next(AppError.unauthorized('Invalid or expired access token', 'TOKEN_EXPIRED'));
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(AppError.unauthorized());
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(AppError.forbidden(`Access restricted to: ${roles.join(', ')}`));
      return;
    }
    next();
  };
}

/**
 * Checks verification status against the database rather than trusting a
 * potentially stale JWT claim, so admin approvals and rejections take effect immediately.
 */
export async function requireVerified(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.user) {
    next(AppError.unauthorized());
    return;
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { verificationStatus: true },
    });

    if (!user) {
      next(AppError.unauthorized('Account no longer exists'));
      return;
    }

    req.user.verificationStatus = user.verificationStatus;

    if (user.verificationStatus !== 'VERIFIED') {
      next(
        AppError.forbidden(
          user.verificationStatus === 'REJECTED'
            ? 'Your account verification was rejected. Please contact support.'
            : 'Your account is pending admin verification.',
          'ACCOUNT_NOT_VERIFIED'
        )
      );
      return;
    }

    next();
  } catch (err) {
    next(err);
  }
}
