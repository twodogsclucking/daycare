import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';
import { makeSuiteSuffix, createTestUser, deleteTestUsers, type TestUser } from './helpers';

const suffix = makeSuiteSuffix();

let teacher: TestUser;
let parent: TestUser;
let otherTeacher: TestUser;
let otherParent: TestUser;
let schoolAdmin: TestUser;

let testSchoolId: string;
let testClassId: string;
let otherClassId: string;
let testStudentId: string;
let otherStudentId: string;

let createdMessageIdByTeacher: string;
let createdMessageIdByParent: string;

beforeAll(async () => {
  teacher = await createTestUser({ label: 'msg-teacher', suffix, role: 'TEACHER' });
  parent = await createTestUser({ label: 'msg-parent', suffix, role: 'PARENT' });
  otherTeacher = await createTestUser({ label: 'msg-other-teacher', suffix, role: 'TEACHER' });
  otherParent = await createTestUser({ label: 'msg-other-parent', suffix, role: 'PARENT' });
  schoolAdmin = await createTestUser({ label: 'msg-admin', suffix, role: 'SCHOOL_ADMIN' });

  const school = await prisma.school.create({
    data: { name: `Msg Test School ${suffix}`, superAdminId: schoolAdmin.id },
  });
  testSchoolId = school.id;

  const testClass = await prisma.class.create({
    data: { name: `Msg Class ${suffix}`, schoolId: testSchoolId, teacherId: teacher.id },
  });
  testClassId = testClass.id;

  const otherClass = await prisma.class.create({
    data: { name: `Msg Other Class ${suffix}`, schoolId: testSchoolId, teacherId: otherTeacher.id },
  });
  otherClassId = otherClass.id;

  const testStudent = await prisma.student.create({
    data: { name: `Msg Student ${suffix}`, classId: testClassId, parentId: parent.id },
  });
  testStudentId = testStudent.id;

  const otherStudent = await prisma.student.create({
    data: { name: `Msg Other Student ${suffix}`, classId: otherClassId, parentId: otherParent.id },
  });
  otherStudentId = otherStudent.id;
});

afterAll(async () => {
  await prisma.message.deleteMany({
    where: {
      OR: [
        { senderId: { in: [teacher.id, parent.id, otherTeacher.id, otherParent.id, schoolAdmin.id] } },
        { receiverId: { in: [teacher.id, parent.id, otherTeacher.id, otherParent.id, schoolAdmin.id] } },
      ],
    },
  });
  await prisma.student.deleteMany({ where: { id: { in: [testStudentId, otherStudentId] } } });
  await prisma.class.deleteMany({ where: { id: { in: [testClassId, otherClassId] } } });
  await prisma.school.deleteMany({ where: { id: testSchoolId } });
  await deleteTestUsers([teacher.id, parent.id, otherTeacher.id, otherParent.id, schoolAdmin.id]);
  await prisma.$disconnect();
});

describe('POST /api/messages', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app)
      .post('/api/messages')
      .send({ receiverId: parent.id, content: 'hello' });
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when caller is SCHOOL_ADMIN', async () => {
    const res = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ receiverId: teacher.id, content: 'hello' });
    expect(res.status).toBe(403);
  });

  it('returns 400 when receiverId is missing', async () => {
    const res = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ content: 'hello' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'receiverId is required' });
  });

  it('returns 400 when receiverId is a number', async () => {
    const res = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ receiverId: 123, content: 'hello' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'receiverId is required' });
  });

  it('returns 400 when receiverId === senderId', async () => {
    const res = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ receiverId: teacher.id, content: 'hello' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Cannot send message to yourself' });
  });

  it('returns 400 when content is empty string', async () => {
    const res = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ receiverId: parent.id, content: '' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'content must be 1-2000 characters' });
  });

  it('returns 400 when content is whitespace only', async () => {
    const res = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ receiverId: parent.id, content: '   ' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'content must be 1-2000 characters' });
  });

  it('returns 400 when content is 2001 characters', async () => {
    const res = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ receiverId: parent.id, content: 'a'.repeat(2001) });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'content must be 1-2000 characters' });
  });

  it('returns 404 when receiverId does not exist', async () => {
    const res = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ receiverId: '00000000-0000-0000-0000-000000000001', content: 'hello' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Recipient not found' });
  });

  it('returns 404 when TEACHER tries to message another TEACHER (same-role pair)', async () => {
    const res = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ receiverId: otherTeacher.id, content: 'hello' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Recipient not found' });
  });

  it('returns 404 when PARENT tries to message another PARENT (same-role pair)', async () => {
    const res = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${parent.token}`)
      .send({ receiverId: otherParent.id, content: 'hello' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Recipient not found' });
  });

  it('returns 404 when teacher tries to message otherParent (no shared student — 404-over-403 lock)', async () => {
    const res = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ receiverId: otherParent.id, content: 'hello' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Recipient not found' });
  });

  it('returns 404 when otherTeacher tries to message parent (no shared student — other direction)', async () => {
    const res = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${otherTeacher.token}`)
      .send({ receiverId: parent.id, content: 'hello' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Recipient not found' });
  });

  it('returns 201 when teacher messages parent (happy path)', async () => {
    const res = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ receiverId: parent.id, content: '  Hello from teacher  ' });
    expect(res.status).toBe(201);
    expect(res.body.message).toMatchObject({
      content: 'Hello from teacher',
      senderId: teacher.id,
      receiverId: parent.id,
    });
    expect(typeof res.body.message.id).toBe('string');
    expect(typeof res.body.message.createdAt).toBe('string');
    expect(typeof res.body.message.updatedAt).toBe('string');
    createdMessageIdByTeacher = res.body.message.id;
  });

  it('returns 201 when parent messages teacher (reverse direction)', async () => {
    const res = await request(app)
      .post('/api/messages')
      .set('Authorization', `Bearer ${parent.token}`)
      .send({ receiverId: teacher.id, content: 'Hello from parent' });
    expect(res.status).toBe(201);
    expect(res.body.message).toMatchObject({
      content: 'Hello from parent',
      senderId: parent.id,
      receiverId: teacher.id,
    });
    createdMessageIdByParent = res.body.message.id;
  });
});

describe('GET /api/messages/inbox', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app).get('/api/messages/inbox');
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when caller is SCHOOL_ADMIN', async () => {
    const res = await request(app)
      .get('/api/messages/inbox')
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(403);
  });

  it('returns 200 for parent — includes both messages, ordered createdAt desc', async () => {
    const res = await request(app)
      .get('/api/messages/inbox')
      .set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.messages)).toBe(true);
    const ids = res.body.messages.map((m: { id: string }) => m.id);
    expect(ids).toContain(createdMessageIdByTeacher);
    expect(ids).toContain(createdMessageIdByParent);
    // Ordered desc: last message first
    const idxTeacherMsg = ids.indexOf(createdMessageIdByTeacher);
    const idxParentMsg = ids.indexOf(createdMessageIdByParent);
    expect(idxParentMsg).toBeLessThan(idxTeacherMsg);
  });

  it('returns 200 for teacher — includes both messages', async () => {
    const res = await request(app)
      .get('/api/messages/inbox')
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(200);
    const ids = res.body.messages.map((m: { id: string }) => m.id);
    expect(ids).toContain(createdMessageIdByTeacher);
    expect(ids).toContain(createdMessageIdByParent);
  });

  it('returns 200 for otherTeacher — empty array (no messages sent/received)', async () => {
    const res = await request(app)
      .get('/api/messages/inbox')
      .set('Authorization', `Bearer ${otherTeacher.token}`);
    expect(res.status).toBe(200);
    expect(res.body.messages).toEqual([]);
  });
});

describe('GET /api/messages/with/:userId', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app).get(`/api/messages/with/${parent.id}`);
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when caller is SCHOOL_ADMIN', async () => {
    const res = await request(app)
      .get(`/api/messages/with/${teacher.id}`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(403);
  });

  it('returns 400 when userId === self', async () => {
    const res = await request(app)
      .get(`/api/messages/with/${teacher.id}`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Cannot list conversation with yourself' });
  });

  it('returns 404 when userId does not exist', async () => {
    const res = await request(app)
      .get('/api/messages/with/00000000-0000-0000-0000-000000000001')
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Conversation not found' });
  });

  it('returns 404 when teacher requests conversation with otherParent (no shared student)', async () => {
    const res = await request(app)
      .get(`/api/messages/with/${otherParent.id}`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Conversation not found' });
  });

  it('returns 404 when teacher requests conversation with another TEACHER (same-role)', async () => {
    const res = await request(app)
      .get(`/api/messages/with/${otherTeacher.id}`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Conversation not found' });
  });

  it('returns 200 with both messages ordered createdAt asc when teacher requests conversation with parent', async () => {
    const res = await request(app)
      .get(`/api/messages/with/${parent.id}`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.messages)).toBe(true);
    const ids = res.body.messages.map((m: { id: string }) => m.id);
    expect(ids).toContain(createdMessageIdByTeacher);
    expect(ids).toContain(createdMessageIdByParent);
    // Ordered asc: teacher's first message appears before parent's reply
    const idxTeacherMsg = ids.indexOf(createdMessageIdByTeacher);
    const idxParentMsg = ids.indexOf(createdMessageIdByParent);
    expect(idxTeacherMsg).toBeLessThan(idxParentMsg);
  });
});

describe('DELETE /api/messages/:id', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app).delete(`/api/messages/${createdMessageIdByTeacher}`);
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when caller is SCHOOL_ADMIN', async () => {
    const res = await request(app)
      .delete(`/api/messages/${createdMessageIdByTeacher}`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(403);
  });

  it('returns 404 for a uuid that does not exist', async () => {
    const res = await request(app)
      .delete('/api/messages/00000000-0000-0000-0000-000000000001')
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Message not found' });
  });

  it('returns 404 when parent tries to delete teacher message (receiver cannot delete — 404-over-403 lock)', async () => {
    const res = await request(app)
      .delete(`/api/messages/${createdMessageIdByTeacher}`)
      .set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Message not found' });
  });

  it('returns 204 and deletes the message when teacher deletes own message', async () => {
    const res = await request(app)
      .delete(`/api/messages/${createdMessageIdByTeacher}`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(204);
    expect(res.body).toEqual({});
    const gone = await prisma.message.findUnique({ where: { id: createdMessageIdByTeacher } });
    expect(gone).toBeNull();
  });
});
