import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { AccountStatus } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { loginSchema } from '../validators/schemas';
import {
  AUTH_COOKIE_NAME,
  authenticate,
  getJwtSecret,
} from '../middleware/authenticate';

const router = Router();

router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            designation: true,
            department: true,
          },
        },
      },
    });

    if (!user) {
      res.status(401).json({ message: 'Invalid email or password' });
      return;
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      res.status(401).json({ message: 'Invalid email or password' });
      return;
    }

    // Both accountStatus === ACTIVE and isLoginEnabled === true are required
    if (user.accountStatus !== AccountStatus.ACTIVE || !user.isLoginEnabled) {
      res.status(403).json({
        message: 'Your account is inactive or login is disabled. Contact RMG.',
      });
      return;
    }

    const expiresIn = process.env.JWT_EXPIRES_IN || '8h';
    const token = jwt.sign({ userId: user.id }, getJwtSecret(), {
      expiresIn: expiresIn as jwt.SignOptions['expiresIn'],
    });

    res.cookie(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 8 * 60 * 60 * 1000,
    });

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        userType: user.userType,
        employeeId: user.employeeId,
        employee: user.employee,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (_req: Request, res: Response) => {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
  res.json({ message: 'Logged out successfully' });
});

router.get('/me', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        email: true,
        userType: true,
        accountStatus: true,
        isLoginEnabled: true,
        employeeId: true,
        employee: {
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            designation: true,
            department: true,
            location: true,
          },
        },
      },
    });

    res.json({ user });
  } catch (err) {
    next(err);
  }
});

export default router;
