import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';
import { makeSuiteSuffix, createTestUser, deleteTestUsers, type TestUser } from './helpers';

const suffix = makeSuiteSuffix();

let schoolAdmin: TestUser;
let otherSchoolAdmin: TestUser;
let teacher: TestUser;
let otherTeacher: TestUser;
let parent: TestUser;

let testSchoolId: string;
let testClassId: string;
let testStudentId: string;
let teacherGeneratedCode: string; // populated in test 9, consumed in test 15

beforeAll(async () => {
  schoolAdmin = await createTestUser({ label: 'plc-admin', suffix, role: 'SCHOOL_ADMIN' });
  otherSchoolAdmin = await createTestUser({ label: 'plc-other-admin', suffix, role: 'SCHOOL_ADMIN' });
  teacher = await createTestUser({ label: 'plc-teacher', suffix, role: 'TEACHER' });
  otherTeacher = await createTestUser({ label: 'plc-other-teacher', suffix, role: 'TEACHER' });
  parent = await createTestUser({ label: 'plc-parent', suffix, role: 'PARENT' });

  const school = await prisma.school.create({
    data: { name: `Test PLC School ${suffix}`, superAdminId: schoolAdmin.id },
  });
  testSchoolId = school.id;

  // Class with teacher assigned so TEACHER happy-path is exercisable.
  const cls = await prisma.class.create({
    data: { name: `Test PLC Class ${suffix}`, schoolId: testSchoolId, teacherId: teacher.id },
  });
  testClassId = cls.id;

  const student = await prisma.student.create({
    data: { name: `PLC Student ${suffix}`, classId: testClassId },
  });
  testStudentId = student.id;
});

afterAll(async () => {
  await prisma.parentLinkCode.deleteMany({ where: { studentId: testStudentId } });
  await prisma.student.deleteMany({ where: { classId: testClassId } });
  await prisma.class.deleteMany({ where: { schoolId: testSchoolId } });
  await prisma.school.deleteMany({ where: { id: testSchoolId } });
  await deleteTestUsers([schoolAdmin.id, otherSchoolAdmin.id, teacher.id, otherTeacher.id, parent.id]);
  await prisma.$disconnect();
});

describe('POST /api/parent-links/generate', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app)
      .post('/api/parent-links/generate')
      .send({ studentId: testStudentId });
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when caller is PARENT', async () => {
    const res = await request(app)
      .post('/api/parent-links/generate')
      .set('Authorization', `Bearer ${parent.token}`)
      .send({ studentId: testStudentId });
    expect(res.status).toBe(403);
  });

  it('returns 400 when studentId is missing', async () => {
    const res = await request(app)
      .post('/api/parent-links/generate')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({});
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'studentId is required and must be a string' });
  });

  it('returns 400 when studentId is not a string', async () => {
    const res = await request(app)
      .post('/api/parent-links/generate')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ studentId: 123 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'studentId is required and must be a string' });
  });

  it('returns 404 when studentId does not exist', async () => {
    const res = await request(app)
      .post('/api/parent-links/generate')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ studentId: 'nonexistent-student-id-000000' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Student not found' });
  });

  it("returns 404 when SCHOOL_ADMIN does not own the student's school (404-over-403 lock)", async () => {
    const res = await request(app)
      .post('/api/parent-links/generate')
      .set('Authorization', `Bearer ${otherSchoolAdmin.token}`)
      .send({ studentId: testStudentId });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Student not found' });
  });

  it("returns 404 when TEACHER does not teach the student's class (404-over-403 lock)", async () => {
    const res = await request(app)
      .post('/api/parent-links/generate')
      .set('Authorization', `Bearer ${otherTeacher.token}`)
      .send({ studentId: testStudentId });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Student not found' });
  });

  it('returns 201 with linkCode payload (SCHOOL_ADMIN happy path)', async () => {
    const res = await request(app)
      .post('/api/parent-links/generate')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ studentId: testStudentId });
    expect(res.status).toBe(201);
    expect(typeof res.body.linkCode.code).toBe('string');
    expect(res.body.linkCode.code).toHaveLength(8);
    expect(res.body.linkCode.code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/);
    expect(res.body.linkCode.studentId).toBe(testStudentId);
    expect(typeof res.body.linkCode.expiresAt).toBe('string');
    expect(new Date(res.body.linkCode.expiresAt).getTime()).toBeGreaterThan(Date.now());
  });

  it('returns 201 with linkCode payload (TEACHER happy path)', async () => {
    const res = await request(app)
      .post('/api/parent-links/generate')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ studentId: testStudentId });
    expect(res.status).toBe(201);
    expect(typeof res.body.linkCode.code).toBe('string');
    expect(res.body.linkCode.code).toHaveLength(8);
    expect(res.body.linkCode.code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/);
    expect(res.body.linkCode.studentId).toBe(testStudentId);
    expect(typeof res.body.linkCode.expiresAt).toBe('string');
    expect(new Date(res.body.linkCode.expiresAt).getTime()).toBeGreaterThan(Date.now());
    teacherGeneratedCode = res.body.linkCode.code;
  });
});

describe('POST /api/parent-links/redeem', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app)
      .post('/api/parent-links/redeem')
      .send({ code: 'ANYCODE1' });
    expect(res.status).toBe(401);
  });

  it('returns 403 when caller is SCHOOL_ADMIN', async () => {
    const res = await request(app)
      .post('/api/parent-links/redeem')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ code: 'ANYCODE1' });
    expect(res.status).toBe(403);
  });

  it('returns 400 when code is missing', async () => {
    const res = await request(app)
      .post('/api/parent-links/redeem')
      .set('Authorization', `Bearer ${parent.token}`)
      .send({});
    expect(res.status).toBe(400);
    // Intentionally { message } — redeem 400 carve-out; see Backend API Contract in sprint plan.
    expect(res.body).toEqual({ message: 'code is required and must be a string' });
  });

  it('returns 404 for an unknown code', async () => {
    const res = await request(app)
      .post('/api/parent-links/redeem')
      .set('Authorization', `Bearer ${parent.token}`)
      .send({ code: 'NEVERSEEN' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Invalid or expired code' });
  });

  it('returns 404 for an expired code', async () => {
    await prisma.parentLinkCode.create({
      data: {
        code: 'EXPRD123',
        studentId: testStudentId,
        createdById: teacher.id,
        expiresAt: new Date(Date.now() - 1000),
      },
    });
    const res = await request(app)
      .post('/api/parent-links/redeem')
      .set('Authorization', `Bearer ${parent.token}`)
      .send({ code: 'EXPRD123' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Invalid or expired code' });
  });

  it('redeems successfully (PARENT happy path)', async () => {
    const res = await request(app)
      .post('/api/parent-links/redeem')
      .set('Authorization', `Bearer ${parent.token}`)
      .send({ code: teacherGeneratedCode });
    expect(res.status).toBe(200);
    expect(res.body.studentId).toBe(testStudentId);
    expect(typeof res.body.linkedAt).toBe('string');
    const updated = await prisma.student.findUnique({
      where: { id: testStudentId },
      select: { parentId: true },
    });
    expect(updated?.parentId).toBe(parent.id);
  });

  it('returns 409 when student is already linked (generate path)', async () => {
    // Student is now linked (from test 15). A fresh generate attempt returns 409.
    const res = await request(app)
      .post('/api/parent-links/generate')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ studentId: testStudentId });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'Student is already linked to a parent' });
  });
});
