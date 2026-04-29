import crypto from 'node:crypto';
import { Response } from 'express';
import { Prisma } from '../generated/prisma/client';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth.middleware';
import { parseQPayConfig } from '../lib/qpayConfig';

function maskedConfigResponse(
  configured: boolean,
  username: string | null,
  invoiceCode: string | null,
  callbackSecretConfigured: boolean,
  callbackSecret?: string | null,
) {
  const body: Record<string, unknown> = {
    configured,
    username,
    invoiceCode,
    passwordMasked: configured ? '***' : null,
    callbackSecretConfigured,
  };
  if (callbackSecret !== undefined) {
    body['callbackSecret'] = callbackSecret;
  }
  return body;
}

export async function getQPayConfig(req: AuthRequest, res: Response): Promise<void> {
  const schoolId = req.params['id'] as string;

  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    select: { id: true, superAdminId: true, qpayConfig: true, qpayCallbackSecret: true },
  });

  if (!school || school.superAdminId !== req.user!.userId) {
    res.status(404).json({ error: 'School not found' });
    return;
  }

  const parsed = parseQPayConfig(school.qpayConfig);
  res.status(200).json(maskedConfigResponse(
    parsed !== null,
    parsed?.username ?? null,
    parsed?.invoiceCode ?? null,
    school.qpayCallbackSecret !== null,
  ));
}

export async function setQPayConfig(req: AuthRequest, res: Response): Promise<void> {
  const schoolId = req.params['id'] as string;
  const { username, password, invoiceCode } = req.body as {
    username?: unknown;
    password?: unknown;
    invoiceCode?: unknown;
  };

  if (
    !username || typeof username !== 'string' || username.trim().length === 0 ||
    !password || typeof password !== 'string' || password.trim().length === 0 ||
    !invoiceCode || typeof invoiceCode !== 'string' || invoiceCode.trim().length === 0
  ) {
    res.status(400).json({ error: 'username, password, and invoiceCode are required' });
    return;
  }

  const trimmedUsername = username.trim();
  const trimmedInvoiceCode = invoiceCode.trim();
  const trimmedPassword = password.trim();

  if (trimmedUsername.length > 100 || trimmedInvoiceCode.length > 100) {
    res.status(400).json({ error: 'username and invoiceCode must be 1-100 characters' });
    return;
  }
  if (trimmedPassword.length > 500) {
    res.status(400).json({ error: 'password must be 1-500 characters' });
    return;
  }

  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    select: { id: true, superAdminId: true, qpayCallbackSecret: true },
  });

  if (!school || school.superAdminId !== req.user!.userId) {
    res.status(404).json({ error: 'School not found' });
    return;
  }

  const isNewSecret = school.qpayCallbackSecret === null;
  const newSecret = isNewSecret ? crypto.randomBytes(32).toString('hex') : null;
  const secretToStore = school.qpayCallbackSecret ?? newSecret!;

  if (isNewSecret) {
    console.log(`[QPay] New callback secret generated for school ${schoolId}`);
  } else {
    console.log(`[QPay] Existing callback secret preserved for school ${schoolId}`);
  }

  await prisma.school.update({
    where: { id: schoolId },
    data: {
      qpayConfig: { username: trimmedUsername, password: trimmedPassword, invoiceCode: trimmedInvoiceCode },
      qpayCallbackSecret: secretToStore,
    },
  });

  res.status(200).json(maskedConfigResponse(
    true,
    trimmedUsername,
    trimmedInvoiceCode,
    true,
    isNewSecret ? newSecret : null,
  ));
}

export async function clearQPayConfig(req: AuthRequest, res: Response): Promise<void> {
  const schoolId = req.params['id'] as string;

  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    select: { id: true, superAdminId: true },
  });

  if (!school || school.superAdminId !== req.user!.userId) {
    res.status(404).json({ error: 'School not found' });
    return;
  }

  await prisma.school.update({
    where: { id: schoolId },
    data: { qpayConfig: Prisma.DbNull, qpayCallbackSecret: null },
  });

  res.status(200).json({ configured: false, callbackSecretConfigured: false });
}
