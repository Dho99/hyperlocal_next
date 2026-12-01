"use client";

import { useRef, useState } from "react";
import { FileText, Loader2, Upload } from "lucide-react";

export function DocumentDropzone({
    onUploadComplete,
    disabled = false,
}: {
    onUploadComplete: (url: string) => void;
    disabled?: boolean;
}) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [uploading, setUploading] = useState(false);
    const [fileName, setFileName] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    async function upload(file: File) {
        setUploading(true);
        setError(null);
        setFileName(file.name);

        try {
            const formData = new FormData();
            formData.append("file", file);
            const response = await fetch("/api/upload/document", {
                method: "POST",
                body: formData,
            });
            const result = await response.json();
            if (!response.ok || !result.success) {
                throw new Error(result.message ?? "Gagal mengunggah PDF");
            }
            onUploadComplete(result.data.path as string);
        } catch (cause: unknown) {
            setError(
                cause instanceof Error ? cause.message : "Gagal mengunggah PDF",
            );
            setFileName(null);
        } finally {
            setUploading(false);
            if (inputRef.current) inputRef.current.value = "";
        }
    }

    return (
        <div className="space-y-1">
            <div className="relative rounded-md border-2 border-dashed border-stone-200 p-3 transition-colors hover:bg-stone-50">
                <input
                    ref={inputRef}
                    type="file"
                    accept="application/pdf"
                    disabled={disabled || uploading}
                    onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void upload(file);
                    }}
                    className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed"
                    aria-label="Unggah dokumen sertifikat PDF"
                />
                <div className="flex items-center justify-center gap-2 text-xs font-medium text-stone-600">
                    {uploading ? (
                        <Loader2 className="size-4 animate-spin" />
                    ) : (
                        <Upload className="size-4" />
                    )}
                    {uploading ? "Mengunggah PDF..." : "Unggah dokumen PDF"}
                </div>
            </div>
            {fileName && !error && (
                <p className="flex items-center gap-1.5 text-[10px] text-stone-500">
                    <FileText className="size-3" />
                    {fileName}
                </p>
            )}
            {error && <p className="text-[10px] text-red-600">{error}</p>}
            <p className="text-[10px] text-stone-400">
                Format PDF, maksimal 10MB.
            </p>
        </div>
    );
}
