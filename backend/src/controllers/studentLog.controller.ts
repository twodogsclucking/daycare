import { Response } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth.middleware';
import { LogType } from '../generated/prisma/client';
import { userTeachesStudent } from '../lib/ownership';
import { parsePageParam } from '../lib/pageParam';

const VALID_LOG_TYPES = Object.values(LogType);

export async function createStudentLog(req: AuthRequest, res: Response): Promise<void> {
  const { studentId, type, content, photoUrl } = req.body as {
    studentId?: unknown;
    type?: unknown;
    content?: unknown;
    photoUrl?: unknown;
  };

  if (!studentId || typeof studentId !== 'string') {
    res.status(400).json({ error: 'studentId is required' });
    return;
  }
  if (!type || !VALID_LOG_TYPES.includes(type as LogType)) {
    res.status(400).json({ error: 'type must be DROPOFF, PICKUP, or NOTE' });
    return;
  }
  if (!content || typeof content !== 'string' || content.trim().length === 0 || content.trim().length > 2000) {
    res.status(400).json({ error: 'content must be 1-2000 characters' });
    return;
  }
  if (photoUrl !== undefined && typeof photoUrl !== 'string') {
    res.status(400).json({ error: 'photoUrl must be a string' });
    return;
  }

  const student = await prisma.student.findUnique({ where: { id: studentId }, select: { id: true } });
  if (!student || !(await userTeachesStudent(req.user!.userId, studentId))) {
    res.status(404).json({ error: 'Student not found' });
    return;
  }

  const log = await prisma.log.create({
    data: {
      type: type as LogType,
      content: content.trim(),
      photoUrl: photoUrl ?? null,
      studentId,
      authorId: req.user!.userId,
    },
    select: { id: true, type: true, content: true, photoUrl: true, studentId: true, authorId: true, createdAt: true },
  });

  res.status(201).json({ log });
}

export async function listStudentLogs(req: AuthRequest, res: Response): Promise<void> {
  const { userId, role } = req.user!;
  const studentId = req.params['id'] as string;

  if (!studentId) {
    res.status(400).json({ error: 'studentId is required' });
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

  if (role === 'TEACHER') {
    if (!(await userTeachesStudent(userId, studentId))) {
      res.status(404).json({ error: 'Student not found' });
      return;
    }
  } else {
    // PARENT
    if (student.parentId !== userId) {
      res.status(404).json({ error: 'Student not found' });
      return;
    }
  }

  const limit = parsePageParam(req.query['limit'], 50, 100);
  const offset = parsePageParam(req.query['offset'], 0, Number.MAX_SAFE_INTEGER);

  const logs = await prisma.log.findMany({
    where: { studentId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    skip: offset,
    select: { id: true, type: true, content: true, photoUrl: true, studentId: true, authorId: true, createdAt: true },
  });

  res.json({ logs });
}

export async function deleteStudentLog(req: AuthRequest, res: Response): Promise<void> {
  const logId = req.params['id'] as string;
  const userId = req.user!.userId;

  const log = await prisma.log.findUnique({
    where: { id: logId },
    select: { authorId: true },
  });

  // Return 404 whether the log doesn't exist or belongs to another teacher
  if (!log || log.authorId !== userId) {
    res.status(404).json({ error: 'Log not found' });
    return;
  }

  await prisma.log.delete({ where: { id: logId } });
  res.status(204).send();
}
