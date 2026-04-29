import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';
import { makeSuiteSuffix, createTestUser, deleteTestUsers, type TestUser } from './helpers';

const suffix = makeSuiteSuffix();

let schoolAdmin: TestUser;
let teacher: TestUser;
let otherTeacher: TestUser;
let parent: TestUser;
let otherParent: TestUser;

let testSchoolId: string;
let testClassId: string;
let testStudentId: string;
let secondClassId: string;
let secondStudentId: string;

beforeAll(async () => {
  schoolAdmin = await createTestUser({ label: 'slog-admin', suffix, role: 'SCHOOL_ADMIN' });
  teacher = await createTestUser({ label: 'slog-teacher', suffix, role: 'TEACHER' });
  otherTeacher = await createTestUser({ label: 'slog-other-teacher', suffix, role: 'TEACHER' });
  parent = await createTestUser({ label: 'slog-parent', suffix, role: 'PARENT' });
  otherParent = await createTestUser({ label: 'slog-other-parent', suffix, role: 'PARENT' });

  const school = await prisma.school.create({
    data: { name: `Test SLog School ${suffix}`, superAdminId: schoolAdmin.id },
  });
  testSchoolId = school.id;

  const cls = await prisma.class.create({
    data: { name: `Test SLog Class ${suffix}`, schoolId: testSchoolId, teacherId: teacher.id },
  });
  testClassId = cls.id;

  const student = await prisma.student.create({
    data: { name: `SLog Student ${suffix}`, classId: testClassId, parentId: parent.id },
  });
  testStudentId = student.id;

  const secondClass = await prisma.class.create({
    data: { name: `Test SLog Class2 ${suffix}`, schoolId: testSchoolId, teacherId: otherTeacher.id },
  });
  secondClassId = secondClass.id;

  const secondStudent = await prisma.student.create({
    data: { name: `SLog Student2 ${suffix}`, classId: secondClassId, parentId: otherParent.id },
  });
  secondStudentId = secondStudent.id;
});

afterAll(async () => {
  await prisma.log.deleteMany({ where: { studentId: { in: [testStudentId, secondStudentId] } } });
  await prisma.student.deleteMany({ where: { id: { in: [testStudentId, secondStudentId] } } });
  await prisma.class.deleteMany({ where: { id: { in: [testClassId, secondClassId] } } });
  await prisma.school.deleteMany({ where: { id: testSchoolId } });
  await deleteTestUsers([schoolAdmin.id, teacher.id, otherTeacher.id, parent.id, otherParent.id]);
  await prisma.$disconnect();
});

describe('POST /api/student-logs', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app)
      .post('/api/student-logs')
      .send({ studentId: testStudentId, type: 'NOTE', content: 'Hello' });
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when caller is SCHOOL_ADMIN', async () => {
    const res = await request(app)
      .post('/api/student-logs')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ studentId: testStudentId, type: 'NOTE', content: 'Hello' });
    expect(res.status).toBe(403);
  });

  it('returns 403 when caller is PARENT', async () => {
    const res = await request(app)
      .post('/api/student-logs')
      .set('Authorization', `Bearer ${parent.token}`)
      .send({ studentId: testStudentId, type: 'NOTE', content: 'Hello' });
    expect(res.status).toBe(403);
  });

  it('returns 400 when studentId is missing', async () => {
    const res = await request(app)
      .post('/api/student-logs')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ type: 'NOTE', content: 'Hello' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'studentId is required' });
  });

  it('returns 400 when studentId is not a string', async () => {
    const res = await request(app)
      .post('/api/student-logs')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ studentId: 123, type: 'NOTE', content: 'Hello' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'studentId is required' });
  });

  it('returns 400 when type is missing', async () => {
    const res = await request(app)
      .post('/api/student-logs')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ studentId: testStudentId, content: 'Hello' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'type must be DROPOFF, PICKUP, or NOTE' });
  });

  it('returns 400 when type is invalid', async () => {
    const res = await request(app)
      .post('/api/student-logs')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ studentId: testStudentId, type: 'INVALID', content: 'Hello' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'type must be DROPOFF, PICKUP, or NOTE' });
  });

  it('returns 400 when content is missing', async () => {
    const res = await request(app)
      .post('/api/student-logs')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ studentId: testStudentId, type: 'NOTE' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'content must be 1-2000 characters' });
  });

  it('returns 400 when content is empty after trim', async () => {
    const res = await request(app)
      .post('/api/student-logs')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ studentId: testStudentId, type: 'NOTE', content: '   ' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'content must be 1-2000 characters' });
  });

  it('returns 400 when content exceeds 2000 characters', async () => {
    const res = await request(app)
      .post('/api/student-logs')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ studentId: testStudentId, type: 'NOTE', content: 'a'.repeat(2001) });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'content must be 1-2000 characters' });
  });

  it('returns 400 when photoUrl is a non-string', async () => {
    const res = await request(app)
      .post('/api/student-logs')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ studentId: testStudentId, type: 'NOTE', content: 'Hello', photoUrl: 42 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'photoUrl must be a string' });
  });

  it('returns 404 when studentId does not exist', async () => {
    const res = await request(app)
      .post('/api/student-logs')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ studentId: 'nonexistent-student-000000', type: 'NOTE', content: 'Hello' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Student not found' });
  });

  it('returns 404 when caller does not teach the student (404-over-403 lock)', async () => {
    const res = await request(app)
      .post('/api/student-logs')
      .set('Authorization', `Bearer ${otherTeacher.token}`)
      .send({ studentId: testStudentId, type: 'NOTE', content: 'Hello' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Student not found' });
  });

  it('returns 201, trims content, and returns correct shape (TEACHER happy path)', async () => {
    const res = await request(app)
      .post('/api/student-logs')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ studentId: testStudentId, type: 'DROPOFF', content: '  Arrived 8:42am  ' });
    expect(res.status).toBe(201);
    expect(res.body.log.type).toBe('DROPOFF');
    expect(res.body.log.content).toBe('Arrived 8:42am');
    expect(res.body.log.photoUrl).toBeNull();
    expect(res.body.log.studentId).toBe(testStudentId);
    expect(res.body.log.authorId).toBe(teacher.id);
    expect(typeof res.body.log.id).toBe('string');
    expect(typeof res.body.log.createdAt).toBe('string');
    await prisma.log.delete({ where: { id: res.body.log.id } });
  });

  it('returns 201 with photoUrl when provided', async () => {
    const res = await request(app)
      .post('/api/student-logs')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ studentId: testStudentId, type: 'NOTE', content: 'Photo note', photoUrl: 'https://example.com/photo.jpg' });
    expect(res.status).toBe(201);
    expect(res.body.log.photoUrl).toBe('https://example.com/photo.jpg');
    await prisma.log.delete({ where: { id: res.body.log.id } });
  });

  it.each(['PICKUP', 'NOTE'] as const)('returns 201 with type %s', async (logType) => {
    const res = await request(app)
      .post('/api/student-logs')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ studentId: testStudentId, type: logType, content: `Test ${logType}` });
    expect(res.status).toBe(201);
    expect(res.body.log.type).toBe(logType);
    await prisma.log.delete({ where: { id: res.body.log.id } });
  });
});

describe('GET /api/students/:id/logs', () => {
  let seededLogIds: string[] = [];

  beforeAll(async () => {
    const now = Date.now();
    const log1 = await prisma.log.create({
      data: { type: 'DROPOFF', content: 'Log newest', studentId: testStudentId, authorId: teacher.id, createdAt: new Date(now) },
      select: { id: true },
    });
    const log2 = await prisma.log.create({
      data: { type: 'NOTE', content: 'Log middle', studentId: testStudentId, authorId: teacher.id, createdAt: new Date(now - 1000) },
      select: { id: true },
    });
    const log3 = await prisma.log.create({
      data: { type: 'PICKUP', content: 'Log oldest', studentId: testStudentId, authorId: teacher.id, createdAt: new Date(now - 2000) },
      select: { id: true },
    });
    seededLogIds = [log1.id, log2.id, log3.id];
  });

  afterAll(async () => {
    await prisma.log.deleteMany({ where: { id: { in: seededLogIds } } });
  });

  it('returns 401 when no auth header', async () => {
    const res = await request(app).get(`/api/students/${testStudentId}/logs`);
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when caller is SCHOOL_ADMIN', async () => {
    const res = await request(app)
      .get(`/api/students/${testStudentId}/logs`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(403);
  });

  it('returns 404 when student does not exist', async () => {
    const res = await request(app)
      .get('/api/students/nonexistent-student-000000/logs')
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Student not found' });
  });

  it('returns 404 when TEACHER does not teach the student (404-over-403 lock)', async () => {
    const res = await request(app)
      .get(`/api/students/${testStudentId}/logs`)
      .set('Authorization', `Bearer ${otherTeacher.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Student not found' });
  });

  it('returns 404 when PARENT is not the student parent (404-over-403 lock)', async () => {
    const res = await request(app)
      .get(`/api/students/${testStudentId}/logs`)
      .set('Authorization', `Bearer ${otherParent.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Student not found' });
  });

  it('returns 200 with logs in createdAt desc order (TEACHER)', async () => {
    const res = await request(app)
      .get(`/api/students/${testStudentId}/logs`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(200);
    expect(res.body.logs).toHaveLength(3);
    expect(res.body.logs[0].content).toBe('Log newest');
    expect(res.body.logs[2].content).toBe('Log oldest');
  });

  it('returns 200 with logs (PARENT happy path)', async () => {
    const res = await request(app)
      .get(`/api/students/${testStudentId}/logs`)
      .set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(200);
    expect(res.body.logs).toHaveLength(3);
  });

  it('returns 200 with ?limit=2 (2 most recent logs)', async () => {
    const res = await request(app)
      .get(`/api/students/${testStudentId}/logs?limit=2`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(200);
    expect(res.body.logs).toHaveLength(2);
    expect(res.body.logs[0].content).toBe('Log newest');
  });

  it('returns 200 with ?offset=1&limit=10 (skips newest, returns 2 older)', async () => {
    const res = await request(app)
      .get(`/api/students/${testStudentId}/logs?offset=1&limit=10`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(200);
    expect(res.body.logs).toHaveLength(2);
    expect(res.body.logs[0].content).toBe('Log middle');
    expect(res.body.logs[1].content).toBe('Log oldest');
  });
});

describe('DELETE /api/student-logs/:id', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app).delete('/api/student-logs/nonexistent-log-id');
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when caller is PARENT', async () => {
    const res = await request(app)
      .delete('/api/student-logs/nonexistent-log-id')
      .set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(403);
  });

  it('returns 403 when caller is SCHOOL_ADMIN', async () => {
    const res = await request(app)
      .delete('/api/student-logs/nonexistent-log-id')
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(403);
  });

  it('returns 404 when log does not exist', async () => {
    const res = await request(app)
      .delete('/api/student-logs/nonexistent-log-id-000000')
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Log not found' });
  });

  it('returns 404 when caller is not the author (404-over-403 lock)', async () => {
    const log = await prisma.log.create({
      data: { type: 'NOTE', content: 'Owned by teacher', studentId: testStudentId, authorId: teacher.id },
      select: { id: true },
    });
    const res = await request(app)
      .delete(`/api/student-logs/${log.id}`)
      .set('Authorization', `Bearer ${otherTeacher.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Log not found' });
    await prisma.log.delete({ where: { id: log.id } });
  });

  it('returns 204 and log is gone (TEACHER happy path)', async () => {
    const log = await prisma.log.create({
      data: { type: 'NOTE', content: 'To be deleted', studentId: testStudentId, authorId: teacher.id },
      select: { id: true },
    });
    const res = await request(app)
      .delete(`/api/student-logs/${log.id}`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(204);
    const refetch = await request(app)
      .get(`/api/students/${testStudentId}/logs`)
      .set('Authorization', `Bearer ${teacher.token}`);
    const ids = (refetch.body.logs as Array<{ id: string }>).map((l) => l.id);
    expect(ids).not.toContain(log.id);
  });
});
