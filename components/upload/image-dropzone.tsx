"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, X, Loader2, AlertCircle, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { isBlockingPhotoStatus } from "@/lib/config/photo-validation";
import axios from "axios";
import Image from "next/image";
import { toast } from "sonner";

interface ImageDropzoneProps {
    folder:
        | "destinations"
        | "umkm"
        | "users"
        | "validations"
        | "categories"
        | "facilities"
        | "accommodations";
    /** URL foto yang sudah tersimpan di form (sumber kebenaran tunggal). */
    value: string[];
    onChange: (urls: string[]) => void;
    multiple?: boolean;
    maxFiles?: number;
    className?: string;
    /** Enable server-side EXIF/geo validation for uploaded photos. */
    validatePhoto?: boolean;
    targetLat?: number | null;
    targetLng?: number | null;
    toleranceMeters?: number | null;
    targetLabel?: string;
    /** Tampilkan penanda & tombol pilih foto utama. Foto utama = urutan pertama di `value`. */
    selectablePrimary?: boolean;
}

// Hanya untuk file yang belum selesai (sedang upload / gagal). Foto yang
// berhasil langsung pindah ke `value` agar tidak tampil dua kali.
interface PendingFile {
    id: string;
    file: File;
    fingerprint: string;
    preview: string;
    progress: number;
    status: "uploading" | "error";
    error?: string;
}

// Sidik jari isi file untuk mendeteksi foto identik. SHA-256 hanya ada di
// secure context (HTTPS/localhost); di HTTP (mis. akses dev via IP LAN)
// pakai nama+ukuran+lastModified sebagai pendekatan.
async function fingerprintFile(file: File): Promise<string> {
    if (globalThis.crypto?.subtle) {
        const digest = await crypto.subtle.digest(
            "SHA-256",
            await file.arrayBuffer(),
        );
        return Array.from(new Uint8Array(digest), (b) =>
            b.toString(16).padStart(2, "0"),
        ).join("");
    }
    return `${file.name}|${file.size}|${file.lastModified}`;
}

export function ImageDropzone({
    folder,
    value,
    onChange,
    multiple = false,
    maxFiles = 1,
    className,
    validatePhoto = false,
    targetLat = null,
    targetLng = null,
    toleranceMeters = null,
    targetLabel = "lokasi tujuan",
    selectablePrimary = false,
}: ImageDropzoneProps) {
    const [pending, setPending] = useState<PendingFile[]>([]);

    // Beberapa upload bisa selesai di tick yang sama sebelum parent re-render;
    // ref ini menjaga agar tiap penambahan tidak menimpa yang lain.
    const valueRef = useRef(value);
    useEffect(() => {
        valueRef.current = value;
    }, [value]);

    // Foto yang diunggah di sesi ini boleh dihapus dari Cloudinary saat di-X.
    // Foto lama (sudah tersimpan) cukup dilepas dari form; DB diperbarui saat simpan.
    const sessionUploads = useRef(new Set<string>());

    // fingerprint -> URL hasil upload, dan fingerprint yang sedang diunggah.
    const uploadedFingerprints = useRef(new Map<string, string>());
    const inFlightFingerprints = useRef(new Set<string>());

    const commit = useCallback(
        (next: string[]) => {
            valueRef.current = next;
            onChange(next);
        },
        [onChange],
    );

    const buildUploadUrl = useCallback(() => {
        const params = new URLSearchParams({ folder });
        if (validatePhoto && targetLat != null && targetLng != null) {
            params.set("lat", String(targetLat));
            params.set("lng", String(targetLng));
            if (toleranceMeters != null) {
                params.set("tolerance", String(toleranceMeters));
            }
            params.set("label", targetLabel);
        }
        return `/api/upload?${params.toString()}`;
    }, [folder, validatePhoto, targetLat, targetLng, toleranceMeters, targetLabel]);

    const markError = useCallback((id: string, error: string) => {
        setPending((prev) =>
            prev.map((f) =>
                f.id === id ? { ...f, status: "error", progress: 100, error } : f,
            ),
        );
    }, []);

    const uploadFile = useCallback(
        async (item: PendingFile) => {
            const formData = new FormData();
            formData.append("file", item.file);

            try {
                const response = await axios.post(buildUploadUrl(), formData, {
                    onUploadProgress: (e) => {
                        const progress = e.total
                            ? Math.round((e.loaded * 100) / e.total)
                            : 0;
                        setPending((prev) =>
                            prev.map((f) =>
                                f.id === item.id ? { ...f, progress } : f,
                            ),
                        );
                    },
                });

                if (!response.data?.success) {
                    throw new Error(response.data?.message || "Upload gagal");
                }

                const url: string = response.data.data.path;
                const validity = response.data.data.validity;
                const blocked =
                    validatePhoto &&
                    response.data.data.validationEnabled !== false &&
                    validity &&
                    isBlockingPhotoStatus(validity.validityStatus);

                if (blocked) {
                    const message = validity.message || "Foto tidak valid";
                    toast.error(message);
                    markError(item.id, message);
                    return;
                }

                sessionUploads.current.add(url);
                uploadedFingerprints.current.set(item.fingerprint, url);
                if (!valueRef.current.includes(url)) {
                    commit([...valueRef.current, url]);
                }
                setPending((prev) => prev.filter((f) => f.id !== item.id));
                URL.revokeObjectURL(item.preview);
            } catch (error: unknown) {
                const message = axios.isAxiosError(error)
                    ? error.response?.data?.message || error.message
                    : (error as Error).message;
                markError(item.id, message || "Upload gagal");
            } finally {
                // Gagal/ditolak boleh dicoba lagi; sukses dijaga oleh uploadedFingerprints
                inFlightFingerprints.current.delete(item.fingerprint);
            }
        },
        [buildUploadUrl, commit, markError, validatePhoto],
    );

    const slotsLeft = Math.max(0, maxFiles - value.length - pending.length);

    const onDrop = useCallback(
        async (acceptedFiles: File[]) => {
            if (acceptedFiles.length === 0 || slotsLeft === 0) return;

            const fingerprints = await Promise.all(
                acceptedFiles.map(fingerprintFile),
            );

            const fresh: { file: File; fingerprint: string }[] = [];
            const duplicates: string[] = [];
            const seenInBatch = new Set<string>();
            acceptedFiles.forEach((file, i) => {
                const fp = fingerprints[i];
                const uploadedUrl = uploadedFingerprints.current.get(fp);
                const alreadyUploaded =
                    uploadedUrl !== undefined &&
                    valueRef.current.includes(uploadedUrl);
                if (
                    alreadyUploaded ||
                    inFlightFingerprints.current.has(fp) ||
                    seenInBatch.has(fp)
                ) {
                    duplicates.push(file.name);
                    return;
                }
                seenInBatch.add(fp);
                fresh.push({ file, fingerprint: fp });
            });

            if (duplicates.length > 0) {
                toast.warning(
                    duplicates.length === 1
                        ? `"${duplicates[0]}" sudah diunggah, dilewati.`
                        : `${duplicates.length} foto sudah diunggah, dilewati.`,
                );
            }

            const accepted = fresh.slice(0, slotsLeft);
            if (accepted.length === 0) return;
            const items: PendingFile[] = accepted.map(({ file, fingerprint }) => {
                inFlightFingerprints.current.add(fingerprint);
                return {
                    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
                    file,
                    fingerprint,
                    preview: URL.createObjectURL(file),
                    progress: 0,
                    status: "uploading",
                };
            });
            setPending((prev) => [...prev, ...items]);
            items.forEach((item) => void uploadFile(item));
        },
        [slotsLeft, uploadFile],
    );

    const removeUploaded = useCallback(
        (url: string) => {
            commit(valueRef.current.filter((u) => u !== url));
            // Foto yang sudah dihapus boleh diunggah lagi
            for (const [fp, u] of uploadedFingerprints.current) {
                if (u === url) uploadedFingerprints.current.delete(fp);
            }
            if (sessionUploads.current.has(url)) {
                sessionUploads.current.delete(url);
                axios
                    .delete("/api/upload", { data: { url } })
                    .catch((error) =>
                        console.error("Failed to delete file from server", error),
                    );
            }
        },
        [commit],
    );

    const makePrimary = useCallback(
        (url: string) => {
            commit([url, ...valueRef.current.filter((u) => u !== url)]);
            toast.success("Foto utama diganti. Simpan untuk menerapkan.");
        },
        [commit],
    );

    const removePending = useCallback((item: PendingFile) => {
        setPending((prev) => prev.filter((f) => f.id !== item.id));
        URL.revokeObjectURL(item.preview);
    }, []);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            "image/jpeg": [],
            "image/png": [],
            "image/webp": [],
        },
        multiple,
        disabled: slotsLeft === 0,
    });

    const removeButtonClass =
        "absolute top-1.5 right-1.5 z-10 h-7 w-7 rounded-full border bg-background/90 shadow-sm hover:bg-destructive hover:text-destructive-foreground";

    return (
        <div className={cn("space-y-4", className)}>
            {selectablePrimary && value.length > 0 && (
                <div className="flex items-start gap-2 rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                    <Star className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-primary text-primary" />
                    <p>
                        <span className="font-medium text-foreground">
                            Foto utama
                        </span>{" "}
                        dipakai sebagai sampul di halaman detail dan daftar.
                        {value.length > 1 &&
                            " Tekan \u201cJadikan utama\u201d pada foto lain untuk menggantinya."}
                    </p>
                </div>
            )}

            {(value.length > 0 || pending.length > 0) && (
                <div
                    className={cn(
                        "grid gap-2 sm:gap-3",
                        selectablePrimary
                            ? "grid-cols-3"
                            : "grid-cols-2 sm:grid-cols-3",
                    )}
                >
                    {value.map((url, index) => {
                        const isPrimary = selectablePrimary && index === 0;
                        return (
                            <div
                                key={url}
                                className={cn(
                                    "relative aspect-square rounded-md overflow-hidden bg-muted border",
                                    isPrimary &&
                                        "col-span-2 row-span-2 border-2 border-primary",
                                )}
                            >
                                <Image
                                    src={url}
                                    alt={
                                        isPrimary
                                            ? "Foto utama"
                                            : `Foto ${index + 1}`
                                    }
                                    fill
                                    sizes={
                                        isPrimary
                                            ? "(max-width: 640px) 66vw, 400px"
                                            : "(max-width: 640px) 33vw, 200px"
                                    }
                                    className="object-cover"
                                />
                                {isPrimary && (
                                    <span className="absolute top-2 left-2 inline-flex items-center gap-1.5 rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground shadow">
                                        <Star className="h-3.5 w-3.5 fill-current" />
                                        Foto utama
                                    </span>
                                )}
                                {selectablePrimary && index > 0 && (
                                    <button
                                        type="button"
                                        className="absolute inset-x-0 bottom-0 flex h-8 items-center justify-center gap-1 bg-background/90 text-[11px] font-medium text-foreground transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:bg-primary focus-visible:text-primary-foreground focus-visible:outline-none"
                                        onClick={() => makePrimary(url)}
                                        aria-label={`Jadikan foto ${index + 1} sebagai foto utama`}
                                    >
                                        <Star className="hidden h-3 w-3 sm:block" />
                                        Jadikan utama
                                    </button>
                                )}
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className={removeButtonClass}
                                    onClick={() => removeUploaded(url)}
                                    aria-label={`Hapus foto ${index + 1}`}
                                >
                                    <X className="h-3.5 w-3.5" />
                                </Button>
                            </div>
                        );
                    })}

                    {pending.map((item) => (
                        <div
                            key={item.id}
                            className="relative aspect-square rounded-md overflow-hidden bg-muted border group"
                            title={item.error}
                        >
                            <Image
                                src={item.preview}
                                alt={item.file.name}
                                fill
                                unoptimized
                                className="object-cover opacity-60"
                            />
                            {item.status === "uploading" && (
                                <div className="absolute inset-0 bg-background/50 flex flex-col items-center justify-center gap-1">
                                    <Loader2 className="h-5 w-5 animate-spin text-primary" />
                                    <span className="text-[10px] text-muted-foreground">
                                        {item.progress}%
                                    </span>
                                </div>
                            )}
                            {item.status === "uploading" && (
                                <Progress
                                    value={item.progress}
                                    className="absolute bottom-0 left-0 right-0 h-1 rounded-none"
                                />
                            )}
                            {item.status === "error" && (
                                <div className="absolute inset-0 bg-destructive/10 flex items-center justify-center">
                                    <AlertCircle className="h-5 w-5 text-destructive" />
                                </div>
                            )}
                            {item.status === "error" && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className={removeButtonClass}
                                    onClick={() => removePending(item)}
                                    aria-label={`Buang ${item.file.name}`}
                                >
                                    <X className="h-3.5 w-3.5" />
                                </Button>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {pending.some((f) => f.status === "error") && (
                <ul className="space-y-1">
                    {pending
                        .filter((f) => f.status === "error")
                        .map((f) => (
                            <li
                                key={f.id}
                                className="flex items-start gap-1.5 text-xs leading-snug text-destructive"
                            >
                                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                <span className="break-words">
                                    {f.file.name}: {f.error}
                                </span>
                            </li>
                        ))}
                </ul>
            )}

            {slotsLeft > 0 && (
                <div
                    {...getRootProps()}
                    className={cn(
                        "border-2 border-dashed rounded-xl p-8 transition-all cursor-pointer flex flex-col items-center justify-center gap-2 text-center group",
                        isDragActive
                            ? "border-primary bg-primary/5"
                            : "border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50",
                    )}
                >
                    <input {...getInputProps()} />
                    <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Upload className="h-6 w-6 text-primary" />
                    </div>
                    <div className="space-y-1">
                        <p className="text-sm font-medium">
                            {isDragActive
                                ? "Lepaskan file di sini"
                                : "Klik atau seret gambar ke sini"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            PNG, JPG atau WebP (Maks. 5MB) · sisa {slotsLeft} foto
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}
