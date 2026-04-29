import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';

// ─── Fixtures ────────────────────────────────────────────────────────────────

const suffix = crypto.randomBytes(6).toString('hex');
const FAKE_HASH = '$2a$04$testhashfortestingpurposesonly.XXXXXXXXXXXXXXXXXXXXXX';

let ownerId: string;
let otherId: string;
let ownerToken: string;
let otherToken: string;

beforeAll(async () => {
  const secret = process.env['JWT_SECRET']!;

  const owner = await prisma.user.create({
    data: { email: `up-owner-${suffix}@test.invalid`, passwordHash: FAKE_HASH, role: 'PARENT' },
  });
  ownerId = owner.id;

  const other = await prisma.user.create({
    data: { email: `up-other-${suffix}@test.invalid`, passwordHash: FAKE_HASH, role: 'TEACHER' },
  });
  otherId = other.id;

  ownerToken = jwt.sign({ userId: ownerId, role: 'PARENT' }, secret);
  otherToken = jwt.sign({ userId: otherId, role: 'TEACHER' }, secret);
});

afterAll(async () => {
  await prisma.upload.deleteMany({ where: { ownerId: { in: [ownerId, otherId] } } });
  await prisma.user.deleteMany({ where: { id: { in: [ownerId, otherId] } } });
  await prisma.$disconnect();
});

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('POST /api/uploads/presign', () => {
  it('returns 401 when no auth header is provided', async () => {
    const res = await request(app).post('/api/uploads/presign').send({ mimeType: 'image/png', sizeBytes: 1024 });
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 400 when mimeType is missing', async () => {
    const res = await request(app)
      .post('/api/uploads/presign')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ sizeBytes: 1024 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'mimeType is required' });
  });

  it('returns 400 when mimeType is not in the allowlist', async () => {
    const res = await request(app)
      .post('/api/uploads/presign')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ mimeType: 'image/gif', sizeBytes: 1024 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'mimeType must be one of: image/jpeg, image/png, image/webp, application/pdf' });
  });

  it('returns 400 when sizeBytes is 0', async () => {
    const res = await request(app)
      .post('/api/uploads/presign')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ mimeType: 'image/png', sizeBytes: 0 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'sizeBytes must be a positive integer' });
  });

  it('returns 400 when sizeBytes exceeds 10 MB', async () => {
    const res = await request(app)
      .post('/api/uploads/presign')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ mimeType: 'image/png', sizeBytes: 10 * 1024 * 1024 + 1 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'sizeBytes exceeds 10 MB maximum' });
  });

  it('returns 201 with correct shape and persists Upload row with PENDING status', async () => {
    const res = await request(app)
      .post('/api/uploads/presign')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ mimeType: 'image/png', sizeBytes: 1024 });

    expect(res.status).toBe(201);

    const { upload } = res.body as { upload: Record<string, unknown> };
    expect(typeof upload['id']).toBe('string');
    expect(upload['status']).toBe('PENDING');
    expect(upload['mimeType']).toBe('image/png');
    expect(upload['sizeBytes']).toBe(1024);
    expect(upload['expiresInSeconds']).toBe(900);

    // storageKey matches expected stub pattern
    const keyPattern = new RegExp(`^uploads/${ownerId}/[0-9a-f]{24}$`);
    expect(typeof upload['storageKey']).toBe('string');
    expect(keyPattern.test(upload['storageKey'] as string)).toBe(true);

    // uploadUrl and publicUrl have correct stub prefixes
    expect((upload['uploadUrl'] as string).startsWith('https://stub-storage.local/PUT/')).toBe(true);
    expect((upload['publicUrl'] as string).startsWith('https://stub-storage.local/GET/')).toBe(true);

    // Row persisted in DB
    const row = await prisma.upload.findUnique({ where: { id: upload['id'] as string } });
    expect(row).not.toBeNull();
    expect(row!.status).toBe('PENDING');
    expect(row!.ownerId).toBe(ownerId);
  });
});

describe('POST /api/uploads/:id/complete', () => {
  it('returns 404 when upload id does not exist', async () => {
    const res = await request(app)
      .post('/api/uploads/nonexistent-upload-id/complete')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Upload not found' });
  });

  it('returns 404 when another user attempts to complete the upload (existence leak check)', async () => {
    // First, create an upload as owner
    const presignRes = await request(app)
      .post('/api/uploads/presign')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ mimeType: 'image/jpeg', sizeBytes: 512 });
    const uploadId = presignRes.body.upload.id as string;

    // other user tries to complete it
    const res = await request(app)
      .post(`/api/uploads/${uploadId}/complete`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Upload not found' });
  });

  it('returns 200 on successful complete; DB row updated to COMPLETED with completedAt set', async () => {
    // Create a fresh upload
    const presignRes = await request(app)
      .post('/api/uploads/presign')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ mimeType: 'image/webp', sizeBytes: 2048 });
    const uploadId = presignRes.body.upload.id as string;

    const res = await request(app)
      .post(`/api/uploads/${uploadId}/complete`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.upload.status).toBe('COMPLETED');
    expect(typeof res.body.upload.completedAt).toBe('string');
    expect(res.body.upload.completedAt).not.toBeNull();

    // Verify DB row
    const row = await prisma.upload.findUnique({ where: { id: uploadId } });
    expect(row!.status).toBe('COMPLETED');
    expect(row!.completedAt).not.toBeNull();
  });

  it('returns 400 when complete is called a second time on the same upload', async () => {
    // Reuse the completed upload from the previous test — but we need a fresh one
    // since test order is deterministic in vitest run mode
    const presignRes = await request(app)
      .post('/api/uploads/presign')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ mimeType: 'application/pdf', sizeBytes: 4096 });
    const uploadId = presignRes.body.upload.id as string;

    // First complete — succeeds
    await request(app)
      .post(`/api/uploads/${uploadId}/complete`)
      .set('Authorization', `Bearer ${ownerToken}`);

    // Second complete — should 400
    const res = await request(app)
      .post(`/api/uploads/${uploadId}/complete`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Upload already completed' });
  });
});

describe('GET /api/uploads/:id and GET /api/uploads', () => {
  it('GET /:id returns 200 for owner with correct fields; returns 404 for other user; GET / returns items for owner only', async () => {
    // Create and complete an upload as owner
    const presignRes = await request(app)
      .post('/api/uploads/presign')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ mimeType: 'image/png', sizeBytes: 8192 });
    const uploadId = presignRes.body.upload.id as string;

    await request(app)
      .post(`/api/uploads/${uploadId}/complete`)
      .set('Authorization', `Bearer ${ownerToken}`);

    // GET /:id as owner
    const getRes = await request(app)
      .get(`/api/uploads/${uploadId}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(getRes.status).toBe(200);
    const { upload } = getRes.body as { upload: Record<string, unknown> };
    expect(upload['id']).toBe(uploadId);
    expect(upload['status']).toBe('COMPLETED');
    expect(typeof upload['completedAt']).toBe('string');
    expect(upload['mimeType']).toBe('image/png');
    expect(upload['sizeBytes']).toBe(8192);
    expect(typeof upload['storageKey']).toBe('string');
    expect(typeof upload['createdAt']).toBe('string');
    expect(upload).not.toHaveProperty('ownerId'); // not exposed

    // GET /:id as other user — should 404
    const otherGetRes = await request(app)
      .get(`/api/uploads/${uploadId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(otherGetRes.status).toBe(404);
    expect(otherGetRes.body).toEqual({ error: 'Upload not found' });

    // GET / as owner — should include this upload
    const listRes = await request(app)
      .get('/api/uploads')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveProperty('items');
    expect((listRes.body.items as unknown[]).length).toBeGreaterThanOrEqual(1);

    // GET / as other user — should be empty (other has no uploads in this test run)
    const otherListRes = await request(app)
      .get('/api/uploads')
      .set('Authorization', `Bearer ${otherToken}`);
    expect(otherListRes.status).toBe(200);
    expect(otherListRes.body.items).toHaveLength(0);
  });
});
