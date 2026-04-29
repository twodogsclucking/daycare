import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';
import { makeSuiteSuffix, createTestUser, deleteTestUsers, type TestUser } from './helpers';

const suffix = makeSuiteSuffix();

let schoolAdmin: TestUser;       // owns testSchoolId after beforeAll
let otherSchoolAdmin: TestUser;  // never owns a school
let teacher: TestUser;
let parent: TestUser;

let testSchoolId: string;
let ownedClassId: string;
let ownedStudentId: string; // populated by the POST happy-path test

beforeAll(async () => {
  schoolAdmin = await createTestUser({ label: 'stu-admin', suffix, role: 'SCHOOL_ADMIN' });
  otherSchoolAdmin = await createTestUser({ label: 'stu-other', suffix, role: 'SCHOOL_ADMIN' });
  teacher = await createTestUser({ label: 'stu-teacher', suffix, role: 'TEACHER' });
  parent = await createTestUser({ label: 'stu-parent', suffix, role: 'PARENT' });

  // Direct DB insert — POST /api/schools requires SUPER_ADMIN, which we don't seed here.
  const school = await prisma.school.create({
    data: { name: `Test Student School ${suffix}`, superAdminId: schoolAdmin.id },
  });
  testSchoolId = school.id;

  // Direct DB insert — deterministic class id at suite start; teacherId left null so
  // the suite's teacher is implicitly unassigned (test #18 depends on this).
  const cls = await prisma.class.create({
    data: { name: `Test Student Class ${suffix}`, schoolId: testSchoolId },
  });
  ownedClassId = cls.id;
});

afterAll(async () => {
  await prisma.student.deleteMany({ where: { classId: ownedClassId } });
  await prisma.class.deleteMany({ where: { schoolId: testSchoolId } });
  await prisma.school.deleteMany({ where: { id: testSchoolId } });
  await deleteTestUsers([schoolAdmin.id, otherSchoolAdmin.id, teacher.id, parent.id]);
  await prisma.$disconnect();
});

describe('POST /api/students', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app)
      .post('/api/students')
      .send({ name: 'No auth student', classId: ownedClassId });
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when caller is PARENT', async () => {
    const res = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${parent.token}`)
      .send({ name: 'X', classId: ownedClassId });
    expect(res.status).toBe(403);
  });

  it('returns 400 when name is missing', async () => {
    const res = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ classId: ownedClassId });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'name and classId are required' });
  });

  it('returns 400 when classId is missing', async () => {
    const res = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ name: 'X' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'name and classId are required' });
  });

  it('returns 404 when classId does not exist', async () => {
    const res = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ name: 'X', classId: 'nonexistent-class-id-000000' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Class not found' });
  });

  it("returns 403 when SCHOOL_ADMIN does not own the target class's school", async () => {
    const res = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${otherSchoolAdmin.token}`)
      .send({ name: 'X', classId: ownedClassId });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: 'Forbidden: you do not manage this class' });
  });

  it('returns 201 with student payload (happy path)', async () => {
    const res = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ name: `Bat-Erdene ${suffix}`, classId: ownedClassId });
    expect(res.status).toBe(201);
    expect(res.body.student).toMatchObject({
      name: `Bat-Erdene ${suffix}`,
      classId: ownedClassId,
    });
    expect(typeof res.body.student.id).toBe('string');
    ownedStudentId = res.body.student.id;
  });
});

describe('GET /api/students', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app).get('/api/students');
    expect(res.status).toBe(401);
  });

  it("SCHOOL_ADMIN sees only their own school's students", async () => {
    const res = await request(app)
      .get('/api/students')
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.students)).toBe(true);
    const ids = (res.body.students as { id: string }[]).map((s) => s.id);
    expect(ids).toContain(ownedStudentId);
    const allInOwnedClass = (res.body.students as { classId: string }[]).every(
      (s) => s.classId === ownedClassId,
    );
    expect(allInOwnedClass).toBe(true);
  });

  it('other SCHOOL_ADMIN sees an empty list (no leak)', async () => {
    const res = await request(app)
      .get('/api/students')
      .set('Authorization', `Bearer ${otherSchoolAdmin.token}`);
    expect(res.status).toBe(200);
    const ids = (res.body.students as { id: string }[]).map((s) => s.id);
    expect(ids).not.toContain(ownedStudentId);
  });
});

describe('GET /api/students/:id', () => {
  it('returns 404 for non-existent id', async () => {
    const res = await request(app)
      .get('/api/students/nonexistent-id-000000')
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Student not found' });
  });

  it('owning SCHOOL_ADMIN can read their own student', async () => {
    const res = await request(app)
      .get(`/api/students/${ownedStudentId}`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(200);
    expect(res.body.student.id).toBe(ownedStudentId);
  });

  it('other SCHOOL_ADMIN gets 404 (not 403) — 404-over-403 lock', async () => {
    const res = await request(app)
      .get(`/api/students/${ownedStudentId}`)
      .set('Authorization', `Bearer ${otherSchoolAdmin.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Student not found' });
  });

  it('PARENT not linked to this student gets 404', async () => {
    const res = await request(app)
      .get(`/api/students/${ownedStudentId}`)
      .set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Student not found' });
  });
});

describe('PATCH /api/students/:id', () => {
  it('returns 404 for non-existent id', async () => {
    const res = await request(app)
      .patch('/api/students/nonexistent-id-000000')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ name: 'Renamed' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Student not found' });
  });

  it('owning SCHOOL_ADMIN can rename their own student', async () => {
    const res = await request(app)
      .patch(`/api/students/${ownedStudentId}`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ name: `Renamed ${suffix}` });
    expect(res.status).toBe(200);
    expect(res.body.student.name).toBe(`Renamed ${suffix}`);
  });

  it('other SCHOOL_ADMIN gets 404 — 404-over-403 lock', async () => {
    const res = await request(app)
      .patch(`/api/students/${ownedStudentId}`)
      .set('Authorization', `Bearer ${otherSchoolAdmin.token}`)
      .send({ name: 'Steal' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Student not found' });
  });

  it('unassigned TEACHER gets 404 — 404-over-403 lock', async () => {
    // ownedClassId has teacherId === null (set in beforeAll), so this teacher is not assigned.
    const res = await request(app)
      .patch(`/api/students/${ownedStudentId}`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ name: 'Steal' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Student not found' });
  });
});

describe('DELETE /api/students/:id', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app).delete(`/api/students/${ownedStudentId}`);
    expect(res.status).toBe(401);
  });

  it('returns 404 for non-existent id', async () => {
    const res = await request(app)
      .delete('/api/students/nonexistent-id-000000')
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Student not found' });
  });

  it('SCHOOL_ADMIN deletes their own student — subsequent GET returns 404', async () => {
    // Throwaway student so ownedStudentId is preserved for any prior assertions.
    const throwaway = await prisma.student.create({
      data: { name: `Throwaway ${suffix}`, classId: ownedClassId },
    });
    const del = await request(app)
      .delete(`/api/students/${throwaway.id}`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(del.status).toBe(204);
    const get = await request(app)
      .get(`/api/students/${throwaway.id}`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(get.status).toBe(404);
    expect(get.body).toEqual({ error: 'Student not found' });
  });
});
