import { Response } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middleware/auth.middleware';
import { parsePageParam } from '../lib/pageParam';
import { getStorageClient } from '../services/storageClient';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const;

export async function presignUpload(req: AuthRequest, res: Response): Promise<void> {
  const { mimeType, sizeBytes } = req.body as { mimeType?: unknown; sizeBytes?: unknown };

  if (!mimeType || typeof mimeType !== 'string') {
    res.status(400).json({ error: 'mimeType is required' });
    return;
  }

  if (!(ALLOWED_MIME_TYPES as readonly string[]).includes(mimeType)) {
    res.status(400).json({ error: 'mimeType must be one of: image/jpeg, image/png, image/webp, application/pdf' });
    return;
  }

  if (
    typeof sizeBytes !== 'number' ||
    !Number.isFinite(sizeBytes) ||
    !Number.isInteger(sizeBytes) ||
    sizeBytes <= 0
  ) {
    res.status(400).json({ error: 'sizeBytes must be a positive integer' });
    return;
  }

  if (sizeBytes > MAX_UPLOAD_BYTES) {
    res.status(400).json({ error: 'sizeBytes exceeds 10 MB maximum' });
    return;
  }

  const ownerId = req.user!.userId;
  const result = await getStorageClient().presignUpload({ ownerId, mimeType, sizeBytes });

  const upload = await prisma.upload.create({
    data: { ownerId, storageKey: result.storageKey, mimeType, sizeBytes, status: 'PENDING' },
    select: { id: true, storageKey: true, mimeType: true, sizeBytes: true, status: true, createdAt: true },
  });

  res.status(201).json({
    upload: {
      ...upload,
      uploadUrl: result.uploadUrl,
      publicUrl: result.publicUrl,
      expiresInSeconds: result.expiresInSeconds,
    },
  });
}

export async function completeUpload(req: AuthRequest, res: Response): Promise<void> {
  const uploadId = req.params['id'] as string;
  const { userId } = req.user!;

  const upload = await prisma.upload.findUnique({
    where: { id: uploadId },
    select: { id: true, ownerId: true, status: true, storageKey: true, mimeType: true, sizeBytes: true, completedAt: true },
  });

  if (!upload || upload.ownerId !== userId) {
    res.status(404).json({ error: 'Upload not found' });
    return;
  }

  if (upload.status === 'COMPLETED') {
    res.status(400).json({ error: 'Upload already completed' });
    return;
  }

  const updated = await prisma.upload.update({
    where: { id: uploadId },
    data: { status: 'COMPLETED', completedAt: new Date() },
    select: { id: true, storageKey: true, status: true, mimeType: true, sizeBytes: true, completedAt: true },
  });

  res.status(200).json({ upload: updated });
}

export async function getUpload(req: AuthRequest, res: Response): Promise<void> {
  const uploadId = req.params['id'] as string;
  const { userId } = req.user!;

  const upload = await prisma.upload.findUnique({
    where: { id: uploadId },
    select: { id: true, ownerId: true, storageKey: true, status: true, mimeType: true, sizeBytes: true, createdAt: true, completedAt: true },
  });

  if (!upload || upload.ownerId !== userId) {
    res.status(404).json({ error: 'Upload not found' });
    return;
  }

  const { ownerId: _ownerId, ...out } = upload;
  res.status(200).json({ upload: out });
}

export async function listUploads(req: AuthRequest, res: Response): Promise<void> {
  const { userId } = req.user!;

  const limit = parsePageParam(req.query['limit'], 50, 100);
  const offset = parsePageParam(req.query['offset'], 0, Number.MAX_SAFE_INTEGER);

  const uploads = await prisma.upload.findMany({
    where: { ownerId: userId },
    orderBy: { createdAt: 'desc' },
    skip: offset,
    take: limit,
    select: { id: true, storageKey: true, status: true, mimeType: true, sizeBytes: true, createdAt: true, completedAt: true },
  });

  res.json({ items: uploads });
}
