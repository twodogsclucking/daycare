import { Response } from 'express';
import { Prisma, InvoiceStatus } from '../generated/prisma/client';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth.middleware';
import { userTeachesStudent, userIsStudentParent, userOwnsSchool } from '../lib/ownership';
import { parsePageParam } from '../lib/pageParam';
import { parseQPayConfig } from '../lib/qpayConfig';
import { getQPayClient } from '../services/qpayClient';

export async function createInvoice(req: AuthRequest, res: Response): Promise<void> {
  const { studentId, amount } = req.body as { studentId?: unknown; amount?: unknown };

  if (!studentId || typeof studentId !== 'string') {
    res.status(400).json({ error: 'studentId is required' });
    return;
  }

  if (amount === undefined || amount === null) {
    res.status(400).json({ error: 'amount must be a positive number with up to 2 decimals' });
    return;
  }

  let decimalAmount: Prisma.Decimal;
  try {
    const amountStr = String(amount);
    const decimalPart = amountStr.includes('.') ? amountStr.split('.')[1] : '';
    if ((decimalPart ?? '').length > 2) {
      res.status(400).json({ error: 'amount must be a positive number with up to 2 decimals' });
      return;
    }
    decimalAmount = new Prisma.Decimal(amountStr);
    if (!decimalAmount.isFinite() || decimalAmount.lessThanOrEqualTo(0) || decimalAmount.greaterThan('99999999.99')) {
      res.status(400).json({ error: 'amount must be a positive number with up to 2 decimals' });
      return;
    }
  } catch {
    res.status(400).json({ error: 'amount must be a positive number with up to 2 decimals' });
    return;
  }

  // Single query: ownership check + school QPay data + student name for description
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: {
      name: true,
      class: {
        select: {
          school: {
            select: {
              superAdminId: true,
              qpayConfig: true,
              qpayCallbackSecret: true,
            },
          },
        },
      },
    },
  });

  if (!student || student.class.school.superAdminId !== req.user!.userId) {
    res.status(404).json({ error: 'Student not found' });
    return;
  }

  const invoice = await prisma.invoice.create({
    data: { studentId, amount: decimalAmount },
    select: { id: true, amount: true, status: true, qpayInvoiceId: true, studentId: true, createdAt: true, updatedAt: true },
  });

  // QPay branch — only when school has a valid config AND a callback secret
  const parsed = parseQPayConfig(student.class.school.qpayConfig);
  const callbackSecret = student.class.school.qpayCallbackSecret;

  if (parsed !== null && callbackSecret !== null) {
    try {
      const callbackUrl = process.env['QPAY_CALLBACK_URL'] ?? 'https://example.invalid/api/qpay/callback';
      const description = `Tuition — ${student.name}`;
      const qpayResult = await getQPayClient().createInvoice({
        config: parsed,
        invoiceId: invoice.id,
        amount: invoice.amount.toString(),
        description,
        callbackUrl,
      });
      const updated = await prisma.invoice.update({
        where: { id: invoice.id },
        data: { qpayInvoiceId: qpayResult.qpayInvoiceId },
        select: { id: true, amount: true, status: true, qpayInvoiceId: true, studentId: true, createdAt: true, updatedAt: true },
      });
      res.status(201).json({ invoice: { ...updated, qrImage: qpayResult.qrImage, qrText: qpayResult.qrText } });
      return;
    } catch (err) {
      console.error('[QPay] createInvoice failed, returning invoice without QR:', err);
      // fall through to no-QPay response
    }
  }

  res.status(201).json({ invoice });
}

export async function listInvoices(req: AuthRequest, res: Response): Promise<void> {
  const { userId, role } = req.user!;

  const rawStatus = req.query['status'];
  if (rawStatus !== undefined && rawStatus !== 'PENDING' && rawStatus !== 'PAID') {
    res.status(400).json({ error: 'status must be PENDING or PAID' });
    return;
  }
  const statusFilter = rawStatus as InvoiceStatus | undefined;

  const rawStudentId = req.query['studentId'];
  const studentIdFilter = typeof rawStudentId === 'string' ? rawStudentId : undefined;

  const limit = parsePageParam(req.query['limit'], 50, 100);
  const offset = parsePageParam(req.query['offset'], 0, Number.MAX_SAFE_INTEGER);

  let roleWhere: object;
  if (role === 'SCHOOL_ADMIN') {
    roleWhere = { student: { class: { school: { superAdminId: userId } } } };
  } else if (role === 'TEACHER') {
    roleWhere = { student: { class: { teacherId: userId } } };
  } else {
    // PARENT
    roleWhere = { student: { parentId: userId } };
  }

  const invoices = await prisma.invoice.findMany({
    where: {
      ...roleWhere,
      ...(statusFilter !== undefined && { status: statusFilter }),
      ...(studentIdFilter !== undefined && { studentId: studentIdFilter }),
    },
    orderBy: { createdAt: 'desc' },
    skip: offset,
    take: limit,
    select: {
      id: true,
      amount: true,
      status: true,
      qpayInvoiceId: true,
      studentId: true,
      createdAt: true,
      updatedAt: true,
      student: { select: { id: true, name: true, classId: true } },
    },
  });

  res.json({ invoices });
}

export async function getInvoice(req: AuthRequest, res: Response): Promise<void> {
  const { userId, role } = req.user!;
  const invoiceId = req.params['id'] as string;

  const inv = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      student: {
        select: {
          id: true,
          name: true,
          classId: true,
          parentId: true,
          class: { select: { teacherId: true, school: { select: { superAdminId: true } } } },
        },
      },
    },
  });

  if (!inv) {
    res.status(404).json({ error: 'Invoice not found' });
    return;
  }

  const authorized =
    (role === 'SCHOOL_ADMIN' && inv.student.class.school.superAdminId === userId) ||
    (role === 'TEACHER' && inv.student.class.teacherId === userId) ||
    (role === 'PARENT' && inv.student.parentId === userId);

  if (!authorized) {
    res.status(404).json({ error: 'Invoice not found' });
    return;
  }

  const { student, ...rest } = inv;
  const { class: _cls, parentId: _pid, ...studentOut } = student;
  res.status(200).json({ invoice: { ...rest, student: studentOut } });
}

export async function markInvoicePaid(req: AuthRequest, res: Response): Promise<void> {
  const { userId } = req.user!;
  const invoiceId = req.params['id'] as string;

  const inv = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    select: {
      id: true,
      status: true,
      student: { select: { class: { select: { school: { select: { superAdminId: true } } } } } },
    },
  });

  if (!inv) {
    res.status(404).json({ error: 'Invoice not found' });
    return;
  }

  if (inv.student.class.school.superAdminId !== userId) {
    res.status(404).json({ error: 'Invoice not found' });
    return;
  }

  if (inv.status === InvoiceStatus.PAID) {
    const existing = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      select: { id: true, amount: true, status: true, qpayInvoiceId: true, studentId: true, createdAt: true, updatedAt: true },
    });
    res.status(200).json({ invoice: existing });
    return;
  }

  const updated = await prisma.invoice.update({
    where: { id: invoiceId },
    data: { status: InvoiceStatus.PAID },
    select: { id: true, amount: true, status: true, qpayInvoiceId: true, studentId: true, createdAt: true, updatedAt: true },
  });

  res.status(200).json({ invoice: updated });
}

export async function getInvoiceQr(req: AuthRequest, res: Response): Promise<void> {
  const invoiceId = req.params['id'] as string;
  const { userId, role } = req.user!;

  const inv = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    select: {
      id: true,
      amount: true,
      status: true,
      qpayInvoiceId: true,
      studentId: true,
      student: {
        select: {
          name: true,
          parentId: true,
          class: {
            select: {
              teacherId: true,
              school: {
                select: {
                  id: true,
                  superAdminId: true,
                  qpayConfig: true,
                  qpayCallbackSecret: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (
    !inv ||
    (role === 'PARENT' && inv.student.parentId !== userId) ||
    (role === 'SCHOOL_ADMIN' && inv.student.class.school.superAdminId !== userId)
  ) {
    res.status(404).json({ error: 'Invoice not found' });
    return;
  }

  if (inv.status === InvoiceStatus.PAID) {
    res.status(400).json({ error: 'Invoice already paid' });
    return;
  }

  const parsed = parseQPayConfig(inv.student.class.school.qpayConfig);
  if (parsed === null || inv.student.class.school.qpayCallbackSecret === null) {
    res.status(400).json({ error: 'School has no QPay configuration' });
    return;
  }

  let qpayResult;
  try {
    const callbackUrl = process.env['QPAY_CALLBACK_URL'] ?? 'https://example.invalid/api/qpay/callback';
    const description = `Tuition — ${inv.student.name}`;
    qpayResult = await getQPayClient().createInvoice({
      config: parsed,
      invoiceId: inv.id,
      amount: inv.amount.toString(),
      description,
      callbackUrl,
    });
  } catch (err) {
    console.error('[QPay] getInvoiceQr failed:', err);
    res.status(502).json({ error: 'QPay service unavailable' });
    return;
  }

  if (inv.qpayInvoiceId === null) {
    await prisma.invoice.update({
      where: { id: inv.id },
      data: { qpayInvoiceId: qpayResult.qpayInvoiceId },
      select: { id: true },
    });
  }

  res.status(200).json({
    qrImage: qpayResult.qrImage,
    qrText: qpayResult.qrText,
    qpayInvoiceId: qpayResult.qpayInvoiceId,
  });
}

export async function listSchoolInvoices(req: AuthRequest, res: Response): Promise<void> {
  const schoolId = req.params['id'] as string;
  const { userId } = req.user!;

  const owns = await userOwnsSchool(userId, schoolId);
  if (!owns) {
    res.status(404).json({ error: 'School not found' });
    return;
  }

  const rawStatus = req.query['status'];
  if (rawStatus !== undefined && rawStatus !== 'PENDING' && rawStatus !== 'PAID') {
    res.status(400).json({ error: 'invalid status' });
    return;
  }
  const statusFilter = rawStatus as InvoiceStatus | undefined;

  const page = Math.max(1, parsePageParam(req.query['page'], 1, 10000));
  const pageSize = Math.max(1, parsePageParam(req.query['pageSize'], 20, 100));
  const skip = (page - 1) * pageSize;

  const where = {
    student: { class: { schoolId } },
    ...(statusFilter !== undefined && { status: statusFilter }),
  };

  const [items, total] = await Promise.all([
    prisma.invoice.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
      select: {
        id: true,
        amount: true,
        status: true,
        qpayInvoiceId: true,
        studentId: true,
        student: { select: { id: true, name: true } },
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.invoice.count({ where }),
  ]);

  res.json({ items, page, pageSize, total });
}

export async function listInvoicePayments(req: AuthRequest, res: Response): Promise<void> {
  const invoiceId = req.params['id'] as string;
  const { userId } = req.user!;

  const inv = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    select: {
      student: { select: { class: { select: { school: { select: { superAdminId: true } } } } } },
      payments: {
        orderBy: { receivedAt: 'desc' },
        select: {
          id: true,
          qpayInvoiceId: true,
          qpayPaymentId: true,
          status: true,
          amount: true,
          receivedAt: true,
          signatureValid: true,
        },
      },
    },
  });

  if (!inv || inv.student.class.school.superAdminId !== userId) {
    res.status(404).json({ error: 'Invoice not found' });
    return;
  }

  res.json({ items: inv.payments });
}

export async function deleteInvoice(req: AuthRequest, res: Response): Promise<void> {
  const { userId } = req.user!;
  const invoiceId = req.params['id'] as string;

  const inv = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    select: {
      id: true,
      status: true,
      student: { select: { class: { select: { school: { select: { superAdminId: true } } } } } },
    },
  });

  if (!inv) {
    res.status(404).json({ error: 'Invoice not found' });
    return;
  }

  if (inv.student.class.school.superAdminId !== userId) {
    res.status(404).json({ error: 'Invoice not found' });
    return;
  }

  if (inv.status === InvoiceStatus.PAID) {
    res.status(400).json({ error: 'Cannot delete a paid invoice' });
    return;
  }

  await prisma.invoice.delete({ where: { id: invoiceId } });
  res.status(204).send();
}
