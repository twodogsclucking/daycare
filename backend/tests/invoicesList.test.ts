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
let studentAId: string;
let studentBId: string;
let invoicePendingId: string;
let invoicePaidId: string;

let adminToken: string;
let otherAdminToken: string;
let teacherToken: string;
let parentToken: string;

beforeAll(async () => {
  const secret = process.env['JWT_SECRET']!;

  const admin = await prisma.user.create({
    data: { email: `il-admin-${suffix}@test.invalid`, passwordHash: FAKE_HASH, role: 'SCHOOL_ADMIN' },
  });
  adminId = admin.id;

  const otherAdmin = await prisma.user.create({
    data: { email: `il-other-${suffix}@test.invalid`, passwordHash: FAKE_HASH, role: 'SCHOOL_ADMIN' },
  });
  otherAdminId = otherAdmin.id;

  const teacher = await prisma.user.create({
    data: { email: `il-teacher-${suffix}@test.invalid`, passwordHash: FAKE_HASH, role: 'TEACHER' },
  });
  teacherId = teacher.id;

  const parent = await prisma.user.create({
    data: { email: `il-parent-${suffix}@test.invalid`, passwordHash: FAKE_HASH, role: 'PARENT' },
  });
  parentId = parent.id;

  const school = await prisma.school.create({
    data: { name: `IL School ${suffix}`, superAdminId: admin.id },
  });
  schoolId = school.id;

  const otherSchool = await prisma.school.create({
    data: { name: `IL Other School ${suffix}`, superAdminId: otherAdmin.id },
  });
  otherSchoolId = otherSchool.id;

  const cls = await prisma.class.create({
    data: { name: `IL Class ${suffix}`, schoolId: school.id, teacherId: teacher.id },
  });
  classId = cls.id;

  const studentA = await prisma.student.create({
    data: { name: `IL Student A ${suffix}`, classId: cls.id, parentId: parent.id },
  });
  studentAId = studentA.id;

  const studentB = await prisma.student.create({
    data: { name: `IL Student B ${suffix}`, classId: cls.id },
  });
  studentBId = studentB.id;

  const invoicePending = await prisma.invoice.create({
    data: { studentId: studentA.id, amount: '50000.00', status: 'PENDING' },
  });
  invoicePendingId = invoicePending.id;

  const invoicePaid = await prisma.invoice.create({
    data: { studentId: studentB.id, amount: '75000.00', status: 'PAID' },
  });
  invoicePaidId = invoicePaid.id;

  adminToken = jwt.sign({ userId: adminId, role: 'SCHOOL_ADMIN' }, secret);
  otherAdminToken = jwt.sign({ userId: otherAdminId, role: 'SCHOOL_ADMIN' }, secret);
  teacherToken = jwt.sign({ userId: teacherId, role: 'TEACHER' }, secret);
  parentToken = jwt.sign({ userId: parentId, role: 'PARENT' }, secret);
});

afterAll(async () => {
  await prisma.invoice.deleteMany({ where: { id: { in: [invoicePendingId, invoicePaidId] } } });
  await prisma.student.deleteMany({ where: { id: { in: [studentAId, studentBId] } } });
  await prisma.class.delete({ where: { id: classId } });
  await prisma.school.deleteMany({ where: { id: { in: [schoolId, otherSchoolId] } } });
  await prisma.user.deleteMany({ where: { id: { in: [adminId, otherAdminId, teacherId, parentId] } } });
  await prisma.$disconnect();
});

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('GET /api/schools/:id/invoices', () => {
  it('returns 401 when no auth token is provided', async () => {
    const res = await request(app).get(`/api/schools/${schoolId}/invoices`);
    expect(res.status).toBe(401);
  });

  it('returns 403 when authenticated as TEACHER', async () => {
    const res = await request(app)
      .get(`/api/schools/${schoolId}/invoices`)
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(res.status).toBe(403);
  });

  it('returns 403 when authenticated as PARENT', async () => {
    const res = await request(app)
      .get(`/api/schools/${schoolId}/invoices`)
      .set('Authorization', `Bearer ${parentToken}`);
    expect(res.status).toBe(403);
  });

  it('returns 404 when school does not exist', async () => {
    const res = await request(app)
      .get('/api/schools/nonexistent-school-id/invoices')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'School not found' });
  });

  it('returns 404 when SCHOOL_ADMIN does not own the school (existence leak check)', async () => {
    const res = await request(app)
      .get(`/api/schools/${otherSchoolId}/invoices`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'School not found' });
  });

  it('returns 200 with correct shape and both invoices when SCHOOL_ADMIN owns the school', async () => {
    const res = await request(app)
      .get(`/api/schools/${schoolId}/invoices`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      page: 1,
      pageSize: 20,
      total: 2,
    });
    expect(res.body.items).toHaveLength(2);

    const item = res.body.items[0];
    expect(item).toHaveProperty('id');
    expect(item).toHaveProperty('amount');
    expect(item).toHaveProperty('status');
    expect(item).toHaveProperty('studentId');
    expect(item).toHaveProperty('createdAt');
    expect(item).toHaveProperty('updatedAt');
    expect(item.student).toMatchObject({ id: expect.any(String), name: expect.any(String) });
    // amount must be a string (Decimal serialisation)
    expect(typeof item.amount).toBe('string');
  });

  it('returns 400 for an invalid status query param', async () => {
    const res = await request(app)
      .get(`/api/schools/${schoolId}/invoices?status=CANCELLED`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'invalid status' });
  });

  it('filters by status=PENDING and returns only matching invoices', async () => {
    const res = await request(app)
      .get(`/api/schools/${schoolId}/invoices?status=PENDING`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].status).toBe('PENDING');
  });

  it('respects pageSize=1 and returns total >= 2 with exactly 1 item', async () => {
    const res = await request(app)
      .get(`/api/schools/${schoolId}/invoices?pageSize=1`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.total).toBeGreaterThanOrEqual(2);
    expect(res.body.pageSize).toBe(1);
    expect(res.body.items).toHaveLength(1);
  });
});
