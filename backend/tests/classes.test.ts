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

beforeAll(async () => {
  schoolAdmin = await createTestUser({ label: 'cls-admin', suffix, role: 'SCHOOL_ADMIN' });
  otherSchoolAdmin = await createTestUser({ label: 'cls-other', suffix, role: 'SCHOOL_ADMIN' });
  teacher = await createTestUser({ label: 'cls-teacher', suffix, role: 'TEACHER' });
  parent = await createTestUser({ label: 'cls-parent', suffix, role: 'PARENT' });

  // Direct DB insert — POST /api/schools requires SUPER_ADMIN, which we don't seed here.
  const school = await prisma.school.create({
    data: { name: `Test Class School ${suffix}`, superAdminId: schoolAdmin.id },
  });
  testSchoolId = school.id;
});

afterAll(async () => {
  await prisma.class.deleteMany({ where: { schoolId: testSchoolId } });
  await prisma.school.deleteMany({ where: { id: testSchoolId } });
  await deleteTestUsers([schoolAdmin.id, otherSchoolAdmin.id, teacher.id, parent.id]);
  await prisma.$disconnect();
});

describe('POST /api/classes', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app)
      .post('/api/classes')
      .send({ name: 'No auth class', schoolId: 'fake-school-id' });
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when caller is TEACHER', async () => {
    const res = await request(app)
      .post('/api/classes')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ name: 'X', schoolId: testSchoolId });
    expect(res.status).toBe(403);
  });

  it('returns 400 when name is missing', async () => {
    const res = await request(app)
      .post('/api/classes')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ schoolId: testSchoolId });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Class name is required' });
  });

  it('returns 400 when schoolId is missing', async () => {
    const res = await request(app)
      .post('/api/classes')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ name: 'Group A' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'School ID is required' });
  });

  it('returns 403 when SCHOOL_ADMIN does not own the school', async () => {
    const res = await request(app)
      .post('/api/classes')
      .set('Authorization', `Bearer ${otherSchoolAdmin.token}`)
      .send({ name: 'X', schoolId: testSchoolId });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: 'Forbidden: you do not manage this school' });
  });

  it('returns 201 with class payload (happy path)', async () => {
    const res = await request(app)
      .post('/api/classes')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ name: `Class A ${suffix}`, schoolId: testSchoolId });
    expect(res.status).toBe(201);
    expect(res.body.class).toMatchObject({
      name: `Class A ${suffix}`,
      schoolId: testSchoolId,
    });
    expect(typeof res.body.class.id).toBe('string');
    ownedClassId = res.body.class.id;
  });
});

describe('GET /api/classes', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app).get('/api/classes');
    expect(res.status).toBe(401);
  });

  it('SCHOOL_ADMIN sees only their own school\'s classes', async () => {
    const res = await request(app)
      .get('/api/classes')
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.classes)).toBe(true);
    const ids = (res.body.classes as { id: string }[]).map((c) => c.id);
    expect(ids).toContain(ownedClassId);
    const allOwned = (res.body.classes as { school: { id: string } }[]).every(
      (c) => c.school.id === testSchoolId,
    );
    expect(allOwned).toBe(true);
  });

  it('other SCHOOL_ADMIN sees an empty list (no leak)', async () => {
    const res = await request(app)
      .get('/api/classes')
      .set('Authorization', `Bearer ${otherSchoolAdmin.token}`);
    expect(res.status).toBe(200);
    const ids = (res.body.classes as { id: string }[]).map((c) => c.id);
    expect(ids).not.toContain(ownedClassId);
  });
});

describe('GET /api/classes/:id', () => {
  it('returns 404 for non-existent id', async () => {
    const res = await request(app)
      .get('/api/classes/nonexistent-id-000000')
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Class not found' });
  });

  it('owning SCHOOL_ADMIN can read their own class', async () => {
    const res = await request(app)
      .get(`/api/classes/${ownedClassId}`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(200);
    expect(res.body.class.id).toBe(ownedClassId);
  });

  it('other SCHOOL_ADMIN gets 404 (not 403) — 404-over-403 lock', async () => {
    const res = await request(app)
      .get(`/api/classes/${ownedClassId}`)
      .set('Authorization', `Bearer ${otherSchoolAdmin.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Class not found' });
  });

  it('PARENT not linked to any student in the class gets 404', async () => {
    const res = await request(app)
      .get(`/api/classes/${ownedClassId}`)
      .set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Class not found' });
  });
});

describe('PATCH /api/classes/:id', () => {
  it('returns 404 for non-existent id', async () => {
    const res = await request(app)
      .patch('/api/classes/nonexistent-id-000000')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ name: 'Renamed' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Class not found' });
  });

  it('owning SCHOOL_ADMIN can rename their own class', async () => {
    const res = await request(app)
      .patch(`/api/classes/${ownedClassId}`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ name: `Renamed ${suffix}` });
    expect(res.status).toBe(200);
    expect(res.body.class.name).toBe(`Renamed ${suffix}`);
  });

  it('other SCHOOL_ADMIN gets 404 — 404-over-403 lock', async () => {
    const res = await request(app)
      .patch(`/api/classes/${ownedClassId}`)
      .set('Authorization', `Bearer ${otherSchoolAdmin.token}`)
      .send({ name: 'Steal' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Class not found' });
  });

  it('unassigned TEACHER gets 404 — 404-over-403 lock', async () => {
    // The class has no teacher assigned (teacherId is null), so the TEACHER is not assigned.
    const res = await request(app)
      .patch(`/api/classes/${ownedClassId}`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ cctvUrl: 'rtsp://x' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Class not found' });
  });
});

describe('DELETE /api/classes/:id', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app).delete(`/api/classes/${ownedClassId}`);
    expect(res.status).toBe(401);
  });

  it('returns 404 for non-existent id', async () => {
    const res = await request(app)
      .delete('/api/classes/nonexistent-id-000000')
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Class not found' });
  });

  it('SCHOOL_ADMIN deletes their own class — subsequent GET returns 404', async () => {
    // Throwaway class so ownedClassId is preserved for any prior assertions.
    const throwaway = await prisma.class.create({
      data: { name: `Throwaway ${suffix}`, schoolId: testSchoolId },
    });
    const del = await request(app)
      .delete(`/api/classes/${throwaway.id}`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(del.status).toBe(204);
    const get = await request(app)
      .get(`/api/classes/${throwaway.id}`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(get.status).toBe(404);
    expect(get.body).toEqual({ error: 'Class not found' });
  });
});
