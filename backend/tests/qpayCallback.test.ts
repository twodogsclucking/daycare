import crypto from 'node:crypto';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app';
import { prisma } from '../src/lib/prisma';

// ─── Test-local helpers ───────────────────────────────────────────────────────

function sign(rawBuffer: Buffer, secret: string): string {
  return crypto.createHmac('sha256', secret).update(rawBuffer).digest('hex');
}

// Sends body as raw UTF-8 string. HMAC is computed over the same bytes.
// Supertest serialises Buffer args with JSON Content-Type, so we send a string
// and let express.raw capture it as Buffer on the server side.
function postCallback(body: object, signature: string | null) {
  const json = JSON.stringify(body);
  const req = request(app)
    .post('/api/qpay/callback')
    .set('Content-Type', 'application/json');
  if (signature !== null) req.set('X-QPay-Signature', signature);
  return req.send(json);
}

// ─── Fixtures ────────────────────────────────────────────────────────────────

const suffix = crypto.randomBytes(6).toString('hex');
const FAKE_HASH = '$2a$04$testhashfortestingpurposesonly.XXXXXXXXXXXXXXXXXXXXXX';

let testSchoolId: string;
let testInvoiceId: string;
let testQpayInvoiceId: string;
let testCallbackSecret: string;
let testAmount: string;

// User ids for cleanup
let superAdminId: string;
let teacherId: string;
let parentId: string;
let studentId: string;
let classId: string;

beforeAll(async () => {
  testCallbackSecret = crypto.randomBytes(32).toString('hex');
  testAmount = '50000.00';

  // Create users
  const superAdmin = await prisma.user.create({
    data: { email: `test-sa-${suffix}@test.invalid`, passwordHash: FAKE_HASH, role: 'SUPER_ADMIN' },
  });
  superAdminId = superAdmin.id;

  const teacher = await prisma.user.create({
    data: { email: `test-teacher-${suffix}@test.invalid`, passwordHash: FAKE_HASH, role: 'TEACHER' },
  });
  teacherId = teacher.id;

  const parent = await prisma.user.create({
    data: { email: `test-parent-${suffix}@test.invalid`, passwordHash: FAKE_HASH, role: 'PARENT' },
  });
  parentId = parent.id;

  // Create school with known callback secret
  const school = await prisma.school.create({
    data: {
      name: `Test School ${suffix}`,
      superAdminId: superAdmin.id,
      qpayConfig: { username: 'test_user', password: 'test_pass', invoiceCode: 'TEST_INV' },
      qpayCallbackSecret: testCallbackSecret,
    },
  });
  testSchoolId = school.id;

  // Create class and student
  const cls = await prisma.class.create({
    data: { name: `Test Class ${suffix}`, schoolId: school.id, teacherId: teacher.id },
  });
  classId = cls.id;

  const student = await prisma.student.create({
    data: { name: `Test Student ${suffix}`, classId: cls.id, parentId: parent.id },
  });
  studentId = student.id;

  // Create PENDING invoice with a known qpayInvoiceId
  const invoice = await prisma.invoice.create({
    data: { studentId: student.id, amount: testAmount, status: 'PENDING' },
  });
  testInvoiceId = invoice.id;
  testQpayInvoiceId = `stub-qpay-${invoice.id}`;

  // Persist the qpayInvoiceId on the invoice (mirrors what createInvoice does)
  await prisma.invoice.update({
    where: { id: invoice.id },
    data: { qpayInvoiceId: testQpayInvoiceId },
  });
});

afterAll(async () => {
  await prisma.payment.deleteMany({ where: { invoiceId: testInvoiceId } });
  await prisma.invoice.delete({ where: { id: testInvoiceId } });
  await prisma.student.delete({ where: { id: studentId } });
  await prisma.class.delete({ where: { id: classId } });
  await prisma.school.delete({ where: { id: testSchoolId } });
  await prisma.user.deleteMany({ where: { id: { in: [superAdminId, teacherId, parentId] } } });
  await prisma.$disconnect();
});

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('POST /api/qpay/callback', () => {
  it('returns 200 and logs NO_SIG when X-QPay-Signature header is absent', async () => {
    const res = await postCallback({ test: 'no-sig' }, null);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('returns 200 and logs JSON_PARSE when body is not valid JSON', async () => {
    const res = await request(app)
      .post('/api/qpay/callback')
      .set('Content-Type', 'application/json')
      .set('X-QPay-Signature', 'aabbcc')
      .send(Buffer.from('not-json-at-all'));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('returns 200 and logs BAD_BODY when JSON parses but required fields are missing', async () => {
    const body = {};
    const raw = Buffer.from(JSON.stringify(body));
    const sig = sign(raw, testCallbackSecret);
    const res = await request(app)
      .post('/api/qpay/callback')
      .set('Content-Type', 'application/json')
      .set('X-QPay-Signature', sig)
      .send(raw);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('returns 200 for sender_invoice_no that does not exist', async () => {
    const body = {
      qpay_invoice_id: testQpayInvoiceId,
      payment_id: 'pay-test-1',
      payment_status: 'PAID',
      payment_amount: testAmount,
      sender_invoice_no: 'does-not-exist',
    };
    const raw = Buffer.from(JSON.stringify(body));
    const sig = sign(raw, testCallbackSecret);
    const res = await postCallback(body, sig);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('returns 200 and does NOT persist Payment when qpay_invoice_id mismatches', async () => {
    const body = {
      qpay_invoice_id: 'wrong-qpay-id',
      payment_id: 'pay-test-2',
      payment_status: 'PAID',
      payment_amount: testAmount,
      sender_invoice_no: testInvoiceId,
    };
    const raw = Buffer.from(JSON.stringify(body));
    const sig = sign(raw, testCallbackSecret);
    const res = await postCallback(body, sig);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
    const rows = await prisma.payment.findMany({ where: { invoiceId: testInvoiceId } });
    expect(rows).toHaveLength(0);
  });

  it('returns 200 and does NOT persist Payment when signature is computed with wrong key', async () => {
    const body = {
      qpay_invoice_id: testQpayInvoiceId,
      payment_id: 'pay-test-3',
      payment_status: 'PAID',
      payment_amount: testAmount,
      sender_invoice_no: testInvoiceId,
    };
    const raw = Buffer.from(JSON.stringify(body));
    const sig = sign(raw, 'wrong-key');
    const res = await postCallback(body, sig);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
    const rows = await prisma.payment.findMany({ where: { invoiceId: testInvoiceId } });
    expect(rows).toHaveLength(0);
  });

  it('returns 200 and does NOT persist Payment when payment_amount mismatches', async () => {
    const body = {
      qpay_invoice_id: testQpayInvoiceId,
      payment_id: 'pay-test-4',
      payment_status: 'PAID',
      payment_amount: '99.99',
      sender_invoice_no: testInvoiceId,
    };
    const raw = Buffer.from(JSON.stringify(body));
    const sig = sign(raw, testCallbackSecret);
    const res = await postCallback(body, sig);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
    const rows = await prisma.payment.findMany({ where: { invoiceId: testInvoiceId } });
    expect(rows).toHaveLength(0);
  });

  it('persists a Payment row with status FAILED and does NOT mark invoice PAID', async () => {
    const body = {
      qpay_invoice_id: testQpayInvoiceId,
      payment_id: 'pay-test-5',
      payment_status: 'FAILED',
      payment_amount: testAmount,
      sender_invoice_no: testInvoiceId,
    };
    const raw = Buffer.from(JSON.stringify(body));
    const sig = sign(raw, testCallbackSecret);
    const res = await postCallback(body, sig);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });

    const rows = await prisma.payment.findMany({ where: { invoiceId: testInvoiceId } });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.status).toBe('FAILED');

    const inv = await prisma.invoice.findUnique({ where: { id: testInvoiceId } });
    expect(inv!.status).toBe('PENDING');

    // Clean up for subsequent tests
    await prisma.payment.deleteMany({ where: { invoiceId: testInvoiceId } });
  });

  it('persists a Payment row AND marks invoice PAID on happy path', async () => {
    // Reset invoice to PENDING and clear any Payment rows
    await prisma.invoice.update({ where: { id: testInvoiceId }, data: { status: 'PENDING' } });
    await prisma.payment.deleteMany({ where: { invoiceId: testInvoiceId } });

    const body = {
      qpay_invoice_id: testQpayInvoiceId,
      payment_id: 'pay-test-6',
      payment_status: 'PAID',
      payment_amount: testAmount,
      sender_invoice_no: testInvoiceId,
    };
    const raw = Buffer.from(JSON.stringify(body));
    const sig = sign(raw, testCallbackSecret);
    const res = await postCallback(body, sig);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });

    const rows = await prisma.payment.findMany({ where: { invoiceId: testInvoiceId } });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.status).toBe('PAID');
    expect(rows[0]!.signatureValid).toBe(true);

    const inv = await prisma.invoice.findUnique({ where: { id: testInvoiceId } });
    expect(inv!.status).toBe('PAID');
  });

  // NOTE: This test is intentionally coupled to the previous test — it asserts on the
  // state (invoice PAID, 1 Payment row) that the previous test produced.
  it('is idempotent — second PAID callback persists a second Payment row but does not re-update invoice', async () => {
    const invBefore = await prisma.invoice.findUnique({ where: { id: testInvoiceId } });
    expect(invBefore!.status).toBe('PAID');
    const updatedAtBefore = invBefore!.updatedAt;

    const body = {
      qpay_invoice_id: testQpayInvoiceId,
      payment_id: 'pay-test-6',   // same payment_id as the previous test (retry scenario)
      payment_status: 'PAID',
      payment_amount: testAmount,
      sender_invoice_no: testInvoiceId,
    };
    const raw = Buffer.from(JSON.stringify(body));
    const sig = sign(raw, testCallbackSecret);
    const res = await postCallback(body, sig);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });

    const rows = await prisma.payment.findMany({ where: { invoiceId: testInvoiceId } });
    expect(rows).toHaveLength(2);   // two audit rows, one per callback

    const invAfter = await prisma.invoice.findUnique({ where: { id: testInvoiceId } });
    expect(invAfter!.status).toBe('PAID');
    expect(invAfter!.updatedAt.getTime()).toBe(updatedAtBefore.getTime());  // not re-updated
  });
});
