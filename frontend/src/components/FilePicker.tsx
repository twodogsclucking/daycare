"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import { uploadFile } from "@/lib/upload";

interface FilePickerProps {
  token: string;
  onUploaded: (publicUrl: string) => void;
  disabled?: boolean;
  label?: string;
}

export function FilePicker({
  token,
  onUploaded,
  disabled = false,
  label = "Attach image (optional)",
}: FilePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setPublicUrl(null);
    setFileName(null);
    try {
      const result = await uploadFile(file, token);
      setPublicUrl(result.publicUrl);
      setFileName(file.type === "application/pdf" ? file.name : null);
      onUploaded(result.publicUrl);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
      if (inputRef.current) inputRef.current.value = "";
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <Label htmlFor="file-picker">{label}</Label>
      <input
        ref={inputRef}
        id="file-picker"
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        disabled={disabled || uploading}
        onChange={handleChange}
        className="block text-sm text-muted-foreground file:mr-3 file:cursor-pointer file:rounded file:border-0 file:bg-secondary file:px-3 file:py-1 file:text-sm file:font-medium"
      />
      {uploading && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Uploading…
        </div>
      )}
      {!uploading && publicUrl && (
        fileName ? (
          <p className="text-xs text-muted-foreground">{fileName}</p>
        ) : (
          <img
            src={publicUrl}
            alt=""
            className="mt-2 max-h-32 rounded border border-border/40"
          />
        )
      )}
    </div>
  );
}
