export type PresignUploadArgs = {
  ownerId: string;
  mimeType: string;
  sizeBytes: number;
};

export type PresignUploadResult = {
  storageKey: string;
  uploadUrl: string;
  publicUrl: string;
  expiresInSeconds: number;
};

export interface StorageClient {
  presignUpload(args: PresignUploadArgs): Promise<PresignUploadResult>;
}
