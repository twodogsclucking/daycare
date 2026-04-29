import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';

// ─── Fixtures ────────────────────────────────────────────────────────────────

const suffix = crypto.randomBytes(6).toString('hex');
const FAKE_HASH = '$2a$04$testhashfortestingpurposesonly.XXXXXXXXXXXXXXXXXXXXXX';

let adminId: string;
let otherAdminId: string;
let teacherId: string;
let parentId: string;
let schoolId: string;
let otherSchoolId: string;
let classId: string;
let studentId: string;
let invoiceWithPaymentsId: string;
let invoiceNoPaymentsId: string;
let paymentAId: string;
let paymentBId: string;

let adminToken: string;
let otherAdminToken: string;
let teacherToken: string;
let parentToken: string;

beforeAll(async () => {
  const secret = process.env['JWT_SECRET']!;

  const admin = await prisma.user.create({
    data: { email: `ip-admin-${suffix}@test.invalid`, passwordHash: FAKE_HASH, role: 'SCHOOL_ADMIN' },
  });
  adminId = admin.id;

  const otherAdmin = await prisma.user.create({
    data: { email: `ip-other-${suffix}@test.invalid`, passwordHash: FAKE_HASH, role: 'SCHOOL_ADMIN' },
  });
  otherAdminId = otherAdmin.id;

  const teacher = await prisma.user.create({
    data: { email: `ip-teacher-${suffix}@test.invalid`, passwordHash: FAKE_HASH, role: 'TEACHER' },
  });
  teacherId = teacher.id;

  const parent = await prisma.user.create({
    data: { email: `ip-parent-${suffix}@test.invalid`, passwordHash: FAKE_HASH, role: 'PARENT' },
  });
  parentId = parent.id;

  const school = await prisma.school.create({
    data: { name: `IP School ${suffix}`, superAdminId: admin.id },
  });
  schoolId = school.id;

  const otherSchool = await prisma.school.create({
    data: { name: `IP Other School ${suffix}`, superAdminId: otherAdmin.id },
  });
  otherSchoolId = otherSchool.id;

  const cls = await prisma.class.create({
    data: { name: `IP Class ${suffix}`, schoolId: school.id, teacherId: teacher.id },
  });
  classId = cls.id;

  const student = await prisma.student.create({
    data: { name: `IP Student ${suffix}`, classId: cls.id, parentId: parent.id },
  });
  studentId = student.id;

  // Invoice with 2 payments (one signatureValid: true, one false)
  const invWithPayments = await prisma.invoice.create({
    data: { studentId: student.id, amount: '60000.00', status: 'PAID' },
  });
  invoiceWithPaymentsId = invWithPayments.id;

  // Older payment (receivedAt earlier → should be second in desc order)
  const paymentB = await prisma.payment.create({
    data: {
      invoiceId: invWithPayments.id,
      qpayInvoiceId: `stub-qpay-${invWithPayments.id}`,
      qpayPaymentId: `pay-b-${suffix}`,
      status: 'PAID',
      amount: '60000.00',
      signatureValid: false,
      receivedAt: new Date(Date.now() - 2000),
    },
  });
  paymentBId = paymentB.id;

  // Newer payment (receivedAt later → should be first in desc order)
  const paymentA = await prisma.payment.create({
    data: {
      invoiceId: invWithPayments.id,
      qpayInvoiceId: `stub-qpay-${invWithPayments.id}`,
      qpayPaymentId: `pay-a-${suffix}`,
      status: 'PAID',
      amount: '60000.00',
      signatureValid: true,
      receivedAt: new Date(Date.now() - 1000),
    },
  });
  paymentAId = paymentA.id;

  // Invoice with zero payments
  const invNoPayments = await prisma.invoice.create({
    data: { studentId: student.id, amount: '30000.00', status: 'PENDING' },
  });
  invoiceNoPaymentsId = invNoPayments.id;

  adminToken = jwt.sign({ userId: adminId, role: 'SCHOOL_ADMIN' }, secret);
  otherAdminToken = jwt.sign({ userId: otherAdminId, role: 'SCHOOL_ADMIN' }, secret);
  teacherToken = jwt.sign({ userId: teacherId, role: 'TEACHER' }, secret);
  parentToken = jwt.sign({ userId: parentId, role: 'PARENT' }, secret);
});

afterAll(async () => {
  await prisma.payment.deleteMany({ where: { id: { in: [paymentAId, paymentBId] } } });
  await prisma.invoice.deleteMany({ where: { id: { in: [invoiceWithPaymentsId, invoiceNoPaymentsId] } } });
  await prisma.student.delete({ where: { id: studentId } });
  await prisma.class.delete({ where: { id: classId } });
  await prisma.school.deleteMany({ where: { id: { in: [schoolId, otherSchoolId] } } });
  await prisma.user.deleteMany({ where: { id: { in: [adminId, otherAdminId, teacherId, parentId] } } });
  await prisma.$disconnect();
});

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('GET /api/invoices/:id/payments', () => {
  it('returns 401 when no auth header is provided', async () => {
    const res = await request(app).get(`/api/invoices/${invoiceWithPaymentsId}/payments`);
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when authenticated as TEACHER', async () => {
    const res = await request(app)
      .get(`/api/invoices/${invoiceWithPaymentsId}/payments`)
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(res.status).toBe(403);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 403 when authenticated as PARENT', async () => {
    const res = await request(app)
      .get(`/api/invoices/${invoiceWithPaymentsId}/payments`)
      .set('Authorization', `Bearer ${parentToken}`);
    expect(res.status).toBe(403);
    expect(res.body).toHaveProperty('message');
  });

  it('returns 404 when invoice does not exist', async () => {
    const res = await request(app)
      .get('/api/invoices/nonexistent-invoice-id/payments')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Invoice not found' });
  });

  it('returns 404 when SCHOOL_ADMIN does not own the invoice school (existence leak check)', async () => {
    const res = await request(app)
      .get(`/api/invoices/${invoiceWithPaymentsId}/payments`)
      .set('Authorization', `Bearer ${otherAdminToken}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Invoice not found' });
  });

  it('returns 200 with 2 payment rows ordered receivedAt desc, correct fields, both signatureValid values', async () => {
    const res = await request(app)
      .get(`/api/invoices/${invoiceWithPaymentsId}/payments`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(2);

    const [first, second] = res.body.items as Array<Record<string, unknown>>;

    // Ordered receivedAt desc — first item is newer
    expect(new Date(first!['receivedAt'] as string).getTime()).toBeGreaterThanOrEqual(
      new Date(second!['receivedAt'] as string).getTime(),
    );

    // First item is paymentA (newer, signatureValid: true)
    expect(first!['signatureValid']).toBe(true);
    // Second item is paymentB (older, signatureValid: false)
    expect(second!['signatureValid']).toBe(false);

    // Exact field set — no extra fields exposed
    const allowedFields = new Set(['id', 'qpayInvoiceId', 'qpayPaymentId', 'status', 'amount', 'receivedAt', 'signatureValid']);
    for (const item of res.body.items as Array<Record<string, unknown>>) {
      expect(Object.keys(item).every(k => allowedFields.has(k))).toBe(true);
      expect(typeof item['amount']).toBe('string'); // Decimal serialises as string
    }
  });

  it('returns 200 with empty items array when invoice has no payments', async () => {
    const res = await request(app)
      .get(`/api/invoices/${invoiceNoPaymentsId}/payments`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [] });
  });
});
