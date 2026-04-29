import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth.middleware';
const SALT_ROUNDS = 12;

function signToken(userId: string, role: string): string {
  const secret = process.env.JWT_SECRET!;
  return jwt.sign({ userId, role }, secret, { expiresIn: '7d' });
}

function sanitizeUser(user: { id: string; email: string; role: string; createdAt: Date; updatedAt: Date }) {
  return { id: user.id, email: user.email, role: user.role, createdAt: user.createdAt, updatedAt: user.updatedAt };
}

export async function register(req: Request, res: Response): Promise<void> {
  const { email, password, role } = req.body as { email: string; password: string; role?: string };

  if (!email || !password) {
    res.status(400).json({ message: 'Email and password are required' });
    return;
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    res.status(409).json({ message: 'Email already registered' });
    return;
  }

  // First user ever becomes SUPER_ADMIN for dev bootstrapping
  const userCount = await prisma.user.count();
  const assignedRole = userCount === 0 ? 'SUPER_ADMIN' : ((role as any) ?? 'PARENT');

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await prisma.user.create({
    data: { email, passwordHash, role: assignedRole },
  });

  const token = signToken(user.id, user.role);
  res.status(201).json({ token, user: sanitizeUser(user) });
}

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as { email: string; password: string };

  if (!email || !password) {
    res.status(400).json({ message: 'Email and password are required' });
    return;
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    res.status(401).json({ message: 'Invalid credentials' });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ message: 'Invalid credentials' });
    return;
  }

  const token = signToken(user.id, user.role);
  res.json({ token, user: sanitizeUser(user) });
}

export async function me(req: AuthRequest, res: Response): Promise<void> {
  const userId = req.user!.userId;

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    res.status(404).json({ message: 'User not found' });
    return;
  }

  res.json({ user: sanitizeUser(user) });
}
