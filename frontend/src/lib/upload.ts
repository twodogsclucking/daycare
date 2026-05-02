import { api } from "@/lib/api";

export async function uploadFile(
  file: File,
  token: string,
): Promise<{ uploadId: string; publicUrl: string }> {
  if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type)) {
    throw new Error("File type must be JPEG, PNG, WebP, or PDF");
  }
  if (file.size <= 0) {
    throw new Error("File is empty");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("File must be 10 MB or smaller");
  }

  const { upload } = await api.post<{
    upload: { id: string; uploadUrl: string; publicUrl: string };
  }>("/uploads/presign", { mimeType: file.type, sizeBytes: file.size }, token);

  if (!upload.uploadUrl.startsWith("https://stub-storage.local/")) {
    const res = await fetch(upload.uploadUrl, {
      method: "PUT",
      body: file,
      headers: { "Content-Type": file.type },
    });
    if (!res.ok) {
      throw new Error("Upload to storage failed");
    }
  }

  await api.post("/uploads/" + upload.id + "/complete", {}, token);

  return { uploadId: upload.id, publicUrl: upload.publicUrl };
}
