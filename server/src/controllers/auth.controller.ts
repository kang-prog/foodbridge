import type { Request, Response } from 'express';
import { env } from '../config/env';
import { authService } from '../services/auth.service';
import { asyncHandler } from '../utils/asyncHandler';

const REFRESH_COOKIE_NAME = 'fb_refresh';

function setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    expires: expiresAt,
    path: '/api/auth',
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/api/auth',
  });
}

export const authController = {
  register: asyncHandler(async (req: Request, res: Response) => {
    const session = await authService.register(req.body);
    setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt);
    res.status(201).json({
      accessToken: session.accessToken,
      user: session.user,
    });
  }),

  login: asyncHandler(async (req: Request, res: Response) => {
    const session = await authService.login(req.body.email, req.body.password);
    setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt);
    res.json({
      accessToken: session.accessToken,
      user: session.user,
    });
  }),

  refresh: asyncHandler(async (req: Request, res: Response) => {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    try {
      const session = await authService.refresh(rawToken);
      setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt);
      res.json({
        accessToken: session.accessToken,
        user: session.user,
      });
    } catch (err) {
      clearRefreshCookie(res);
      throw err;
    }
  }),

  logout: asyncHandler(async (req: Request, res: Response) => {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await authService.logout(rawToken);
    clearRefreshCookie(res);
    res.status(204).send();
  }),

  me: asyncHandler(async (req: Request, res: Response) => {
    const user = await authService.getMe(req.user!.id);
    res.json({ user });
  }),

  updateMe: asyncHandler(async (req: Request, res: Response) => {
    const user = await authService.updateMe(req.user!.id, req.body);
    res.json({ user });
  }),
};
