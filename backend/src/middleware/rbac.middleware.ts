import { Response, NextFunction } from 'express';
import { Role } from '../generated/prisma/client';
import { AuthRequest } from './auth.middleware';

export function authorizeRoles(allowed: Role[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const role = req.user?.role;

    if (!role || !allowed.includes(role)) {
      res.status(403).json({ message: 'Forbidden: insufficient permissions' });
      return;
    }

    next();
  };
}
