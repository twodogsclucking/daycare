import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';
import { makeSuiteSuffix, createTestUser, deleteTestUsers, type TestUser } from './helpers';

const suffix = makeSuiteSuffix();

let superAdmin: TestUser;
let schoolAdmin: TestUser;
let otherSchoolAdmin: TestUser;
let teacher: TestUser;
let otherTeacher: TestUser;
let parent: TestUser;
let otherParent: TestUser;

let testSchoolId: string;
let otherSchoolId: string;
let testClassId: string;
let secondClassId: string;
let foreignClassId: string;
let testStudentId: string;
let secondStudentId: string;

beforeAll(async () => {
  superAdmin = await createTestUser({ label: 'posts-superadmin', suffix, role: 'SUPER_ADMIN' });
  schoolAdmin = await createTestUser({ label: 'posts-admin', suffix, role: 'SCHOOL_ADMIN' });
  otherSchoolAdmin = await createTestUser({ label: 'posts-other-admin', suffix, role: 'SCHOOL_ADMIN' });
  teacher = await createTestUser({ label: 'posts-teacher', suffix, role: 'TEACHER' });
  otherTeacher = await createTestUser({ label: 'posts-other-teacher', suffix, role: 'TEACHER' });
  parent = await createTestUser({ label: 'posts-parent', suffix, role: 'PARENT' });
  otherParent = await createTestUser({ label: 'posts-other-parent', suffix, role: 'PARENT' });

  const school = await prisma.school.create({
    data: { name: `Test Posts School ${suffix}`, superAdminId: schoolAdmin.id },
  });
  testSchoolId = school.id;

  const otherSchool = await prisma.school.create({
    data: { name: `Test Posts OtherSchool ${suffix}`, superAdminId: otherSchoolAdmin.id },
  });
  otherSchoolId = otherSchool.id;

  const cls = await prisma.class.create({
    data: { name: `Test Posts Class ${suffix}`, schoolId: testSchoolId, teacherId: teacher.id },
  });
  testClassId = cls.id;

  const secondClass = await prisma.class.create({
    data: { name: `Test Posts Class2 ${suffix}`, schoolId: testSchoolId, teacherId: otherTeacher.id },
  });
  secondClassId = secondClass.id;

  const foreignClass = await prisma.class.create({
    data: { name: `Test Posts ForeignClass ${suffix}`, schoolId: otherSchoolId },
  });
  foreignClassId = foreignClass.id;

  const student = await prisma.student.create({
    data: { name: `Posts Student ${suffix}`, classId: testClassId, parentId: parent.id },
  });
  testStudentId = student.id;

  const secondStudent = await prisma.student.create({
    data: { name: `Posts Student2 ${suffix}`, classId: secondClassId, parentId: otherParent.id },
  });
  secondStudentId = secondStudent.id;
});

afterAll(async () => {
  await prisma.post.deleteMany({ where: { classId: { in: [testClassId, secondClassId, foreignClassId] } } });
  await prisma.student.deleteMany({ where: { id: { in: [testStudentId, secondStudentId] } } });
  await prisma.class.deleteMany({ where: { id: { in: [testClassId, secondClassId, foreignClassId] } } });
  await prisma.school.deleteMany({ where: { id: { in: [testSchoolId, otherSchoolId] } } });
  await deleteTestUsers([superAdmin.id, schoolAdmin.id, otherSchoolAdmin.id, teacher.id, otherTeacher.id, parent.id, otherParent.id]);
  await prisma.$disconnect();
});

describe('POST /api/posts', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app)
      .post('/api/posts')
      .send({ classId: testClassId, content: 'Hello' });
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when caller is SCHOOL_ADMIN', async () => {
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ classId: testClassId, content: 'Hello' });
    expect(res.status).toBe(403);
  });

  it('returns 403 when caller is PARENT', async () => {
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${parent.token}`)
      .send({ classId: testClassId, content: 'Hello' });
    expect(res.status).toBe(403);
  });

  it('returns 403 when caller is SUPER_ADMIN', async () => {
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ classId: testClassId, content: 'Hello' });
    expect(res.status).toBe(403);
  });

  it('returns 400 when classId is missing', async () => {
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ content: 'Hello' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'classId is required' });
  });

  it('returns 400 when classId is not a string', async () => {
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ classId: 123, content: 'Hello' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'classId is required' });
  });

  it('returns 400 when content is missing', async () => {
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ classId: testClassId });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'content must be 1-5000 characters' });
  });

  it('returns 400 when content is empty after trim', async () => {
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ classId: testClassId, content: '   ' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'content must be 1-5000 characters' });
  });

  it('returns 400 when content exceeds 5000 characters', async () => {
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ classId: testClassId, content: 'a'.repeat(5001) });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'content must be 1-5000 characters' });
  });

  it('returns 400 when imageUrl is a non-string', async () => {
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ classId: testClassId, content: 'Hello', imageUrl: 42 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'imageUrl must be a string' });
  });

  it('returns 404 when classId does not exist (404-over-403)', async () => {
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ classId: 'nonexistent-class-000000', content: 'Hello' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Class not found' });
  });

  it('returns 404 when caller does not teach the class (404-over-403 lock)', async () => {
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${otherTeacher.token}`)
      .send({ classId: testClassId, content: 'Hello' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Class not found' });
  });

  it('returns 201 with trimmed content and correct shape (TEACHER happy path)', async () => {
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ classId: testClassId, content: '  Field trip Friday  ' });
    expect(res.status).toBe(201);
    expect(res.body.post.content).toBe('Field trip Friday');
    expect(res.body.post.imageUrl).toBeNull();
    expect(res.body.post.classId).toBe(testClassId);
    expect(res.body.post.authorId).toBe(teacher.id);
    expect(typeof res.body.post.id).toBe('string');
    expect(typeof res.body.post.createdAt).toBe('string');
    expect(typeof res.body.post.updatedAt).toBe('string');
    expect(res.body.post).not.toHaveProperty('author');
    await prisma.post.delete({ where: { id: res.body.post.id } });
  });

  it('returns 201 with imageUrl when provided', async () => {
    const res = await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ classId: testClassId, content: 'Photo post', imageUrl: 'https://example.com/img.jpg' });
    expect(res.status).toBe(201);
    expect(res.body.post.imageUrl).toBe('https://example.com/img.jpg');
    await prisma.post.delete({ where: { id: res.body.post.id } });
  });
});

describe('GET /api/classes/:id/posts', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app).get(`/api/classes/${testClassId}/posts`);
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 404 when class does not exist', async () => {
    const res = await request(app)
      .get('/api/classes/nonexistent-class-000000/posts')
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Class not found' });
  });

  it('returns 404 when caller is otherTeacher (does not teach the class, 404-over-403 lock)', async () => {
    const res = await request(app)
      .get(`/api/classes/${testClassId}/posts`)
      .set('Authorization', `Bearer ${otherTeacher.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Class not found' });
  });

  it('returns 404 when caller is otherSchoolAdmin (cross-school 404-over-403 lock)', async () => {
    const res = await request(app)
      .get(`/api/classes/${testClassId}/posts`)
      .set('Authorization', `Bearer ${otherSchoolAdmin.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Class not found' });
  });

  it('returns 404 when caller is otherParent (not a parent in this class, 404-over-403 lock)', async () => {
    const res = await request(app)
      .get(`/api/classes/${testClassId}/posts`)
      .set('Authorization', `Bearer ${otherParent.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Class not found' });
  });

  describe('with pre-seeded posts', () => {
    let seededPostIds: string[] = [];

    beforeAll(async () => {
      const now = Date.now();
      const p1 = await prisma.post.create({
        data: { classId: testClassId, content: 'Post newest', authorId: teacher.id, createdAt: new Date(now) },
        select: { id: true },
      });
      const p2 = await prisma.post.create({
        data: { classId: testClassId, content: 'Post middle', authorId: teacher.id, createdAt: new Date(now - 1000) },
        select: { id: true },
      });
      const p3 = await prisma.post.create({
        data: { classId: testClassId, content: 'Post oldest', authorId: teacher.id, createdAt: new Date(now - 2000) },
        select: { id: true },
      });
      seededPostIds = [p1.id, p2.id, p3.id];
    });

    afterAll(async () => {
      await prisma.post.deleteMany({ where: { id: { in: seededPostIds } } });
    });

    it('returns 200 with posts in createdAt desc order and author embed (TEACHER)', async () => {
      const res = await request(app)
        .get(`/api/classes/${testClassId}/posts`)
        .set('Authorization', `Bearer ${teacher.token}`);
      expect(res.status).toBe(200);
      expect(res.body.posts).toHaveLength(3);
      expect(res.body.posts[0].content).toBe('Post newest');
      expect(res.body.posts[2].content).toBe('Post oldest');
      expect(res.body.posts[0].author).toEqual({ id: teacher.id, email: teacher.email, role: 'TEACHER' });
    });

    it('returns 200 with posts and author embed (PARENT happy path)', async () => {
      const res = await request(app)
        .get(`/api/classes/${testClassId}/posts`)
        .set('Authorization', `Bearer ${parent.token}`);
      expect(res.status).toBe(200);
      expect(res.body.posts).toHaveLength(3);
      expect(res.body.posts[0].author).toHaveProperty('email');
    });

    it('returns 200 with posts (SCHOOL_ADMIN of owning school)', async () => {
      const res = await request(app)
        .get(`/api/classes/${testClassId}/posts`)
        .set('Authorization', `Bearer ${schoolAdmin.token}`);
      expect(res.status).toBe(200);
      expect(res.body.posts).toHaveLength(3);
    });

    it('returns 200 with posts (SUPER_ADMIN)', async () => {
      const res = await request(app)
        .get(`/api/classes/${testClassId}/posts`)
        .set('Authorization', `Bearer ${superAdmin.token}`);
      expect(res.status).toBe(200);
      expect(res.body.posts).toHaveLength(3);
    });

    it('returns 200 with ?limit=2 (2 most recent posts)', async () => {
      const res = await request(app)
        .get(`/api/classes/${testClassId}/posts?limit=2`)
        .set('Authorization', `Bearer ${teacher.token}`);
      expect(res.status).toBe(200);
      expect(res.body.posts).toHaveLength(2);
      expect(res.body.posts[0].content).toBe('Post newest');
    });

    it('returns 200 with ?offset=1&limit=10 (skips newest, returns 2 older)', async () => {
      const res = await request(app)
        .get(`/api/classes/${testClassId}/posts?offset=1&limit=10`)
        .set('Authorization', `Bearer ${teacher.token}`);
      expect(res.status).toBe(200);
      expect(res.body.posts).toHaveLength(2);
      expect(res.body.posts[0].content).toBe('Post middle');
      expect(res.body.posts[1].content).toBe('Post oldest');
    });
  });
});

describe('GET /api/posts/:id', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app).get('/api/posts/nonexistent-post-id');
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 404 when post does not exist', async () => {
    const res = await request(app)
      .get('/api/posts/nonexistent-post-id-000000')
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Post not found' });
  });

  it('returns 404 when caller is otherTeacher (cross-class 404-over-403 lock)', async () => {
    const post = await prisma.post.create({
      data: { classId: testClassId, content: 'Get test post', authorId: teacher.id },
      select: { id: true },
    });
    const res = await request(app)
      .get(`/api/posts/${post.id}`)
      .set('Authorization', `Bearer ${otherTeacher.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Post not found' });
    await prisma.post.delete({ where: { id: post.id } });
  });

  it('returns 200 with post and author, without class field (PARENT happy path)', async () => {
    const post = await prisma.post.create({
      data: { classId: testClassId, content: 'Parent reads this', authorId: teacher.id },
      select: { id: true },
    });
    const res = await request(app)
      .get(`/api/posts/${post.id}`)
      .set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(200);
    expect(res.body.post.content).toBe('Parent reads this');
    expect(res.body.post.author).toEqual({ id: teacher.id, email: teacher.email, role: 'TEACHER' });
    expect(res.body.post).not.toHaveProperty('class');
    await prisma.post.delete({ where: { id: post.id } });
  });
});

describe('PATCH /api/posts/:id', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app).patch('/api/posts/nonexistent-post-id').send({ content: 'Updated' });
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when caller is PARENT', async () => {
    const res = await request(app)
      .patch('/api/posts/nonexistent-post-id')
      .set('Authorization', `Bearer ${parent.token}`)
      .send({ content: 'Updated' });
    expect(res.status).toBe(403);
  });

  it('returns 403 when caller is SCHOOL_ADMIN', async () => {
    const res = await request(app)
      .patch('/api/posts/nonexistent-post-id')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ content: 'Updated' });
    expect(res.status).toBe(403);
  });

  it('returns 400 when neither content nor imageUrl provided', async () => {
    const post = await prisma.post.create({
      data: { classId: testClassId, content: 'Will patch', authorId: teacher.id },
      select: { id: true },
    });
    const res = await request(app)
      .patch(`/api/posts/${post.id}`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({});
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'No updatable fields provided' });
    await prisma.post.delete({ where: { id: post.id } });
  });

  it('returns 400 when content is empty after trim', async () => {
    const post = await prisma.post.create({
      data: { classId: testClassId, content: 'Will patch', authorId: teacher.id },
      select: { id: true },
    });
    const res = await request(app)
      .patch(`/api/posts/${post.id}`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ content: '   ' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'content must be 1-5000 characters' });
    await prisma.post.delete({ where: { id: post.id } });
  });

  it('returns 400 when imageUrl is a non-null non-string', async () => {
    const post = await prisma.post.create({
      data: { classId: testClassId, content: 'Will patch', authorId: teacher.id },
      select: { id: true },
    });
    const res = await request(app)
      .patch(`/api/posts/${post.id}`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ imageUrl: 5 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'imageUrl must be a string or null' });
    await prisma.post.delete({ where: { id: post.id } });
  });

  it('returns 404 when caller is otherTeacher (not author, 404-over-403 lock)', async () => {
    const post = await prisma.post.create({
      data: { classId: testClassId, content: 'Author is teacher', authorId: teacher.id },
      select: { id: true },
    });
    const res = await request(app)
      .patch(`/api/posts/${post.id}`)
      .set('Authorization', `Bearer ${otherTeacher.token}`)
      .send({ content: 'Hijack attempt' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Post not found' });
    await prisma.post.delete({ where: { id: post.id } });
  });

  it('returns 404 when post does not exist', async () => {
    const res = await request(app)
      .patch('/api/posts/nonexistent-post-id-000000')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ content: 'Updated' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Post not found' });
  });

  it('returns 200 with updated content and no author field', async () => {
    const post = await prisma.post.create({
      data: { classId: testClassId, content: 'Before update', authorId: teacher.id },
      select: { id: true },
    });
    const res = await request(app)
      .patch(`/api/posts/${post.id}`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ content: '  Updated content  ' });
    expect(res.status).toBe(200);
    expect(res.body.post.content).toBe('Updated content');
    expect(res.body.post).not.toHaveProperty('author');
    await prisma.post.delete({ where: { id: post.id } });
  });

  it('returns 200 when clearing imageUrl with null', async () => {
    const post = await prisma.post.create({
      data: { classId: testClassId, content: 'Has image', authorId: teacher.id, imageUrl: 'https://example.com/old.jpg' },
      select: { id: true },
    });
    const res = await request(app)
      .patch(`/api/posts/${post.id}`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ imageUrl: null });
    expect(res.status).toBe(200);
    expect(res.body.post.imageUrl).toBeNull();
    await prisma.post.delete({ where: { id: post.id } });
  });
});

describe('DELETE /api/posts/:id', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app).delete('/api/posts/nonexistent-post-id');
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when caller is PARENT', async () => {
    const res = await request(app)
      .delete('/api/posts/nonexistent-post-id')
      .set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(403);
  });

  it('returns 403 when caller is SCHOOL_ADMIN', async () => {
    const res = await request(app)
      .delete('/api/posts/nonexistent-post-id')
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(403);
  });

  it('returns 404 when caller is otherTeacher (not author, 404-over-403 lock)', async () => {
    const post = await prisma.post.create({
      data: { classId: testClassId, content: 'Delete target', authorId: teacher.id },
      select: { id: true },
    });
    const res = await request(app)
      .delete(`/api/posts/${post.id}`)
      .set('Authorization', `Bearer ${otherTeacher.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Post not found' });
    await prisma.post.delete({ where: { id: post.id } });
  });

  it('returns 404 when post does not exist', async () => {
    const res = await request(app)
      .delete('/api/posts/nonexistent-post-id-000000')
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Post not found' });
  });

  it('returns 204 and post is gone (TEACHER happy path)', async () => {
    const post = await prisma.post.create({
      data: { classId: testClassId, content: 'To be deleted', authorId: teacher.id },
      select: { id: true },
    });
    const res = await request(app)
      .delete(`/api/posts/${post.id}`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(204);
    const listRes = await request(app)
      .get(`/api/classes/${testClassId}/posts`)
      .set('Authorization', `Bearer ${teacher.token}`);
    const ids = (listRes.body.posts as Array<{ id: string }>).map((p) => p.id);
    expect(ids).not.toContain(post.id);
  });
});
