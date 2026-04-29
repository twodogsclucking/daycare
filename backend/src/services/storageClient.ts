// Env vars used by this module:
//   STORAGE_MODE — 'stub' (default) or 'real'. Dev/test/smoke always run with 'stub'.
//   STORAGE_BUCKET, STORAGE_REGION, STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY — used by 'real' only.

import crypto from 'node:crypto';
import type { StorageClient, PresignUploadArgs, PresignUploadResult } from '../types/storage';

class StorageStubClient implements StorageClient {
  async presignUpload(args: PresignUploadArgs): Promise<PresignUploadResult> {
    const storageKey = `uploads/${args.ownerId}/${crypto.randomBytes(12).toString('hex')}`;
    return {
      storageKey,
      uploadUrl: `https://stub-storage.local/PUT/${storageKey}`,
      publicUrl: `https://stub-storage.local/GET/${storageKey}`,
      expiresInSeconds: 900,
    };
  }
}

class StorageRealClient implements StorageClient {
  async presignUpload(_args: PresignUploadArgs): Promise<PresignUploadResult> {
    throw new Error('StorageRealClient.presignUpload not implemented — unblocked by R2/S3 credential acquisition');
  }
}

export function getStorageClient(): StorageClient {
  const mode = process.env['STORAGE_MODE'] ?? 'stub';
  if (mode === 'stub') return new StorageStubClient();
  if (mode === 'real') return new StorageRealClient();
  throw new Error(`Invalid STORAGE_MODE: ${mode}. Must be 'real' or 'stub'.`);
}
