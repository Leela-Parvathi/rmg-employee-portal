import { Request, Response, NextFunction } from 'express';
import { UserType } from '@prisma/client';

export function requireAdminRmg(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ message: 'Authentication required' });
    return;
  }
  if (req.user.userType !== UserType.ADMIN_RMG) {
    res.status(403).json({ message: 'Admin/RMG access required' });
    return;
  }
  next();
}

export function requireSelfOrAdminRmg(paramName = 'id') {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ message: 'Authentication required' });
      return;
    }
    if (req.user.userType === UserType.ADMIN_RMG) {
      next();
      return;
    }
    const targetEmployeeId = req.params[paramName];
    if (!req.user.employeeId || req.user.employeeId !== targetEmployeeId) {
      res.status(403).json({ message: "You cannot modify another employee's profile" });
      return;
    }
    next();
  };
}
