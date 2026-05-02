import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';
import { makeSuiteSuffix, createTestUser, deleteTestUsers, type TestUser } from './helpers';

const suffix = makeSuiteSuffix();

// Users pre-created with a real bcrypt hash so login/change-password can verify
const KNOWN_PASSWORD = 'hunter2-xyz';
const ALT_PASSWORD = 'newpass-abc99';

let loginUser: TestUser;
let changePasswordUser: TestUser;
const createdUserIds: string[] = [];

beforeAll(async () => {
  const hash = await bcrypt.hash(KNOWN_PASSWORD, 4);

  // createTestUser uses FAKE_HASH (non-functional) — for auth tests we need real hashes.
  // Create users directly so we can inject a real passwordHash.
  const lu = await prisma.user.create({
    data: { email: `auth-login-${suffix}@test.invalid`, passwordHash: hash, role: 'PARENT' },
  });
  loginUser = {
    id: lu.id,
    email: lu.email,
    token: (await request(app).post('/api/auth/login').send({ email: lu.email, password: KNOWN_PASSWORD })).body.token,
  };
  createdUserIds.push(lu.id);

  const cpu = await prisma.user.create({
    data: { email: `auth-chpw-${suffix}@test.invalid`, passwordHash: hash, role: 'PARENT' },
  });
  changePasswordUser = {
    id: cpu.id,
    email: cpu.email,
    token: (await request(app).post('/api/auth/login').send({ email: cpu.email, password: KNOWN_PASSWORD })).body.token,
  };
  createdUserIds.push(cpu.id);
});

afterAll(async () => {
  await deleteTestUsers(createdUserIds);
  await prisma.$disconnect();
});

// ─── POST /api/auth/register ──────────────────────────────────────────────────

describe('POST /api/auth/register', () => {
  const registeredIds: string[] = [];

  afterAll(async () => {
    await deleteTestUsers(registeredIds);
  });

  it('returns 400 when email is missing', async () => {
    const res = await request(app).post('/api/auth/register').send({ password: 'password123' });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 400 when password is missing', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: `auth-reg-missing-${suffix}@test.invalid` });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 409 when email already exists', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: loginUser.email, password: 'password123' });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ message: 'Email already registered' });
  });

  it('returns 201 with token and sanitized user (no passwordHash) on happy path', async () => {
    const email = `auth-reg-new-${suffix}@test.invalid`;
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email, password: 'password123' });
    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toMatchObject({ email });
    expect(res.body.user).not.toHaveProperty('passwordHash');
    registeredIds.push(res.body.user.id);
  });

  // First-user-becomes-SUPER_ADMIN path is untestable in this suite — the test DB is non-empty.
});

// ─── POST /api/auth/login ─────────────────────────────────────────────────────

describe('POST /api/auth/login', () => {
  it('returns 400 when email is missing', async () => {
    const res = await request(app).post('/api/auth/login').send({ password: 'password123' });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 400 when password is missing', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: `auth-nopass-${suffix}@test.invalid` });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 401 with Invalid credentials when user does not exist', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: `auth-ghost-${suffix}@test.invalid`, password: 'anything' });
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ message: 'Invalid credentials' });
  });

  it('returns 401 with Invalid credentials when password is wrong', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: loginUser.email, password: 'wrong-password' });
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ message: 'Invalid credentials' });
  });

  it('returns 200 with token and sanitized user on happy path', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: loginUser.email, password: KNOWN_PASSWORD });
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toMatchObject({ email: loginUser.email });
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });
});

// ─── GET /api/auth/me ─────────────────────────────────────────────────────────

describe('GET /api/auth/me', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 200 with current user and no passwordHash field', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginUser.token}`);
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: loginUser.email });
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });
});

// ─── POST /api/auth/change-password ──────────────────────────────────────────

describe('POST /api/auth/change-password', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app)
      .post('/api/auth/change-password')
      .send({ currentPassword: KNOWN_PASSWORD, newPassword: 'newpass123' });
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 400 when currentPassword is missing', async () => {
    const res = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${changePasswordUser.token}`)
      .send({ newPassword: 'newpass123' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: 'Current password and new password are required' });
  });

  it('returns 400 when newPassword is missing', async () => {
    const res = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${changePasswordUser.token}`)
      .send({ currentPassword: KNOWN_PASSWORD });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: 'Current password and new password are required' });
  });

  it('returns 400 when newPassword is shorter than 8 characters', async () => {
    const res = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${changePasswordUser.token}`)
      .send({ currentPassword: KNOWN_PASSWORD, newPassword: 'short' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: 'New password must be at least 8 characters' });
  });

  it('returns 400 when newPassword is longer than 100 characters', async () => {
    const res = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${changePasswordUser.token}`)
      .send({ currentPassword: KNOWN_PASSWORD, newPassword: 'a'.repeat(101) });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: 'New password must be 100 characters or fewer' });
  });

  it('returns 400 when newPassword equals currentPassword', async () => {
    const res = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${changePasswordUser.token}`)
      .send({ currentPassword: KNOWN_PASSWORD, newPassword: KNOWN_PASSWORD });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: 'New password must differ from current password' });
  });

  it('returns 401 when currentPassword is wrong', async () => {
    const res = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${changePasswordUser.token}`)
      .send({ currentPassword: 'wrong-password', newPassword: ALT_PASSWORD });
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ message: 'Current password is incorrect' });
  });

  it('happy path: updates hash, new password works, old password does not', async () => {
    const res = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${changePasswordUser.token}`)
      .send({ currentPassword: KNOWN_PASSWORD, newPassword: ALT_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: 'Password updated' });

    // New password must work
    const loginNew = await request(app)
      .post('/api/auth/login')
      .send({ email: changePasswordUser.email, password: ALT_PASSWORD });
    expect(loginNew.status).toBe(200);

    // Old password must not work
    const loginOld = await request(app)
      .post('/api/auth/login')
      .send({ email: changePasswordUser.email, password: KNOWN_PASSWORD });
    expect(loginOld.status).toBe(401);
  });
});
