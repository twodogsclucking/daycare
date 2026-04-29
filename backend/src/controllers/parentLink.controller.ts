import { Response } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth.middleware';
import { userTeachesStudent, userAdminsStudentSchool } from '../lib/ownership';
import { generateLinkCode, computeExpiry } from '../lib/linkCode';

export async function createLinkCode(req: AuthRequest, res: Response): Promise<void> {
  const { studentId } = req.body as { studentId?: unknown };

  if (!studentId || typeof studentId !== 'string') {
    res.status(400).json({ error: 'studentId is required and must be a string' });
    return;
  }

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { id: true, parentId: true },
  });

  if (!student) {
    res.status(404).json({ error: 'Student not found' });
    return;
  }

  const role = req.user!.role;
  const userId = req.user!.userId;

  const ownsAsTeacher = role === 'TEACHER' && (await userTeachesStudent(userId, studentId));
  const ownsAsAdmin = role === 'SCHOOL_ADMIN' && (await userAdminsStudentSchool(userId, studentId));

  if (!ownsAsTeacher && !ownsAsAdmin) {
    res.status(404).json({ error: 'Student not found' });
    return;
  }

  if (student.parentId !== null) {
    res.status(409).json({ error: 'Student is already linked to a parent' });
    return;
  }

  // Retry up to 3 times on the unlikely unique-constraint collision
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = generateLinkCode();
    try {
      const linkCode = await prisma.parentLinkCode.create({
        data: {
          code,
          studentId,
          createdById: req.user!.userId,
          expiresAt: computeExpiry(),
        },
        select: { id: true, code: true, studentId: true, expiresAt: true, createdAt: true },
      });
      res.status(201).json({ linkCode });
      return;
    } catch (err: unknown) {
      const isUniqueViolation =
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code: string }).code === 'P2002';
      if (!isUniqueViolation || attempt === 2) throw err;
    }
  }
}

export async function redeemLinkCode(req: AuthRequest, res: Response): Promise<void> {
  const { code } = req.body as { code?: unknown };

  if (!code || typeof code !== 'string') {
    res.status(400).json({ message: 'code is required and must be a string' });
    return;
  }

  const normalized = code.trim().toUpperCase();
  const INVALID = 'Invalid or expired code';

  const linkCode = await prisma.parentLinkCode.findUnique({
    where: { code: normalized },
    select: { id: true, studentId: true, expiresAt: true, consumedAt: true },
  });

  if (!linkCode) {
    res.status(404).json({ error: INVALID });
    return;
  }

  if (linkCode.consumedAt !== null) {
    res.status(404).json({ error: INVALID });
    return;
  }

  if (linkCode.expiresAt < new Date()) {
    res.status(404).json({ error: INVALID });
    return;
  }

  const student = await prisma.student.findUnique({
    where: { id: linkCode.studentId },
    select: { id: true, parentId: true },
  });

  if (!student) {
    res.status(404).json({ error: INVALID });
    return;
  }

  if (student.parentId !== null) {
    res.status(409).json({ error: 'Student already linked' });
    return;
  }

  const now = new Date();
  const userId = req.user!.userId;

  await prisma.$transaction([
    prisma.student.update({
      where: { id: linkCode.studentId },
      data: { parentId: userId },
    }),
    prisma.parentLinkCode.update({
      where: { id: linkCode.id },
      data: { consumedAt: now, consumedById: userId },
    }),
  ]);

  res.status(200).json({ studentId: linkCode.studentId, linkedAt: now });
}
