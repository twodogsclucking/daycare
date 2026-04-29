import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';

// ─── Fixtures ────────────────────────────────────────────────────────────────

const suffix = crypto.randomBytes(6).toString('hex');
const FAKE_HASH = '$2a$04$testhashfortestingpurposesonly.XXXXXXXXXXXXXXXXXXXXXX';

let adminId: string;
let otherAdminId: string;
let teacherId: string;
let parentId: string;
let schoolId: string;
let otherSchoolId: string;
let classId: string;
let otherClassId: string;
let studentId: string;
let otherStudentId: string;
let invoiceIds: string[] = [];

let adminToken: string;
let otherAdminToken: string;
let teacherToken: string;
let parentToken: string;

beforeAll(async () => {
  const secret = process.env['JWT_SECRET']!;

  const admin = await prisma.user.create({
    data: { email: `ilbr-admin-${suffix}@test.invalid`, passwordHash: FAKE_HASH, role: 'SCHOOL_ADMIN' },
  });
  adminId = admin.id;

  const otherAdmin = await prisma.user.create({
    data: { email: `ilbr-other-${suffix}@test.invalid`, passwordHash: FAKE_HASH, role: 'SCHOOL_ADMIN' },
  });
  otherAdminId = otherAdmin.id;

  const teacher = await prisma.user.create({
    data: { email: `ilbr-teacher-${suffix}@test.invalid`, passwordHash: FAKE_HASH, role: 'TEACHER' },
  });
  teacherId = teacher.id;

  const parent = await prisma.user.create({
    data: { email: `ilbr-parent-${suffix}@test.invalid`, passwordHash: FAKE_HASH, role: 'PARENT' },
  });
  parentId = parent.id;

  const school = await prisma.school.create({
    data: { name: `ILBR School ${suffix}`, superAdminId: admin.id },
  });
  schoolId = school.id;

  const otherSchool = await prisma.school.create({
    data: { name: `ILBR Other School ${suffix}`, superAdminId: otherAdmin.id },
  });
  otherSchoolId = otherSchool.id;

  const cls = await prisma.class.create({
    data: { name: `ILBR Class ${suffix}`, schoolId: school.id, teacherId: teacher.id },
  });
  classId = cls.id;

  // Extra class + student in otherAdmin's school — used for the cross-school studentId filter test
  const otherClass = await prisma.class.create({
    data: { name: `ILBR Other Class ${suffix}`, schoolId: otherSchool.id },
  });
  otherClassId = otherClass.id;

  const student = await prisma.student.create({
    data: { name: `ILBR Student ${suffix}`, classId: cls.id, parentId: parent.id },
  });
  studentId = student.id;

  const otherStudent = await prisma.student.create({
    data: { name: `ILBR Other Student ${suffix}`, classId: otherClass.id },
  });
  otherStudentId = otherStudent.id;

  // 3 invoices on the main student: 1 PENDING, 2 PAID
  const inv1 = await prisma.invoice.create({
    data: { studentId: student.id, amount: '50000.00', status: 'PENDING' },
  });
  const inv2 = await prisma.invoice.create({
    data: { studentId: student.id, amount: '75000.00', status: 'PAID' },
  });
  const inv3 = await prisma.invoice.create({
    data: { studentId: student.id, amount: '80000.00', status: 'PAID' },
  });
  invoiceIds = [inv1.id, inv2.id, inv3.id];

  adminToken = jwt.sign({ userId: adminId, role: 'SCHOOL_ADMIN' }, secret);
  otherAdminToken = jwt.sign({ userId: otherAdminId, role: 'SCHOOL_ADMIN' }, secret);
  teacherToken = jwt.sign({ userId: teacherId, role: 'TEACHER' }, secret);
  parentToken = jwt.sign({ userId: parentId, role: 'PARENT' }, secret);
});

afterAll(async () => {
  await prisma.invoice.deleteMany({ where: { id: { in: invoiceIds } } });
  await prisma.student.deleteMany({ where: { id: { in: [studentId, otherStudentId] } } });
  await prisma.class.deleteMany({ where: { id: { in: [classId, otherClassId] } } });
  await prisma.school.deleteMany({ where: { id: { in: [schoolId, otherSchoolId] } } });
  await prisma.user.deleteMany({ where: { id: { in: [adminId, otherAdminId, teacherId, parentId] } } });
  await prisma.$disconnect();
});

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('GET /api/invoices', () => {
  it('returns 401 when no auth token is provided', async () => {
    const res = await request(app).get('/api/invoices');
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 200 with all 3 invoices for SCHOOL_ADMIN who owns the school', async () => {
    const res = await request(app)
      .get('/api/invoices')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('invoices');
    expect(res.body.invoices).toHaveLength(3);

    // Ordered createdAt desc
    const invoices = res.body.invoices as Array<{ createdAt: string }>;
    expect(new Date(invoices[0]!.createdAt).getTime()).toBeGreaterThanOrEqual(
      new Date(invoices[1]!.createdAt).getTime(),
    );
  });

  it('returns 200 with empty invoices array for SCHOOL_ADMIN who owns no matching invoices', async () => {
    const res = await request(app)
      .get('/api/invoices')
      .set('Authorization', `Bearer ${otherAdminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ invoices: [] });
  });

  it('returns 200 with all 3 invoices for TEACHER of the class, including student.name', async () => {
    const res = await request(app)
      .get('/api/invoices')
      .set('Authorization', `Bearer ${teacherToken}`);

    expect(res.status).toBe(200);
    expect(res.body.invoices).toHaveLength(3);

    const first = res.body.invoices[0] as { student: { name: string } };
    expect(typeof first.student.name).toBe('string');
    expect(first.student.name.length).toBeGreaterThan(0);
  });

  it('returns 200 with all 3 invoices for PARENT of the student', async () => {
    const res = await request(app)
      .get('/api/invoices')
      .set('Authorization', `Bearer ${parentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.invoices).toHaveLength(3);
  });

  it('returns 200 with exactly 2 PAID invoices when status=PAID filter applied', async () => {
    const res = await request(app)
      .get('/api/invoices?status=PAID')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.invoices).toHaveLength(2);
    for (const inv of res.body.invoices as Array<{ status: string }>) {
      expect(inv.status).toBe('PAID');
    }
  });

  it('returns 400 for invalid status query param with correct error string', async () => {
    const res = await request(app)
      .get('/api/invoices?status=CANCELLED')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(400);
    // This endpoint uses 'status must be PENDING or PAID' — not 'invalid status'
    expect(res.body).toEqual({ error: 'status must be PENDING or PAID' });
  });

  it('returns 200 with exactly 1 invoice when limit=1 is applied', async () => {
    const res = await request(app)
      .get('/api/invoices?limit=1')
      .set('Authorization', `Bearer ${parentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.invoices).toHaveLength(1);
    // This endpoint does not return a total field
    expect(res.body).not.toHaveProperty('total');
  });

  it('returns 200 with empty invoices when studentId filter is a cross-school student', async () => {
    // otherStudent belongs to otherAdmin's school; admin's role-scoped filter ANDs with studentId,
    // so the intersection is empty (no existence leak)
    const res = await request(app)
      .get(`/api/invoices?studentId=${otherStudentId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ invoices: [] });
  });
});
