import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AccountStatus, UserType } from '@prisma/client';
import { prisma } from '../utils/prisma';

export interface AuthUser {
  id: string;
  email: string;
  userType: UserType;
  employeeId: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const AUTH_COOKIE_NAME = 'rmg_auth_token';

export function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'rmg-portal-dev-secret-change-in-production-2026';
}

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const token = bearerToken || req.cookies?.[AUTH_COOKIE_NAME];
    if (!token) {
      res.status(401).json({ message: 'Authentication required' });
      return;
    }

    const decoded = jwt.verify(token, getJwtSecret()) as { userId: string };
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        userType: true,
        employeeId: true,
        accountStatus: true,
        isLoginEnabled: true,
      },
    });

    if (!user) {
      res.status(401).json({ message: 'Invalid session' });
      return;
    }

    // Enforce both accountStatus === ACTIVE and isLoginEnabled === true on every request
    if (user.accountStatus !== AccountStatus.ACTIVE || !user.isLoginEnabled) {
      res.clearCookie(AUTH_COOKIE_NAME);
      res.status(403).json({ message: 'Account is inactive or login is disabled' });
      return;
    }

    req.user = {
      id: user.id,
      email: user.email,
      userType: user.userType,
      employeeId: user.employeeId,
    };

    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired authentication token' });
  }
}
