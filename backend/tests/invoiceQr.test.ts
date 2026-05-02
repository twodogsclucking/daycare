import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';
import { InvoiceStatus } from '../src/generated/prisma/client';
import { makeSuiteSuffix, createTestUser, deleteTestUsers, type TestUser } from './helpers';

const suffix = makeSuiteSuffix();

let schoolAdmin: TestUser;   // owns school1 (QPay config + secret)
let school3Admin: TestUser;  // owns school3 (QPay config, NO secret) — separate user because superAdminId is unique
let otherAdmin: TestUser;    // owns school2 (no QPay config)
let teacher: TestUser;
let parent: TestUser;        // linked to student1 (school1) and student3 (school3)
let otherParent: TestUser;   // linked to student2 (school2)

let school1Id: string;
let school2Id: string;
let school3Id: string;
let class1Id: string;
let class2Id: string;
let class3Id: string;
let student1Id: string;
let student2Id: string;
let student3Id: string;

let pendingInvoiceId: string;
let paidInvoiceId: string;
let noConfigInvoiceId: string;
let noSecretInvoiceId: string;
let secondCallInvoiceId: string;

beforeAll(async () => {
  schoolAdmin = await createTestUser({ label: 'invqr-admin', suffix, role: 'SCHOOL_ADMIN' });
  school3Admin = await createTestUser({ label: 'invqr-admin3', suffix, role: 'SCHOOL_ADMIN' });
  otherAdmin = await createTestUser({ label: 'invqr-otheradmin', suffix, role: 'SCHOOL_ADMIN' });
  teacher = await createTestUser({ label: 'invqr-teacher', suffix, role: 'TEACHER' });
  parent = await createTestUser({ label: 'invqr-parent', suffix, role: 'PARENT' });
  otherParent = await createTestUser({ label: 'invqr-otherparent', suffix, role: 'PARENT' });

  // School 1: QPay config + callback secret (happy-path school)
  const school1 = await prisma.school.create({
    data: {
      name: `InvQr School1 ${suffix}`,
      superAdminId: schoolAdmin.id,
      qpayConfig: { username: 'u', password: 'p', invoiceCode: 'INV-1' },
      qpayCallbackSecret: 'secret-hex',
    },
  });
  school1Id = school1.id;

  // School 2: No QPay config (owned by otherAdmin) — for "no config" 400 test
  const school2 = await prisma.school.create({
    data: { name: `InvQr School2 ${suffix}`, superAdminId: otherAdmin.id },
  });
  school2Id = school2.id;

  // School 3: QPay config but no callback secret — for "no secret" 400 test
  // Must be owned by a different user (superAdminId is unique per school)
  const school3 = await prisma.school.create({
    data: {
      name: `InvQr School3 ${suffix}`,
      superAdminId: school3Admin.id,
      qpayConfig: { username: 'u', password: 'p', invoiceCode: 'INV-3' },
      // qpayCallbackSecret intentionally omitted (null)
    },
  });
  school3Id = school3.id;

  const class1 = await prisma.class.create({
    data: { name: `InvQr Class1 ${suffix}`, schoolId: school1Id, teacherId: teacher.id },
  });
  class1Id = class1.id;

  const class2 = await prisma.class.create({
    data: { name: `InvQr Class2 ${suffix}`, schoolId: school2Id },
  });
  class2Id = class2.id;

  const class3 = await prisma.class.create({
    data: { name: `InvQr Class3 ${suffix}`, schoolId: school3Id },
  });
  class3Id = class3.id;

  // student1: school1, parentId = parent
  const student1 = await prisma.student.create({
    data: { name: `InvQr Student1 ${suffix}`, classId: class1Id, parentId: parent.id },
  });
  student1Id = student1.id;

  // student2: school2, parentId = otherParent
  const student2 = await prisma.student.create({
    data: { name: `InvQr Student2 ${suffix}`, classId: class2Id, parentId: otherParent.id },
  });
  student2Id = student2.id;

  // student3: school3, parentId = parent (a PARENT can be linked to students in multiple schools)
  const student3 = await prisma.student.create({
    data: { name: `InvQr Student3 ${suffix}`, classId: class3Id, parentId: parent.id },
  });
  student3Id = student3.id;

  const pendingInv = await prisma.invoice.create({
    data: { studentId: student1Id, amount: '750.75' },
    select: { id: true },
  });
  pendingInvoiceId = pendingInv.id;

  const paidInv = await prisma.invoice.create({
    data: { studentId: student1Id, amount: '300.25', status: InvoiceStatus.PAID },
    select: { id: true },
  });
  paidInvoiceId = paidInv.id;

  const noConfigInv = await prisma.invoice.create({
    data: { studentId: student2Id, amount: '100.75' },
    select: { id: true },
  });
  noConfigInvoiceId = noConfigInv.id;

  const noSecretInv = await prisma.invoice.create({
    data: { studentId: student3Id, amount: '200.75' },
    select: { id: true },
  });
  noSecretInvoiceId = noSecretInv.id;

  const secondCallInv = await prisma.invoice.create({
    data: { studentId: student1Id, amount: '450.75' },
    select: { id: true },
  });
  secondCallInvoiceId = secondCallInv.id;
});

afterAll(async () => {
  await prisma.invoice.deleteMany({
    where: { studentId: { in: [student1Id, student2Id, student3Id].filter(Boolean) } },
  });
  await prisma.student.deleteMany({
    where: { id: { in: [student1Id, student2Id, student3Id].filter(Boolean) } },
  });
  await prisma.class.deleteMany({
    where: { id: { in: [class1Id, class2Id, class3Id].filter(Boolean) } },
  });
  await prisma.school.deleteMany({
    where: { id: { in: [school1Id, school2Id, school3Id].filter(Boolean) } },
  });
  await deleteTestUsers(
    [schoolAdmin?.id, school3Admin?.id, otherAdmin?.id, teacher?.id, parent?.id, otherParent?.id].filter(Boolean) as string[],
  );
  await prisma.$disconnect();
});

describe('POST /api/invoices/:id/qr — happy paths', () => {
  it('PARENT owner gets QR on PENDING invoice', async () => {
    const res = await request(app)
      .post(`/api/invoices/${pendingInvoiceId}/qr`)
      .set('Authorization', `Bearer ${parent.token}`)
      .send({});
    expect(res.status).toBe(200);
    expect(res.body.qrImage).toMatch(/^data:image\/png;base64,STUB_QR_FOR_/);
    expect(res.body.qrText).toContain(pendingInvoiceId);
    expect(res.body.qpayInvoiceId).toMatch(/^stub-qpay-/);
    // Confirm qpayInvoiceId was persisted to the invoice row
    const db = await prisma.invoice.findUnique({
      where: { id: pendingInvoiceId },
      select: { qpayInvoiceId: true },
    });
    expect(db?.qpayInvoiceId).toBe(`stub-qpay-${pendingInvoiceId}`);
  });

  it('SCHOOL_ADMIN owner gets QR on PENDING invoice', async () => {
    const res = await request(app)
      .post(`/api/invoices/${pendingInvoiceId}/qr`)
      .set('Authorization', `Bearer ${schoolAdmin.token}`)
      .send({});
    expect(res.status).toBe(200);
    expect(res.body.qrImage).toMatch(/^data:image\/png;base64,STUB_QR_FOR_/);
    expect(res.body.qrText).toContain(pendingInvoiceId);
    expect(res.body.qpayInvoiceId).toMatch(/^stub-qpay-/);
  });

  it('second call returns same QR without re-persisting qpayInvoiceId', async () => {
    // First call — qpayInvoiceId starts as null, should be persisted
    const res1 = await request(app)
      .post(`/api/invoices/${secondCallInvoiceId}/qr`)
      .set('Authorization', `Bearer ${parent.token}`)
      .send({});
    expect(res1.status).toBe(200);
    expect(res1.body.qpayInvoiceId).toBe(`stub-qpay-${secondCallInvoiceId}`);

    // Override DB value with a sentinel to detect any unwanted second write
    await prisma.invoice.update({
      where: { id: secondCallInvoiceId },
      data: { qpayInvoiceId: 'sentinel-id-do-not-touch' },
    });

    // Second call — stub returns deterministic result; DB should NOT be updated again
    const res2 = await request(app)
      .post(`/api/invoices/${secondCallInvoiceId}/qr`)
      .set('Authorization', `Bearer ${parent.token}`)
      .send({});
    expect(res2.status).toBe(200);
    expect(res2.body.qpayInvoiceId).toBe(`stub-qpay-${secondCallInvoiceId}`);

    const db = await prisma.invoice.findUnique({
      where: { id: secondCallInvoiceId },
      select: { qpayInvoiceId: true },
    });
    expect(db?.qpayInvoiceId).toBe('sentinel-id-do-not-touch');
  });
});

describe('POST /api/invoices/:id/qr — 404 cases (combined-error)', () => {
  it('returns 404 with combined-error body for non-existent invoice id', async () => {
    const res = await request(app)
      .post('/api/invoices/00000000-0000-0000-0000-000000000001/qr')
      .set('Authorization', `Bearer ${parent.token}`)
      .send({});
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Invoice not found' });
  });

  it('returns 404 when PARENT does not own the invoice', async () => {
    // otherParent tries to get QR for an invoice belonging to parent (school1)
    const res = await request(app)
      .post(`/api/invoices/${pendingInvoiceId}/qr`)
      .set('Authorization', `Bearer ${otherParent.token}`)
      .send({});
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Invoice not found' });
  });

  it('returns 404 when SCHOOL_ADMIN does not own the school', async () => {
    // otherAdmin tries to get QR for an invoice in school1 (owned by schoolAdmin)
    const res = await request(app)
      .post(`/api/invoices/${pendingInvoiceId}/qr`)
      .set('Authorization', `Bearer ${otherAdmin.token}`)
      .send({});
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Invoice not found' });
  });

  it('returns 403 when caller is TEACHER (route-level guard — never reaches controller)', async () => {
    const res = await request(app)
      .post(`/api/invoices/${pendingInvoiceId}/qr`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({});
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ message: 'Forbidden: insufficient permissions' });
  });
});

describe('POST /api/invoices/:id/qr — 400 cases', () => {
  it('returns 400 for PAID invoice', async () => {
    const res = await request(app)
      .post(`/api/invoices/${paidInvoiceId}/qr`)
      .set('Authorization', `Bearer ${parent.token}`)
      .send({});
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Invoice already paid' });
  });

  it('returns 400 when school has no QPay configuration', async () => {
    // noConfigInvoiceId belongs to otherParent (school2, no qpayConfig)
    const res = await request(app)
      .post(`/api/invoices/${noConfigInvoiceId}/qr`)
      .set('Authorization', `Bearer ${otherParent.token}`)
      .send({});
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'School has no QPay configuration' });
  });

  it('returns 400 when school has QPay config but no callback secret', async () => {
    // noSecretInvoiceId belongs to parent (school3, qpayConfig set but qpayCallbackSecret null)
    const res = await request(app)
      .post(`/api/invoices/${noSecretInvoiceId}/qr`)
      .set('Authorization', `Bearer ${parent.token}`)
      .send({});
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'School has no QPay configuration' });
  });
});

describe('POST /api/invoices/:id/qr — auth', () => {
  it('returns 401 without token', async () => {
    const res = await request(app)
      .post(`/api/invoices/${pendingInvoiceId}/qr`)
      .send({});
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });
});
