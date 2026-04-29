import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';
import { makeSuiteSuffix, createTestUser, deleteTestUsers, type TestUser } from './helpers';

const suffix = makeSuiteSuffix();

let superAdmin: TestUser;
let schoolAdmin: TestUser;       // owns `ownedSchoolId` after POST happy-path
let otherSchoolAdmin: TestUser;  // never owns a school
let teacher: TestUser;
let parent: TestUser;

let ownedSchoolId: string; // school with superAdminId === schoolAdmin.id

beforeAll(async () => {
  superAdmin = await createTestUser({ label: 'sch-su', suffix, role: 'SUPER_ADMIN' });
  schoolAdmin = await createTestUser({ label: 'sch-admin', suffix, role: 'SCHOOL_ADMIN' });
  otherSchoolAdmin = await createTestUser({ label: 'sch-other', suffix, role: 'SCHOOL_ADMIN' });
  teacher = await createTestUser({ label: 'sch-teacher', suffix, role: 'TEACHER' });
  parent = await createTestUser({ label: 'sch-parent', suffix, role: 'PARENT' });
});

afterAll(async () => {
  // Schools FK -> User on superAdminId; delete schools before users.
  await prisma.school.deleteMany({
    where: { superAdminId: { in: [superAdmin.id, schoolAdmin.id, otherSchoolAdmin.id] } },
  });
  await deleteTestUsers([superAdmin.id, schoolAdmin.id, otherSchoolAdmin.id, teacher.id, parent.id]);
  await prisma.$disconnect();
});

describe('POST /api/schools', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app).post('/api/schools').send({ name: 'No auth school' });
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when caller is not SUPER_ADMIN', async () => {
    const res = await request(app)
      .post('/api/schools')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ name: 'Blocked school' });
    expect(res.status).toBe(403);
  });

  it('returns 400 when name is missing', async () => {
    const res = await request(app)
      .post('/api/schools')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({});
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'School name is required' });
  });

  it('returns 201 with school payload (happy path)', async () => {
    // SUPER_ADMIN creates school on behalf of schoolAdmin.
    const res = await request(app)
      .post('/api/schools')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ name: `Test School ${suffix}`, superAdminId: schoolAdmin.id });
    expect(res.status).toBe(201);
    expect(res.body.school).toMatchObject({
      name: `Test School ${suffix}`,
      superAdminId: schoolAdmin.id,
    });
    expect(typeof res.body.school.id).toBe('string');
    ownedSchoolId = res.body.school.id;
  });

  it('returns 409 when same admin already manages a school', async () => {
    const res = await request(app)
      .post('/api/schools')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ name: 'Duplicate', superAdminId: schoolAdmin.id });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'This admin already manages a school' });
  });
});

describe('GET /api/schools', () => {
  it('SUPER_ADMIN sees all schools', async () => {
    const res = await request(app)
      .get('/api/schools')
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.schools)).toBe(true);
    const ids = (res.body.schools as { id: string }[]).map((s) => s.id);
    expect(ids).toContain(ownedSchoolId);
  });

  it('SCHOOL_ADMIN sees only their own school', async () => {
    const res = await request(app)
      .get('/api/schools')
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(200);
    expect(res.body.schools).toHaveLength(1);
    expect(res.body.schools[0].superAdminId).toBe(schoolAdmin.id);
  });

  it('TEACHER is blocked at route layer', async () => {
    const res = await request(app)
      .get('/api/schools')
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(403);
  });
});

describe('GET /api/schools/:id', () => {
  it('returns 404 for non-existent id', async () => {
    const res = await request(app)
      .get('/api/schools/nonexistent-id-000000')
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'School not found' });
  });

  it('SUPER_ADMIN can read any school', async () => {
    const res = await request(app)
      .get(`/api/schools/${ownedSchoolId}`)
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(res.status).toBe(200);
    expect(res.body.school.id).toBe(ownedSchoolId);
  });

  it('owning SCHOOL_ADMIN can read their own school', async () => {
    const res = await request(app)
      .get(`/api/schools/${ownedSchoolId}`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(200);
    expect(res.body.school.id).toBe(ownedSchoolId);
  });

  it('other SCHOOL_ADMIN gets 404 (not 403) — 404-over-403 lock', async () => {
    const res = await request(app)
      .get(`/api/schools/${ownedSchoolId}`)
      .set('Authorization', `Bearer ${otherSchoolAdmin.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'School not found' });
  });
});

describe('PATCH /api/schools/:id', () => {
  it('returns 404 for non-existent id', async () => {
    const res = await request(app)
      .patch('/api/schools/nonexistent-id-000000')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ name: 'New Name' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'School not found' });
  });

  it('SUPER_ADMIN can rename any school', async () => {
    const res = await request(app)
      .patch(`/api/schools/${ownedSchoolId}`)
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ name: `Renamed by SA ${suffix}` });
    expect(res.status).toBe(200);
    expect(res.body.school.name).toBe(`Renamed by SA ${suffix}`);
  });

  it('owning SCHOOL_ADMIN can rename their own school', async () => {
    const res = await request(app)
      .patch(`/api/schools/${ownedSchoolId}`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ name: `Renamed by owner ${suffix}` });
    expect(res.status).toBe(200);
    expect(res.body.school.name).toBe(`Renamed by owner ${suffix}`);
  });

  it('other SCHOOL_ADMIN gets 404 — 404-over-403 lock', async () => {
    const res = await request(app)
      .patch(`/api/schools/${ownedSchoolId}`)
      .set('Authorization', `Bearer ${otherSchoolAdmin.token}`)
      .send({ name: 'Steal the school' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'School not found' });
  });

  it('empty body is a no-op and returns the school unchanged', async () => {
    const before = await request(app)
      .get(`/api/schools/${ownedSchoolId}`)
      .set('Authorization', `Bearer ${superAdmin.token}`);
    const res = await request(app)
      .patch(`/api/schools/${ownedSchoolId}`)
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({});
    expect(res.status).toBe(200);
    expect(res.body.school.name).toBe(before.body.school.name);
  });
});

describe('DELETE /api/schools/:id', () => {
  it('non-SUPER_ADMIN is blocked at route layer', async () => {
    const res = await request(app)
      .delete(`/api/schools/${ownedSchoolId}`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(403);
  });

  it('SUPER_ADMIN deletes successfully — subsequent GET returns 404', async () => {
    // Use a throwaway school owned by superAdmin (who has no school yet).
    const throwaway = await prisma.school.create({
      data: { name: `Throwaway ${suffix}`, superAdminId: superAdmin.id },
    });
    const del = await request(app)
      .delete(`/api/schools/${throwaway.id}`)
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(del.status).toBe(204);
    const get = await request(app)
      .get(`/api/schools/${throwaway.id}`)
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(get.status).toBe(404);
  });

  it('returns 404 for non-existent id', async () => {
    const res = await request(app)
      .delete('/api/schools/nonexistent-id-000000')
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'School not found' });
  });
});
