import { Response } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth.middleware';
import { userOwnsClassSchool, getClassWithSchool, userTeachesClass } from '../lib/ownership';

export async function createStudent(req: AuthRequest, res: Response): Promise<void> {
  const { userId, role } = req.user!;
  const { name, classId, parentId } = req.body as {
    name: string;
    classId: string;
    parentId?: string;
  };

  if (!name || !classId) {
    res.status(400).json({ error: 'name and classId are required' });
    return;
  }

  const cls = await getClassWithSchool(classId);
  if (!cls) {
    res.status(404).json({ error: 'Class not found' });
    return;
  }

  const authorized =
    role === 'SCHOOL_ADMIN'
      ? cls.school.superAdminId === userId
      : cls.teacherId === userId; // TEACHER

  if (!authorized) {
    res.status(403).json({ error: 'Forbidden: you do not manage this class' });
    return;
  }

  const student = await prisma.student.create({
    data: { name, classId, parentId: parentId ?? null },
  });

  res.status(201).json({ student });
}

export async function listStudents(req: AuthRequest, res: Response): Promise<void> {
  const { userId, role } = req.user!;
  const classIdFilter = req.query['classId'] as string | undefined;

  const include = { class: { select: { id: true, name: true } } };

  let students;

  if (role === 'SUPER_ADMIN') {
    students = await prisma.student.findMany({
      where: classIdFilter ? { classId: classIdFilter } : undefined,
      include,
    });
  } else if (role === 'SCHOOL_ADMIN') {
    students = await prisma.student.findMany({
      where: { class: { school: { superAdminId: userId } } },
      include,
    });
  } else if (role === 'TEACHER') {
    students = await prisma.student.findMany({
      where: { class: { teacherId: userId } },
      include,
    });
  } else {
    // PARENT: only their own children
    students = await prisma.student.findMany({
      where: { parentId: userId },
      include,
    });
  }

  res.json({ students });
}

export async function getStudent(req: AuthRequest, res: Response): Promise<void> {
  const { userId, role } = req.user!;
  const studentId = req.params['id'] as string;

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: { class: { select: { id: true, name: true, schoolId: true, teacherId: true, school: { select: { superAdminId: true } } } } },
  });

  if (!student) {
    res.status(404).json({ error: 'Student not found' });
    return;
  }

  const visible = isStudentVisible(student, userId, role);
  if (!visible) {
    res.status(404).json({ error: 'Student not found' });
    return;
  }

  // Strip internal fields before responding
  const { class: { school: _school, ...cls }, ...rest } = student as any;
  res.json({ student: { ...rest, class: cls } });
}

export async function updateStudent(req: AuthRequest, res: Response): Promise<void> {
  const { userId, role } = req.user!;
  const studentId = req.params['id'] as string;

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { classId: true, class: { select: { teacherId: true, school: { select: { superAdminId: true } } } } },
  });

  if (!student) {
    res.status(404).json({ error: 'Student not found' });
    return;
  }

  const ownsSchool = student.class.school.superAdminId === userId;
  const teachesClass = student.class.teacherId === userId;

  if (role === 'SCHOOL_ADMIN' && !ownsSchool) {
    res.status(404).json({ error: 'Student not found' });
    return;
  }
  if (role === 'TEACHER' && !teachesClass) {
    res.status(404).json({ error: 'Student not found' });
    return;
  }

  const { name, classId } = req.body as { name?: string; classId?: string };

  if (classId !== undefined && classId !== student.classId) {
    const destCls = await getClassWithSchool(classId);
    if (!destCls) {
      res.status(404).json({ error: 'Destination class not found' });
      return;
    }
    const destAuthorized =
      role === 'SUPER_ADMIN' ||
      (role === 'SCHOOL_ADMIN' && destCls.school.superAdminId === userId) ||
      (role === 'TEACHER' && destCls.teacherId === userId);
    if (!destAuthorized) {
      res.status(403).json({ error: 'Forbidden: you do not manage the destination class' });
      return;
    }
  }

  const updated = await prisma.student.update({
    where: { id: studentId },
    data: {
      ...(name !== undefined && { name }),
      ...(classId !== undefined && { classId }),
    },
  });

  res.json({ student: updated });
}

export async function deleteStudent(req: AuthRequest, res: Response): Promise<void> {
  const { userId, role } = req.user!;
  const studentId = req.params['id'] as string;

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { class: { select: { school: { select: { superAdminId: true } } } } },
  });

  if (!student) {
    res.status(404).json({ error: 'Student not found' });
    return;
  }

  if (role !== 'SUPER_ADMIN' && student.class.school.superAdminId !== userId) {
    res.status(404).json({ error: 'Student not found' });
    return;
  }

  await prisma.student.delete({ where: { id: studentId } });
  res.status(204).send();
}

function isStudentVisible(
  student: {
    parentId: string | null;
    classId: string;
    class: { teacherId: string | null; school: { superAdminId: string } };
  },
  userId: string,
  role: string,
): boolean {
  if (role === 'SUPER_ADMIN') return true;
  if (role === 'SCHOOL_ADMIN') return student.class.school.superAdminId === userId;
  if (role === 'TEACHER') return student.class.teacherId === userId;
  return student.parentId === userId; // PARENT
}
