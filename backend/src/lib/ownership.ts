import { prisma } from './prisma';

export async function userOwnsSchool(userId: string, schoolId: string): Promise<boolean> {
  const school = await prisma.school.findUnique({ where: { id: schoolId }, select: { superAdminId: true } });
  return school?.superAdminId === userId;
}

export async function getClassWithSchool(classId: string) {
  return prisma.class.findUnique({
    where: { id: classId },
    select: { id: true, teacherId: true, schoolId: true, school: { select: { superAdminId: true } } },
  });
}

export async function userOwnsClassSchool(userId: string, classId: string): Promise<boolean> {
  const cls = await getClassWithSchool(classId);
  return cls?.school.superAdminId === userId;
}

export async function userTeachesClass(userId: string, classId: string): Promise<boolean> {
  const cls = await prisma.class.findUnique({ where: { id: classId }, select: { teacherId: true } });
  return cls?.teacherId === userId;
}

export async function userTeachesStudent(userId: string, studentId: string): Promise<boolean> {
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { class: { select: { teacherId: true } } },
  });
  return student?.class.teacherId === userId;
}

export async function teacherParentShareStudent(teacherId: string, parentId: string): Promise<boolean> {
  const count = await prisma.student.count({
    where: { parentId, class: { teacherId } },
  });
  return count > 0;
}

export async function userAdminsStudentSchool(userId: string, studentId: string): Promise<boolean> {
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { class: { select: { school: { select: { superAdminId: true } } } } },
  });
  return student?.class.school.superAdminId === userId;
}

export async function userIsStudentParent(userId: string, studentId: string): Promise<boolean> {
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { parentId: true },
  });
  return student?.parentId === userId;
}

export async function userAdminsInvoiceSchool(userId: string, invoiceId: string): Promise<boolean> {
  const inv = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    select: { student: { select: { class: { select: { school: { select: { superAdminId: true } } } } } } },
  });
  return inv?.student.class.school.superAdminId === userId;
}
