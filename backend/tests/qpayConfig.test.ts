import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';
import { makeSuiteSuffix, createTestUser, deleteTestUsers, type TestUser } from './helpers';

const suffix = makeSuiteSuffix();

let admin: TestUser;
let otherAdmin: TestUser;
let teacher: TestUser;

let school1Id: string;
let school2Id: string;

beforeAll(async () => {
  admin = await createTestUser({ label: 'qpcfg-admin', suffix, role: 'SCHOOL_ADMIN' });
  otherAdmin = await createTestUser({ label: 'qpcfg-otheradmin', suffix, role: 'SCHOOL_ADMIN' });
  teacher = await createTestUser({ label: 'qpcfg-teacher', suffix, role: 'TEACHER' });

  const school1 = await prisma.school.create({
    data: { name: `QpCfg School1 ${suffix}`, superAdminId: admin.id },
  });
  school1Id = school1.id;

  const school2 = await prisma.school.create({
    data: { name: `QpCfg School2 ${suffix}`, superAdminId: otherAdmin.id },
  });
  school2Id = school2.id;
});

afterAll(async () => {
  await prisma.school.deleteMany({
    where: { id: { in: [school1Id, school2Id].filter(Boolean) as string[] } },
  });
  await deleteTestUsers(
    [admin?.id, otherAdmin?.id, teacher?.id].filter(Boolean) as string[],
  );
  await prisma.$disconnect();
});

// ─── GET ─────────────────────────────────────────────────────────────────────

describe('GET /api/schools/:id/qpay-config — auth / access / unconfigured', () => {
  it('returns 401 without token', async () => {
    const res = await request(app).get(`/api/schools/${school1Id}/qpay-config`);
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 for non-SCHOOL_ADMIN (TEACHER)', async () => {
    const res = await request(app)
      .get(`/api/schools/${school1Id}/qpay-config`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ message: 'Forbidden: insufficient permissions' });
  });

  it('returns 404 for non-existent school id', async () => {
    const res = await request(app)
      .get('/api/schools/00000000-0000-0000-0000-000000000002/qpay-config')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'School not found' });
  });

  it('returns 404 when admin does not own the school (cross-tenant)', async () => {
    const res = await request(app)
      .get(`/api/schools/${school2Id}/qpay-config`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'School not found' });
  });

  it('returns configured:false when school has no QPay config', async () => {
    const res = await request(app)
      .get(`/api/schools/${school1Id}/qpay-config`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      configured: false,
      username: null,
      invoiceCode: null,
      passwordMasked: null,
      callbackSecretConfigured: false,
    });
    expect(res.body).not.toHaveProperty('callbackSecret');
  });
});

// ─── PUT ─────────────────────────────────────────────────────────────────────

describe('PUT /api/schools/:id/qpay-config', () => {
  it('returns 400 when required fields are missing', async () => {
    const res = await request(app)
      .put(`/api/schools/${school1Id}/qpay-config`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ username: 'u' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'username, password, and invoiceCode are required' });
  });

  it('returns 400 when username is too long (> 100 chars)', async () => {
    const res = await request(app)
      .put(`/api/schools/${school1Id}/qpay-config`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ username: 'u'.repeat(101), password: 'p', invoiceCode: 'INV' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'username and invoiceCode must be 1-100 characters' });
  });

  it('returns 400 when password is too long (> 500 chars)', async () => {
    const res = await request(app)
      .put(`/api/schools/${school1Id}/qpay-config`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ username: 'u', password: 'p'.repeat(501), invoiceCode: 'INV' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'password must be 1-500 characters' });
  });

  it('returns 404 when admin does not own the school (cross-tenant)', async () => {
    const res = await request(app)
      .put(`/api/schools/${school2Id}/qpay-config`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ username: 'u', password: 'p', invoiceCode: 'INV' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'School not found' });
  });

  it('first PUT: returns callbackSecret (64-char hex), masked config, callbackSecretConfigured:true', async () => {
    const res = await request(app)
      .put(`/api/schools/${school1Id}/qpay-config`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ username: 'myuser', password: 'mypass', invoiceCode: 'INV-SCHOOL1' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      configured: true,
      username: 'myuser',
      invoiceCode: 'INV-SCHOOL1',
      passwordMasked: '***',
      callbackSecretConfigured: true,
    });
    expect(typeof res.body.callbackSecret).toBe('string');
    expect(res.body.callbackSecret).toHaveLength(64);
  });

  it('GET after first PUT: returns configured:true, callbackSecretConfigured:true, no callbackSecret field', async () => {
    const res = await request(app)
      .get(`/api/schools/${school1Id}/qpay-config`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      configured: true,
      username: 'myuser',
      invoiceCode: 'INV-SCHOOL1',
      passwordMasked: '***',
      callbackSecretConfigured: true,
    });
    expect(res.body).not.toHaveProperty('callbackSecret');
  });

  it('second PUT: updates config, callbackSecret is null (not regenerated)', async () => {
    const res = await request(app)
      .put(`/api/schools/${school1Id}/qpay-config`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ username: 'newuser', password: 'newpass', invoiceCode: 'INV-V2' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      configured: true,
      username: 'newuser',
      invoiceCode: 'INV-V2',
      passwordMasked: '***',
      callbackSecretConfigured: true,
    });
    expect(res.body.callbackSecret).toBeNull();
  });
});

// ─── CLEAR ───────────────────────────────────────────────────────────────────

describe('POST /api/schools/:id/qpay-config/clear', () => {
  it('returns 404 when admin does not own the school (cross-tenant)', async () => {
    const res = await request(app)
      .post(`/api/schools/${school2Id}/qpay-config/clear`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({});
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'School not found' });
  });

  it('clears config: returns { configured: false, callbackSecretConfigured: false }', async () => {
    const res = await request(app)
      .post(`/api/schools/${school1Id}/qpay-config/clear`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({});
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ configured: false, callbackSecretConfigured: false });
  });

  it('GET after clear: returns configured:false, callbackSecretConfigured:false', async () => {
    const res = await request(app)
      .get(`/api/schools/${school1Id}/qpay-config`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      configured: false,
      username: null,
      invoiceCode: null,
      passwordMasked: null,
      callbackSecretConfigured: false,
    });
  });

  it('PUT after clear: returns callbackSecret again (secret regenerated)', async () => {
    const res = await request(app)
      .put(`/api/schools/${school1Id}/qpay-config`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ username: 'u2', password: 'p2', invoiceCode: 'INV-2' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ configured: true, callbackSecretConfigured: true });
    expect(typeof res.body.callbackSecret).toBe('string');
    expect(res.body.callbackSecret).toHaveLength(64);
  });
});
