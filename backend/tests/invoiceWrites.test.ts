import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';
import { makeSuiteSuffix, createTestUser, deleteTestUsers, type TestUser } from './helpers';

const suffix = makeSuiteSuffix();

let schoolAdmin: TestUser;
let otherSchoolAdmin: TestUser;
let teacher: TestUser;
let parent: TestUser;

let testSchoolId: string;
let otherSchoolId: string;
let testClassId: string;
let otherClassId: string;
let testStudentId: string;
let otherStudentId: string;

// Captured across describe blocks
let pendingInvoiceId: string;
let secondPendingInvoiceId: string;

beforeAll(async () => {
  schoolAdmin = await createTestUser({ label: 'invwr-admin', suffix, role: 'SCHOOL_ADMIN' });
  otherSchoolAdmin = await createTestUser({ label: 'invwr-other-admin', suffix, role: 'SCHOOL_ADMIN' });
  teacher = await createTestUser({ label: 'invwr-teacher', suffix, role: 'TEACHER' });
  parent = await createTestUser({ label: 'invwr-parent', suffix, role: 'PARENT' });

  // No QPay config — forces createInvoice down the simple no-QPay branch.
  const testSchool = await prisma.school.create({
    data: { name: `InvWr School ${suffix}`, superAdminId: schoolAdmin.id },
  });
  testSchoolId = testSchool.id;

  const otherSchool = await prisma.school.create({
    data: { name: `InvWr Other School ${suffix}`, superAdminId: otherSchoolAdmin.id },
  });
  otherSchoolId = otherSchool.id;

  const testClass = await prisma.class.create({
    data: { name: `InvWr Class ${suffix}`, schoolId: testSchoolId, teacherId: teacher.id },
  });
  testClassId = testClass.id;

  const otherClass = await prisma.class.create({
    data: { name: `InvWr Other Class ${suffix}`, schoolId: otherSchoolId, teacherId: teacher.id },
  });
  otherClassId = otherClass.id;

  const testStudent = await prisma.student.create({
    data: { name: `InvWr Student ${suffix}`, classId: testClassId, parentId: parent.id },
  });
  testStudentId = testStudent.id;

  const otherStudent = await prisma.student.create({
    data: { name: `InvWr Other Student ${suffix}`, classId: otherClassId },
  });
  otherStudentId = otherStudent.id;
});

afterAll(async () => {
  await prisma.payment.deleteMany({
    where: { invoice: { studentId: { in: [testStudentId, otherStudentId] } } },
  });
  await prisma.invoice.deleteMany({
    where: { studentId: { in: [testStudentId, otherStudentId] } },
  });
  await prisma.student.deleteMany({ where: { id: { in: [testStudentId, otherStudentId] } } });
  await prisma.class.deleteMany({ where: { id: { in: [testClassId, otherClassId] } } });
  await prisma.school.deleteMany({ where: { id: { in: [testSchoolId, otherSchoolId] } } });
  await deleteTestUsers([schoolAdmin.id, otherSchoolAdmin.id, teacher.id, parent.id]);
  await prisma.$disconnect();
});

describe('POST /api/invoices', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app)
      .post('/api/invoices')
      .send({ studentId: 'x', amount: 100 });
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when caller is TEACHER', async () => {
    const res = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ studentId: testStudentId, amount: 100 });
    expect(res.status).toBe(403);
  });

  it('returns 403 when caller is PARENT', async () => {
    const res = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${parent.token}`)
      .send({ studentId: testStudentId, amount: 100 });
    expect(res.status).toBe(403);
  });

  it('returns 400 when studentId is missing', async () => {
    const res = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ amount: 100 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'studentId is required' });
  });

  it('returns 400 when studentId is a number', async () => {
    const res = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ studentId: 123, amount: 100 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'studentId is required' });
  });

  it('returns 400 when amount is missing', async () => {
    const res = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ studentId: testStudentId });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'amount must be a positive number with up to 2 decimals' });
  });

  it('returns 400 when amount has 3 decimal places', async () => {
    const res = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ studentId: testStudentId, amount: '12.345' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'amount must be a positive number with up to 2 decimals' });
  });

  it('returns 400 when amount is 0', async () => {
    const res = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ studentId: testStudentId, amount: 0 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'amount must be a positive number with up to 2 decimals' });
  });

  it('returns 400 when amount is negative', async () => {
    const res = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ studentId: testStudentId, amount: -5 });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'amount must be a positive number with up to 2 decimals' });
  });

  it('returns 400 when amount exceeds 99999999.99', async () => {
    const res = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ studentId: testStudentId, amount: '100000000' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'amount must be a positive number with up to 2 decimals' });
  });

  it('returns 404 when studentId does not exist', async () => {
    const res = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ studentId: '00000000-0000-0000-0000-000000000001', amount: 100 });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Student not found' });
  });

  it('returns 404 when otherSchoolAdmin tries to create invoice for testStudent (cross-tenant 404-over-403)', async () => {
    const res = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${otherSchoolAdmin.token}`)
      .send({ studentId: testStudentId, amount: 100 });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Student not found' });
  });

  it('returns 201 with invoice payload (happy path)', async () => {
    const res = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ studentId: testStudentId, amount: '500.75' });
    expect(res.status).toBe(201);
    // Capture before further assertions so downstream tests have the id even on partial failure.
    pendingInvoiceId = res.body.invoice?.id;
    expect(res.body.invoice).toMatchObject({
      status: 'PENDING',
      qpayInvoiceId: null,
      studentId: testStudentId,
    });
    // Prisma Decimal serializes to a JSON string; trailing zeros are stripped by the library.
    // Use an amount without trailing zeros ('500.75') so the assertion matches exactly.
    expect(res.body.invoice.amount).toBe('500.75');
    expect(typeof pendingInvoiceId).toBe('string');
    expect(typeof res.body.invoice.createdAt).toBe('string');
    expect(typeof res.body.invoice.updatedAt).toBe('string');
  });

  it('returns 201 for a second invoice (captured for DELETE paid-fail test)', async () => {
    const res = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({ studentId: testStudentId, amount: '250.25' });
    expect(res.status).toBe(201);
    secondPendingInvoiceId = res.body.invoice?.id;
    expect(res.body.invoice.status).toBe('PENDING');
    expect(typeof secondPendingInvoiceId).toBe('string');
  });
});

describe('POST /api/invoices/:id/pay', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app).post(`/api/invoices/${pendingInvoiceId}/pay`);
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when caller is TEACHER', async () => {
    const res = await request(app)
      .post(`/api/invoices/${pendingInvoiceId}/pay`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(403);
  });

  it('returns 403 when caller is PARENT', async () => {
    const res = await request(app)
      .post(`/api/invoices/${pendingInvoiceId}/pay`)
      .set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(403);
  });

  it('returns 404 for a uuid that does not exist', async () => {
    const res = await request(app)
      .post('/api/invoices/00000000-0000-0000-0000-000000000001/pay')
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Invoice not found' });
  });

  it('returns 404 when otherSchoolAdmin tries to mark a testSchool invoice paid (cross-tenant)', async () => {
    const res = await request(app)
      .post(`/api/invoices/${pendingInvoiceId}/pay`)
      .set('Authorization', `Bearer ${otherSchoolAdmin.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Invoice not found' });
  });

  it('returns 200 and marks invoice PAID (happy path)', async () => {
    const res = await request(app)
      .post(`/api/invoices/${pendingInvoiceId}/pay`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(200);
    expect(res.body.invoice.status).toBe('PAID');
    expect(res.body.invoice.id).toBe(pendingInvoiceId);
    const db = await prisma.invoice.findUnique({ where: { id: pendingInvoiceId }, select: { status: true } });
    expect(db?.status).toBe('PAID');
  });

  it('returns 200 idempotently when already PAID invoice is paid again', async () => {
    const res = await request(app)
      .post(`/api/invoices/${pendingInvoiceId}/pay`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(200);
    expect(res.body.invoice.status).toBe('PAID');
    expect(res.body.invoice.id).toBe(pendingInvoiceId);
  });

  it('marks secondPendingInvoiceId PAID (setup for DELETE paid-fail test)', async () => {
    const res = await request(app)
      .post(`/api/invoices/${secondPendingInvoiceId}/pay`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(200);
    expect(res.body.invoice.status).toBe('PAID');
  });
});

describe('DELETE /api/invoices/:id', () => {
  it('returns 401 when no auth header', async () => {
    const res = await request(app).delete(`/api/invoices/${pendingInvoiceId}`);
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when caller is TEACHER', async () => {
    const res = await request(app)
      .delete(`/api/invoices/${pendingInvoiceId}`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(403);
  });

  it('returns 403 when caller is PARENT', async () => {
    const res = await request(app)
      .delete(`/api/invoices/${pendingInvoiceId}`)
      .set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(403);
  });

  it('returns 404 for a uuid that does not exist', async () => {
    const res = await request(app)
      .delete('/api/invoices/00000000-0000-0000-0000-000000000001')
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Invoice not found' });
  });

  it('returns 404 when otherSchoolAdmin tries to delete a testSchool invoice (cross-tenant)', async () => {
    // Create a fresh PENDING invoice to avoid burning captured ids.
    const freshInv = await prisma.invoice.create({
      data: { studentId: testStudentId, amount: '10.00' },
      select: { id: true },
    });
    const res = await request(app)
      .delete(`/api/invoices/${freshInv.id}`)
      .set('Authorization', `Bearer ${otherSchoolAdmin.token}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Invoice not found' });
    // Clean up since the teardown deleteMany covers testStudentId invoices.
  });

  it('returns 400 when trying to delete a PAID invoice', async () => {
    // pendingInvoiceId was marked PAID in the pay describe block.
    const res = await request(app)
      .delete(`/api/invoices/${pendingInvoiceId}`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Cannot delete a paid invoice' });
  });

  it('returns 204 and deletes a PENDING invoice', async () => {
    // Create a fresh PENDING invoice inline.
    const freshInv = await prisma.invoice.create({
      data: { studentId: testStudentId, amount: '75.00' },
      select: { id: true },
    });
    const res = await request(app)
      .delete(`/api/invoices/${freshInv.id}`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`);
    expect(res.status).toBe(204);
    expect(res.body).toEqual({});
    const gone = await prisma.invoice.findUnique({ where: { id: freshInv.id } });
    expect(gone).toBeNull();
  });
});
