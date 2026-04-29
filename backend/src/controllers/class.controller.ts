import { Response } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth.middleware';
import { userOwnsSchool, getClassWithSchool } from '../lib/ownership';

const SAFE_USER_SELECT = { id: true, email: true, role: true } as const;

export async function createClass(req: AuthRequest, res: Response): Promise<void> {
  const { name, schoolId, teacherId, cctvUrl } = req.body as {
    name: string;
    schoolId: string;
    teacherId?: string;
    cctvUrl?: string;
  };

  if (!name) {
    res.status(400).json({ error: 'Class name is required' });
    return;
  }

  if (!schoolId) {
    res.status(400).json({ error: 'School ID is required' });
    return;
  }

  if (!(await userOwnsSchool(req.user!.userId, schoolId))) {
    res.status(403).json({ error: 'Forbidden: you do not manage this school' });
    return;
  }

  if (teacherId !== undefined) {
    const teacher = await prisma.user.findUnique({ where: { id: teacherId }, select: { role: true } });
    if (!teacher || teacher.role !== 'TEACHER') {
      res.status(400).json({ error: 'teacherId must reference an existing user with role TEACHER' });
      return;
    }
  }

  const cls = await prisma.class.create({
    data: { name, schoolId, teacherId: teacherId ?? null, cctvUrl: cctvUrl ?? null },
  });

  res.status(201).json({ class: cls });
}

export async function listClasses(req: AuthRequest, res: Response): Promise<void> {
  const { userId, role } = req.user!;
  const schoolIdFilter = req.query['schoolId'] as string | undefined;

  const include = {
    school: { select: { id: true, name: true } },
    teacher: { select: SAFE_USER_SELECT },
  };

  let classes;

  if (role === 'SUPER_ADMIN') {
    classes = await prisma.class.findMany({
      where: schoolIdFilter ? { schoolId: schoolIdFilter } : undefined,
      include,
    });
  } else if (role === 'SCHOOL_ADMIN') {
    classes = await prisma.class.findMany({
      where: { school: { superAdminId: userId } },
      include,
    });
  } else if (role === 'TEACHER') {
    classes = await prisma.class.findMany({
      where: { teacherId: userId },
      include,
    });
  } else {
    // PARENT: classes containing at least one of their students
    classes = await prisma.class.findMany({
      where: { students: { some: { parentId: userId } } },
      include,
    });
  }

  res.json({ classes });
}

export async function getClass(req: AuthRequest, res: Response): Promise<void> {
  const { userId, role } = req.user!;
  const classId = req.params['id'] as string;

  const cls = await prisma.class.findUnique({
    where: { id: classId },
    include: {
      school: { select: { id: true, name: true, superAdminId: true } },
      teacher: { select: SAFE_USER_SELECT },
    },
  });

  if (!cls) {
    res.status(404).json({ error: 'Class not found' });
    return;
  }

  const visible = await isClassVisible(cls, userId, role);
  if (!visible) {
    res.status(404).json({ error: 'Class not found' });
    return;
  }

  // Strip internal superAdminId from response
  const { school: { superAdminId: _sa, ...school }, ...rest } = cls;
  res.json({ class: { ...rest, school } });
}

export async function updateClass(req: AuthRequest, res: Response): Promise<void> {
  const { userId, role } = req.user!;
  const classId = req.params['id'] as string;

  const cls = await getClassWithSchool(classId);
  if (!cls) {
    res.status(404).json({ error: 'Class not found' });
    return;
  }

  const isOwner = cls.school.superAdminId === userId;
  const isAssignedTeacher = cls.teacherId === userId;

  if (role === 'TEACHER') {
    if (!isAssignedTeacher) {
      res.status(404).json({ error: 'Class not found' });
      return;
    }
    const { cctvUrl, ...rest } = req.body as Record<string, unknown>;
    if (Object.keys(rest).length > 0) {
      res.status(403).json({ error: 'Forbidden: teachers may only update cctvUrl' });
      return;
    }
    const updated = await prisma.class.update({
      where: { id: classId },
      data: { cctvUrl: cctvUrl as string | null | undefined },
    });
    res.json({ class: updated });
    return;
  }

  if (role !== 'SUPER_ADMIN' && !isOwner) {
    res.status(404).json({ error: 'Class not found' });
    return;
  }

  const { name, teacherId, cctvUrl } = req.body as {
    name?: string;
    teacherId?: string | null;
    cctvUrl?: string | null;
  };

  if (teacherId !== undefined && teacherId !== null) {
    const teacher = await prisma.user.findUnique({ where: { id: teacherId }, select: { role: true } });
    if (!teacher || teacher.role !== 'TEACHER') {
      res.status(400).json({ error: 'teacherId must reference an existing user with role TEACHER' });
      return;
    }
  }

  const updated = await prisma.class.update({
    where: { id: classId },
    data: {
      ...(name !== undefined && { name }),
      ...(teacherId !== undefined && { teacherId }),
      ...(cctvUrl !== undefined && { cctvUrl }),
    },
  });

  res.json({ class: updated });
}

export async function deleteClass(req: AuthRequest, res: Response): Promise<void> {
  const { userId, role } = req.user!;
  const classId = req.params['id'] as string;

  const cls = await getClassWithSchool(classId);
  if (!cls) {
    res.status(404).json({ error: 'Class not found' });
    return;
  }

  const isOwner = cls.school.superAdminId === userId;
  if (role !== 'SUPER_ADMIN' && !isOwner) {
    res.status(404).json({ error: 'Class not found' });
    return;
  }

  await prisma.class.delete({ where: { id: classId } });
  res.status(204).send();
}

// Returns true if the user should be able to see this class
async function isClassVisible(
  cls: { id: string; teacherId: string | null; school: { superAdminId: string } },
  userId: string,
  role: string,
): Promise<boolean> {
  if (role === 'SUPER_ADMIN') return true;
  if (role === 'SCHOOL_ADMIN') return cls.school.superAdminId === userId;
  if (role === 'TEACHER') return cls.teacherId === userId;
  // PARENT
  const count = await prisma.student.count({ where: { classId: cls.id, parentId: userId } });
  return count > 0;
}
