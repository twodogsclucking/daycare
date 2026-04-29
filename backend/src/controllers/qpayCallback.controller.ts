import crypto from 'node:crypto';
import { Request, Response } from 'express';
import { Prisma } from '../generated/prisma/client';
import { prisma } from '../lib/prisma';
import type { QPayCallbackPayload } from '../types/qpay';

function isValidPayload(body: unknown): body is QPayCallbackPayload {
  if (body === null || typeof body !== 'object') return false;
  const b = body as Record<string, unknown>;
  return (
    typeof b['qpay_invoice_id'] === 'string' && b['qpay_invoice_id'].length > 0 &&
    typeof b['payment_id'] === 'string' && b['payment_id'].length > 0 &&
    typeof b['payment_status'] === 'string' && b['payment_status'].length > 0 &&
    typeof b['payment_amount'] === 'string' && b['payment_amount'].length > 0 &&
    typeof b['sender_invoice_no'] === 'string' && b['sender_invoice_no'].length > 0
  );
}

export async function handleQPayCallback(req: Request, res: Response): Promise<void> {
  // Step 1: signature header must be present
  const received = req.headers['x-qpay-signature'];
  if (!received || typeof received !== 'string' || received.length === 0) {
    console.log('QPAY_CB_NO_SIG');
    res.status(200).json({ ok: true });
    return;
  }

  // Step 2: body must arrive as a Buffer (express.raw middleware applied at route level)
  if (!Buffer.isBuffer(req.body)) {
    console.log('QPAY_CB_NOT_BUFFER');
    res.status(200).json({ ok: true });
    return;
  }

  const rawBody: Buffer = req.body;

  // Step 3: parse JSON manually
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody.toString('utf8'));
  } catch {
    console.log('QPAY_CB_JSON_PARSE');
    res.status(200).json({ ok: true });
    return;
  }

  // Step 4: validate payload shape
  if (!isValidPayload(parsed)) {
    console.log('QPAY_CB_BAD_BODY');
    res.status(200).json({ ok: true });
    return;
  }

  const body = parsed as QPayCallbackPayload;

  // Step 5: look up invoice
  const invoice = await prisma.invoice.findUnique({
    where: { id: body.sender_invoice_no },
    select: {
      id: true,
      amount: true,
      status: true,
      qpayInvoiceId: true,
      student: {
        select: {
          class: {
            select: {
              school: { select: { id: true, qpayCallbackSecret: true } },
            },
          },
        },
      },
    },
  });

  if (!invoice) {
    console.log('QPAY_CB_INVOICE_NOT_FOUND');
    res.status(200).json({ ok: true });
    return;
  }

  // Step 6: qpayInvoiceId must match
  if (invoice.qpayInvoiceId !== body.qpay_invoice_id) {
    console.log('QPAY_CB_INVOICE_ID_MISMATCH');
    res.status(200).json({ ok: true });
    return;
  }

  // Step 7: school must have a callback secret
  const secret = invoice.student.class.school.qpayCallbackSecret;
  if (!secret) {
    console.log('QPAY_CB_NO_SECRET');
    res.status(200).json({ ok: true });
    return;
  }

  // Step 8: HMAC verification against raw bytes
  const computed = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const computedBuf = Buffer.from(computed, 'hex');
  const receivedBuf = Buffer.from(received, 'hex');

  if (
    computedBuf.length !== receivedBuf.length ||
    !crypto.timingSafeEqual(computedBuf, receivedBuf)
  ) {
    console.log('QPAY_CB_BAD_SIG');
    res.status(200).json({ ok: true });
    return;
  }

  // Step 9: amount check
  let paymentAmount: Prisma.Decimal;
  try {
    paymentAmount = new Prisma.Decimal(body.payment_amount);
  } catch {
    console.log('QPAY_CB_AMOUNT_MISMATCH');
    res.status(200).json({ ok: true });
    return;
  }

  if (!paymentAmount.equals(invoice.amount)) {
    console.log('QPAY_CB_AMOUNT_MISMATCH');
    res.status(200).json({ ok: true });
    return;
  }

  // From here: signature-valid AND amount-correct.
  // Persist Payment audit row BEFORE any invoice update.
  try {
    await prisma.payment.create({
      data: {
        invoiceId: invoice.id,
        qpayInvoiceId: body.qpay_invoice_id,
        qpayPaymentId: body.payment_id,
        status: body.payment_status,
        amount: new Prisma.Decimal(body.payment_amount),
        signatureValid: true,
      },
    });
  } catch (err) {
    console.log('QPAY_CB_PAYMENT_PERSIST_FAILED');
    res.status(200).json({ ok: true });
    return;
  }

  // Non-PAID status: audit row is persisted, invoice stays unchanged
  if (body.payment_status !== 'PAID') {
    res.status(200).json({ ok: true });
    return;
  }

  // Already paid: idempotent no-op (second Payment row already persisted above)
  if (invoice.status === 'PAID') {
    console.log('QPAY_CB_ALREADY_PAID');
    res.status(200).json({ ok: true });
    return;
  }

  await prisma.invoice.update({
    where: { id: invoice.id },
    data: { status: 'PAID' },
  });

  console.log('QPAY_CB_MARKED_PAID');
  res.status(200).json({ ok: true });
}
