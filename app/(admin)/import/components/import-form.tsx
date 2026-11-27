"use client";

import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";
import {
    AlertCircle,
    CheckCircle2,
    Download,
    FileSpreadsheet,
    FileUp,
    Loader2,
    Trash2,
    Upload,
    X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
    ImportPreviewResult,
    ImportResult,
} from "@/lib/services/import-service";

type ImportType = "destination" | "umkm" | "accommodation" | "facility";

const TYPE_LABELS: Record<ImportType, string> = {
    destination: "Destinasi",
    umkm: "UMKM",
    accommodation: "Penginapan",
    facility: "Fasilitas",
};

const COLUMNS: Record<
    ImportType,
    Array<{ key: string; label: string; placeholder?: string }>
> = {
    destination: [
        { key: "name", label: "Nama Destinasi" },
        { key: "address", label: "Alamat" },
        { key: "city", label: "Kota" },
        { key: "province", label: "Provinsi" },
        { key: "latitude", label: "Latitude", placeholder: "-7,326551" },
        { key: "longitude", label: "Longitude", placeholder: "108,221179" },
        { key: "categoryName", label: "Kategori" },
        { key: "coverageAreaName", label: "Wilayah Cakupan" },
        { key: "description", label: "Deskripsi" },
    ],
    umkm: [
        { key: "name", label: "Nama UMKM" },
        { key: "owner", label: "Pemilik" },
        { key: "address", label: "Alamat" },
        { key: "phone", label: "Telepon" },
        { key: "estimatedCost", label: "Estimasi Biaya" },
        { key: "latitude", label: "Latitude", placeholder: "-7,326551" },
        { key: "longitude", label: "Longitude", placeholder: "108,221179" },
        { key: "categoryName", label: "Kategori" },
        { key: "coverageAreaName", label: "Wilayah Cakupan" },
        { key: "destinationName", label: "Destinasi Terkait" },
        { key: "description", label: "Deskripsi" },
    ],
    accommodation: [
        { key: "name", label: "Nama Penginapan" },
        { key: "address", label: "Alamat" },
        { key: "city", label: "Kota" },
        { key: "province", label: "Provinsi" },
        { key: "phone", label: "Telepon" },
        { key: "website", label: "Website" },
        { key: "estimatedCost", label: "Estimasi Biaya" },
        { key: "latitude", label: "Latitude", placeholder: "-7,326551" },
        { key: "longitude", label: "Longitude", placeholder: "108,221179" },
        { key: "description", label: "Deskripsi" },
    ],
    facility: [
        { key: "name", label: "Nama Fasilitas" },
        { key: "description", label: "Deskripsi" },
        { key: "facilityType", label: "Tipe Fasilitas" },
        { key: "weight", label: "Bobot" },
        { key: "maxDistance", label: "Jarak Maksimal (km)" },
        { key: "latitude", label: "Latitude", placeholder: "-7,326551" },
        { key: "longitude", label: "Longitude", placeholder: "108,221179" },
    ],
};

interface TabState {
    file: File | null;
    preview: ImportPreviewResult | null;
    result: ImportResult | null;
    previewLoading: boolean;
    commitLoading: boolean;
}

const initialTabState = (): TabState => ({
    file: null,
    preview: null,
    result: null,
    previewLoading: false,
    commitLoading: false,
});

function ImportDropzone({
    onFile,
}: {
    onFile: (file: File) => void;
}) {
    const onDrop = useCallback(
        (acceptedFiles: File[]) => {
            const file = acceptedFiles[0];
            if (!file) return;
            if (!file.name.endsWith(".xlsx")) {
                toast.error("Hanya file .xlsx yang diterima");
                return;
            }
            onFile(file);
        },
        [onFile],
    );
    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
                [".xlsx"],
        },
        multiple: false,
    });

    return (
        <div
            {...getRootProps()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
                isDragActive
                    ? "border-primary bg-primary/5"
                    : "border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/30"
            }`}
        >
            <input {...getInputProps()} />
            <FileUp className="mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-sm font-medium">
                {isDragActive
                    ? "Lepaskan file di sini"
                    : "Drag & drop file .xlsx"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
                atau klik untuk memilih file
            </p>
        </div>
    );
}

export function ImportForm() {
    const [activeTab, setActiveTab] = useState<ImportType>("destination");
    const [states, setStates] = useState<Record<ImportType, TabState>>({
        destination: initialTabState(),
        umkm: initialTabState(),
        accommodation: initialTabState(),
        facility: initialTabState(),
    });

    const updateState = (type: ImportType, patch: Partial<TabState>) => {
        setStates((prev) => ({ ...prev, [type]: { ...prev[type], ...patch } }));
    };

    const downloadTemplate = async (type: ImportType) => {
        try {
            const res = await fetch(`/api/admin/import/template?type=${type}`);
            if (!res.ok) throw new Error("Gagal mengunduh template");
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `template-import-${TYPE_LABELS[type].toLowerCase()}.xlsx`;
            a.click();
            URL.revokeObjectURL(url);
        } catch {
            toast.error("Gagal mengunduh template");
        }
    };

    const handlePreview = async (type: ImportType) => {
        const state = states[type];
        if (!state.file) {
            toast.error("Pilih file terlebih dahulu");
            return;
        }

        updateState(type, { previewLoading: true, preview: null, result: null });
        try {
            const formData = new FormData();
            formData.append("file", state.file);
            formData.append("type", type);
            const res = await fetch("/api/admin/import/preview", {
                method: "POST",
                body: formData,
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error ?? "Gagal memproses preview");
            }
            updateState(type, {
                previewLoading: false,
                preview: data as ImportPreviewResult,
            });
            if (data.errors?.length > 0) {
                toast.warning(
                    `${data.validCount} dari ${data.total} baris valid. Perbaiki baris yang error.`,
                );
            } else if (data.limitExceeded) {
                toast.error(
                    `File berisi ${data.total} baris. Preview dibatasi ${data.previewLimit} baris. Perbaiki di Excel lalu upload ulang.`,
                );
            } else {
                toast.success(`${data.total} baris siap diperiksa`);
            }
        } catch (cause: unknown) {
            toast.error(
                cause instanceof Error
                    ? cause.message
                    : "Gagal memproses preview",
            );
            updateState(type, { previewLoading: false });
        }
    };

    const updateCell = (
        type: ImportType,
        rowNum: number,
        key: string,
        value: string,
    ) => {
        const state = states[type];
        if (!state.preview) return;

        const rows = state.preview.rows.map((row) =>
            row.rowNum === rowNum
                ? {
                      ...row,
                      data: { ...row.data, [key]: value },
                      errors: [],
                  }
                : row,
        );
        const errors = state.preview.errors.filter(
            (error) => error.row !== rowNum,
        );
        updateState(type, {
            preview: {
                ...state.preview,
                rows,
                errors,
                validCount: rows.filter((row) => row.errors.length === 0)
                    .length,
            },
        });
    };

    const removeRow = (type: ImportType, rowNum: number) => {
        const state = states[type];
        if (!state.preview) return;
        const rows = state.preview.rows.filter((row) => row.rowNum !== rowNum);
        const errors = state.preview.errors.filter(
            (error) => error.row !== rowNum,
        );
        updateState(type, {
            preview: {
                ...state.preview,
                rows,
                errors,
                validCount: rows.filter((row) => row.errors.length === 0)
                    .length,
            },
        });
    };

    const handleCommit = async (type: ImportType) => {
        const state = states[type];
        if (!state.preview || state.preview.limitExceeded || state.preview.rows.length === 0) return;

        updateState(type, { commitLoading: true, result: null });
        try {
            const res = await fetch("/api/admin/import/commit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    type,
                    rows: state.preview.rows.map((row) => ({
                        rowNum: row.rowNum,
                        data: row.data,
                    })),
                }),
            });
            const data = (await res.json()) as ImportResult & {
                error?: string;
            };
            if (!res.ok) {
                throw new Error(data.error ?? "Gagal menyimpan import");
            }
            updateState(type, { commitLoading: false, result: data });
            if (data.inserted > 0) {
                toast.success(
                    `${data.inserted} dari ${data.total} data ${TYPE_LABELS[type].toLowerCase()} berhasil diimport`,
                );
            } else {
                toast.error("Tidak ada data yang berhasil diimport");
            }
        } catch (cause: unknown) {
            toast.error(
                cause instanceof Error
                    ? cause.message
                    : "Gagal menyimpan import",
            );
            updateState(type, { commitLoading: false });
        }
    };

    return (
        <Tabs
            value={activeTab}
            onValueChange={(value) => setActiveTab(value as ImportType)}
        >
            <TabsList className="grid w-full max-w-xl grid-cols-4">
                <TabsTrigger value="destination">Destinasi</TabsTrigger>
                <TabsTrigger value="umkm">UMKM</TabsTrigger>
                <TabsTrigger value="accommodation">Penginapan</TabsTrigger>
                <TabsTrigger value="facility">Fasilitas</TabsTrigger>
            </TabsList>

            {(
                ["destination", "umkm", "accommodation", "facility"] as ImportType[]
            ).map((type) => {
                const state = states[type];
                const columns = COLUMNS[type];

                return (
                    <TabsContent key={type} value={type} className="mt-6 space-y-6">
                        <Card>
                            <CardHeader className="pb-3">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <CardTitle className="text-base">
                                            1. Unduh Template
                                        </CardTitle>
                                        <CardDescription className="mt-1">
                                            Isi template, lalu upload untuk
                                            preview sebelum import.
                                        </CardDescription>
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => downloadTemplate(type)}
                                    >
                                        <Download className="mr-2 h-4 w-4" />
                                        Template {TYPE_LABELS[type]}
                                    </Button>
                                </div>
                            </CardHeader>
                        </Card>

                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base">
                                    2. Upload File
                                </CardTitle>
                                <CardDescription>
                                    File tidak langsung disimpan. Upload untuk
                                    preview terlebih dahulu.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <ImportDropzone
                                    onFile={(file) =>
                                        updateState(type, {
                                            file,
                                            preview: null,
                                            result: null,
                                        })
                                    }
                                />
                                {state.file && (
                                    <div className="flex items-center gap-3 rounded-lg border bg-muted/30 p-3">
                                        <FileSpreadsheet className="h-6 w-6 shrink-0 text-emerald-600" />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-medium">
                                                {state.file.name}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {(state.file.size / 1024).toFixed(1)} KB
                                            </p>
                                        </div>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() =>
                                                updateState(type, {
                                                    file: null,
                                                    preview: null,
                                                    result: null,
                                                })
                                            }
                                        >
                                            <X className="h-4 w-4" />
                                        </Button>
                                    </div>
                                )}
                                <div className="flex justify-end">
                                    <Button
                                        onClick={() => handlePreview(type)}
                                        disabled={!state.file || state.previewLoading}
                                    >
                                        {state.previewLoading ? (
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        ) : (
                                            <Upload className="mr-2 h-4 w-4" />
                                        )}
                                        Preview & Validasi
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>

                        {state.preview?.limitExceeded && (
                            <Card className="border-destructive/40 bg-destructive/5">
                                <CardContent className="flex gap-3 p-4">
                                    <AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" />
                                    <div className="space-y-1 text-sm">
                                        <p className="font-semibold text-destructive">
                                            Preview dibatasi 20 baris
                                        </p>
                                        <p className="text-muted-foreground">
                                            File berisi{" "}
                                            {state.preview?.total ?? 0} baris.
                                            Perbaiki dan pisahkan data di Excel,
                                            lalu upload ulang maksimal{" "}
                                            {state.preview?.previewLimit ?? 20}{" "}
                                            baris.
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {state.preview && !state.preview.limitExceeded && (
                            <Card>
                                <CardHeader>
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <CardTitle className="text-base">
                                                3. Periksa & Edit Data
                                            </CardTitle>
                                            <CardDescription className="mt-1">
                                                {state.preview.validCount} valid ·{" "}
                                                {state.preview.total -
                                                    state.preview.validCount}{" "}
                                                perlu diperbaiki
                                            </CardDescription>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Badge
                                                variant={
                                                    state.preview.validCount ===
                                                    state.preview.total
                                                        ? "success"
                                                        : "outline"
                                                }
                                            >
                                                {state.preview.validCount}/
                                                {state.preview.total} valid
                                            </Badge>
                                            <Button
                                                onClick={() => handleCommit(type)}
                                                disabled={
                                                    state.commitLoading ||
                                                    state.preview.rows.length === 0
                                                }
                                            >
                                                {state.commitLoading ? (
                                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                ) : (
                                                    <CheckCircle2 className="mr-2 h-4 w-4" />
                                                )}
                                                Import {state.preview.rows.length} Baris
                                            </Button>
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="overflow-x-auto rounded-lg border">
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead className="w-14">
                                                        Baris
                                                    </TableHead>
                                                    {columns.map((column) => (
                                                        <TableHead
                                                            key={column.key}
                                                            className="min-w-[160px]"
                                                        >
                                                            {column.label}
                                                        </TableHead>
                                                    ))}
                                                    <TableHead className="w-12" />
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {state.preview.rows.map((row) => (
                                                    <TableRow
                                                        key={row.rowNum}
                                                        className={
                                                            row.errors.length > 0
                                                                ? "bg-destructive/5"
                                                                : undefined
                                                        }
                                                    >
                                                        <TableCell className="align-top">
                                                            <span className="text-xs font-medium text-muted-foreground">
                                                                {row.rowNum}
                                                            </span>
                                                            {row.errors.length > 0 && (
                                                                <AlertCircle className="mt-1 size-4 text-destructive" />
                                                            )}
                                                        </TableCell>
                                                        {columns.map((column) => {
                                                            const fieldErrors =
                                                                row.errors.filter(
                                                                    (error) =>
                                                                        error.field
                                                                            .toLowerCase()
                                                                            .includes(
                                                                                column.label
                                                                                    .toLowerCase()
                                                                                    .split(" ")[0],
                                                                            ),
                                                                );
                                                            const currentValue =
                                                                row.data[column.key] ?? "";
                                                            return (
                                                                <TableCell
                                                                    key={column.key}
                                                                    className="align-top"
                                                                >
                                                                    {column.key ===
                                                                    "categoryName" ? (
                                                                        <select
                                                                            value={
                                                                                currentValue
                                                                            }
                                                                            onChange={(event) =>
                                                                                updateCell(
                                                                                    type,
                                                                                    row.rowNum,
                                                                                    column.key,
                                                                                    event
                                                                                        .target
                                                                                        .value,
                                                                                )
                                                                            }
                                                                            className={`h-8 w-full min-w-[160px] rounded-md border bg-background px-2 text-xs ${
                                                                                fieldErrors.length >
                                                                                0
                                                                                    ? "border-destructive"
                                                                                    : "border-input"
                                                                            }`}
                                                                        >
                                                                            <option value="">
                                                                                Pilih kategori
                                                                            </option>
                                                                            {state
                                                                                .preview
                                                                                ?.categories.map(
                                                                                    (
                                                                                        category,
                                                                                    ) => (
                                                                                        <option
                                                                                            key={
                                                                                                category
                                                                                            }
                                                                                            value={
                                                                                                category
                                                                                            }
                                                                                        >
                                                                                            {
                                                                                                category
                                                                                            }
                                                                                        </option>
                                                                                    ),
                                                                                )}
                                                                            {currentValue &&
                                                                                !state.preview?.categories.includes(
                                                                                    currentValue,
                                                                                ) && (
                                                                                    <option
                                                                                        value={
                                                                                            currentValue
                                                                                        }
                                                                                    >
                                                                                        {
                                                                                            currentValue
                                                                                        }{" "}
                                                                                        (tidak
                                                                                        ditemukan)
                                                                                    </option>
                                                                                )}
                                                                        </select>
                                                                    ) : (
                                                                        <Input
                                                                            value={
                                                                                currentValue
                                                                            }
                                                                            placeholder={
                                                                                column.placeholder
                                                                            }
                                                                            onChange={(event) =>
                                                                                updateCell(
                                                                                    type,
                                                                                    row.rowNum,
                                                                                    column.key,
                                                                                    event
                                                                                        .target
                                                                                        .value,
                                                                                )
                                                                            }
                                                                            className={`h-8 text-xs ${
                                                                                fieldErrors.length >
                                                                                0
                                                                                    ? "border-destructive"
                                                                                    : ""
                                                                            }`}
                                                                        />
                                                                    )}
                                                                    {fieldErrors.length > 0 && (
                                                                        <p className="mt-1 text-[10px] leading-4 text-destructive">
                                                                            {
                                                                                fieldErrors[0]
                                                                                    .message
                                                                            }
                                                                        </p>
                                                                    )}
                                                                </TableCell>
                                                            );
                                                        })}
                                                        <TableCell className="align-top">
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="icon"
                                                                className="text-destructive hover:text-destructive"
                                                                onClick={() =>
                                                                    removeRow(
                                                                        type,
                                                                        row.rowNum,
                                                                    )
                                                                }
                                                            >
                                                                <Trash2 className="size-4" />
                                                            </Button>
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </div>
                                    {state.preview.errors.some(
                                        (error) => error.row === 0,
                                    ) && (
                                        <p className="mt-3 text-sm text-destructive">
                                            {
                                                state.preview.errors.find(
                                                    (error) => error.row === 0,
                                                )?.message
                                            }
                                        </p>
                                    )}
                                    <p className="mt-3 text-xs text-muted-foreground">
                                        Edit langsung di tabel. Data akan
                                        divalidasi ulang di server saat import.
                                    </p>
                                </CardContent>
                            </Card>
                        )}

                        {state.result && (
                            <Card>
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <CheckCircle2 className="size-5 text-emerald-600" />
                                        Hasil Import
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    <p className="text-sm">
                                        {state.result.inserted} dari{" "}
                                        {state.result.total} baris berhasil
                                        diimport.
                                    </p>
                                    {state.result.errors.length > 0 && (
                                        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                                            <p className="mb-2 text-xs font-semibold text-destructive">
                                                {state.result.errors.length} error
                                            </p>
                                            <ul className="space-y-1 text-xs text-destructive">
                                                {state.result.errors
                                                    .slice(0, 20)
                                                    .map((error, index) => (
                                                        <li
                                                            key={`${error.row}-${error.field}-${index}`}
                                                        >
                                                            Baris {error.row} ·{" "}
                                                            {error.field}:{" "}
                                                            {error.message}
                                                        </li>
                                                    ))}
                                            </ul>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        )}
                    </TabsContent>
                );
            })}
        </Tabs>
    );
}
