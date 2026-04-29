import { Response } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth.middleware';

export async function createSchool(req: AuthRequest, res: Response): Promise<void> {
  const { name, qpayConfig, superAdminId } = req.body as {
    name: string;
    qpayConfig?: object;
    superAdminId?: string;
  };

  if (!name) {
    res.status(400).json({ error: 'School name is required' });
    return;
  }

  // Default to the requesting SUPER_ADMIN if no superAdminId provided
  const adminId = superAdminId ?? req.user!.userId;

  const existing = await prisma.school.findUnique({ where: { superAdminId: adminId } });
  if (existing) {
    res.status(409).json({ error: 'This admin already manages a school' });
    return;
  }

  const school = await prisma.school.create({
    data: { name, qpayConfig: qpayConfig ?? undefined, superAdminId: adminId },
  });

  res.status(201).json({ school });
}

export async function listSchools(req: AuthRequest, res: Response): Promise<void> {
  const { userId, role } = req.user!;

  const schools =
    role === 'SUPER_ADMIN'
      ? await prisma.school.findMany({ include: { superAdmin: { select: { id: true, email: true } } } })
      : await prisma.school.findMany({
          where: { superAdminId: userId },
          include: { superAdmin: { select: { id: true, email: true } } },
        });

  res.json({ schools });
}

export async function getSchool(req: AuthRequest, res: Response): Promise<void> {
  const school = await prisma.school.findUnique({
    where: { id: req.params['id'] as string },
    include: { superAdmin: { select: { id: true, email: true } } },
  });

  if (!school) {
    res.status(404).json({ error: 'School not found' });
    return;
  }

  const { role, userId } = req.user!;
  const isOwner = school.superAdminId === userId;

  if (role !== 'SUPER_ADMIN' && !isOwner) {
    // 404-over-403: do not leak that this school exists to non-owners.
    res.status(404).json({ error: 'School not found' });
    return;
  }

  res.json({ school });
}

export async function updateSchool(req: AuthRequest, res: Response): Promise<void> {
  const { role, userId } = req.user!;

  const school = await prisma.school.findUnique({ where: { id: req.params['id'] as string } });
  if (!school) {
    res.status(404).json({ error: 'School not found' });
    return;
  }

  const isOwner = school.superAdminId === userId;
  if (role !== 'SUPER_ADMIN' && !isOwner) {
    // 404-over-403: do not leak that this school exists to non-owners.
    res.status(404).json({ error: 'School not found' });
    return;
  }

  const { name, qpayConfig } = req.body as { name?: string; qpayConfig?: object };

  const updated = await prisma.school.update({
    where: { id: req.params['id'] as string },
    data: {
      ...(name !== undefined && { name }),
      ...(qpayConfig !== undefined && { qpayConfig }),
    },
  });

  res.json({ school: updated });
}

export async function deleteSchool(req: AuthRequest, res: Response): Promise<void> {
  const school = await prisma.school.findUnique({ where: { id: req.params['id'] as string } });
  if (!school) {
    res.status(404).json({ error: 'School not found' });
    return;
  }

  await prisma.school.delete({ where: { id: req.params['id'] as string } });
  res.status(204).send();
}
