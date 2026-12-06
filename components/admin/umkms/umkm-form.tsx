"use client";

import { useState, useTransition, useEffect } from "react";
import { useForm } from "react-hook-form";
import type { Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
    umkmDraftSchema,
    umkmSchema,
    type UmkmFormValues,
} from "@/lib/validations/umkm.schema";
import type { Umkm } from "@/types/umkm";
import type { Category } from "@/types/category";
import { createUmkm, updateUmkm } from "@/lib/api/umkm";
import { getApiErrorMessage } from "@/lib/api-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, MapPin, Store, Phone, User as UserIcon, BadgeCheck, FileText, X } from "lucide-react";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
} from "@/components/ui/card";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { MapPicker } from "@/components/maps";
import { DEFAULT_CENTER } from "@/lib/maps/geo-utils";
import { ImageDropzone } from "@/components/upload/image-dropzone";
import { ManagerFacilityQuickAdd } from "@/components/facilities/manager-facility-quick-add";
import { DocumentDropzone } from "@/components/upload/document-dropzone";
import { isPdfDocumentUrl } from "@/lib/utils/pdf-document";
import { getFacilities } from "@/lib/api/facility";
import type { Facility } from "@/types/fasilitas";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";

interface CoverageAreaOption {
    id: string;
    name: string;
    level: string;
    isActive: boolean;
}

interface UmkmFormProps {
    initialData?: Umkm;
    categories: Category[];
    redirectTo?: string;
}

function toDateInput(value?: Date | string | null) {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
        ? ""
        : date.toISOString().slice(0, 10);
}

const CERTIFICATION_STATUS_OPTIONS = [
    { value: "VALID", label: "Berlaku / Tersertifikasi" },
    { value: "PENDING", label: "Dalam Proses" },
    { value: "EXPIRED", label: "Kedaluwarsa" },
    { value: "REVOKED", label: "Dicabut" },
] as const;

export function UmkmForm({ initialData, categories, redirectTo }: UmkmFormProps) {
    const [isPending, startTransition] = useTransition();
    const [coverageAreas, setCoverageAreas] = useState<CoverageAreaOption[]>([]);
    const [masterFacilities, setMasterFacilities] = useState<Facility[]>([]);
    const router = useRouter();

    const existingCertification = initialData?.certifications?.[0];

    const form = useForm<UmkmFormValues>({
        resolver: zodResolver(
            umkmSchema,
        ) as unknown as Resolver<UmkmFormValues>,
        defaultValues: {
            name: initialData?.name || "",
            owner: initialData?.owner || "",
            coverageAreaId: initialData?.coverageAreaId || null,
            categoryId: initialData?.categoryId || null,
            description: initialData?.description || "",
            address: initialData?.address || "",
            phone: initialData?.phone || "",
            estimatedCost: initialData?.estimatedCost ? Number(initialData.estimatedCost) : null,
            latitude:
                initialData?.latitude != null
                    ? Number(initialData.latitude)
                    : null,
            longitude:
                initialData?.longitude != null
                    ? Number(initialData.longitude)
                    : null,
            // Foto utama di urutan pertama: form & service memperlakukan index 0 sebagai utama
            images:
                [...(initialData?.images ?? [])]
                    .sort((a, b) => Number(!!b.isPrimary) - Number(!!a.isPrimary))
                    .map((img) => ({ imageUrl: img.imageUrl })),
            facilityIds:
                initialData?.facilities?.map((f) => f.facilityId) || [],
            certification: existingCertification
                ? {
                      hasCertification: true,
                      certificateNo: existingCertification.certificateNo ?? "",
                      issuer: existingCertification.issuer ?? "",
                      issuedAt: toDateInput(existingCertification.issuedAt),
                      expiredAt: toDateInput(existingCertification.expiredAt),
                      status: existingCertification.status,
                      documentUrl: existingCertification.documentUrl ?? "",
                      notes: existingCertification.notes ?? "",
                  }
                : { hasCertification: false, status: "VALID" },
        },
    });

    useEffect(() => {
        async function fetchCoverageAreas() {
            try {
                const res = await fetch("/api/admin/coverage-areas");
                if (res.ok) {
                    const json = await res.json();
                    setCoverageAreas((json.data ?? []).filter((a: CoverageAreaOption) => a.isActive));
                }
            } catch { /* ignore */ }
        }
        fetchCoverageAreas();
    }, []);

    useEffect(() => {
        getFacilities("UMKM")
            .then(setMasterFacilities)
            .catch(() => toast.error("Gagal memuat data fasilitas"));
    }, []);

    async function onSubmit(values: UmkmFormValues) {
        const certification = values.certification;
        if (
            certification?.hasCertification &&
            !certification.certificateNo?.trim() &&
            !certification.documentUrl?.trim()
        ) {
            toast.error(
                "Isi nomor sertifikat atau unggah bukti sertifikat halal",
            );
            return;
        }

        if (
            certification?.hasCertification &&
            certification.documentUrl?.trim() &&
            !isPdfDocumentUrl(certification.documentUrl)
        ) {
            toast.error("Bukti sertifikat harus berupa dokumen PDF");
            return;
        }

        startTransition(async () => {
            try {
                if (initialData) {
                    await updateUmkm(initialData.id, values);
                    toast.success("UMKM berhasil diperbarui");
                } else {
                    await createUmkm(values);
                    toast.success("UMKM berhasil ditambahkan");
                }

                router.push(redirectTo ?? "/umkms");
                router.refresh();
            } catch (err: unknown) {
                toast.error(getApiErrorMessage(err));
            }
        });
    }

    async function onSaveDraft() {
        const parsed = umkmDraftSchema.safeParse(form.getValues());
        if (!parsed.success) {
            toast.error(
                parsed.error.issues[0]?.message ??
                    "Lengkapi nama UMKM sebelum menyimpan draft.",
            );
            return;
        }

        startTransition(async () => {
            try {
                if (initialData) {
                    await updateUmkm(
                        initialData.id,
                        parsed.data as UmkmFormValues,
                        { draft: true },
                    );
                    toast.success("Draft UMKM disimpan");
                    router.refresh();
                } else {
                    const saved = await createUmkm(
                        parsed.data as UmkmFormValues,
                        { draft: true },
                    );
                    toast.success("Draft UMKM disimpan");
                    router.replace(
                        `${redirectTo ?? "/umkms"}/${saved.id}/edit`,
                    );
                }
            } catch (err) {
                toast.error(getApiErrorMessage(err));
            }
        });
    }

    const hasCertification = form.watch("certification.hasCertification");
    const certificationDocumentUrl = form.watch("certification.documentUrl");
    const selectedFacilityIds = form.watch("facilityIds") || [];
    const categoryOptions = categories.map((category) => ({
        value: category.id,
        label: category.name,
    }));
    const coverageAreaOptions = [
        { value: "", label: "Tidak ada (default)" },
        ...coverageAreas.map((area) => ({
            value: area.id,
            label: `${area.name} (${area.level})`,
        })),
    ];
    // const onError = (errors: any) => {
    //     console.log("Validation errors:", errors);
    //     toast.error("Periksa kembali input form");
    // };

    return (
        <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-8 w-full mx-auto pb-20"
        >
            <div className="grid gap-6 md:grid-cols-3">
                <div className="md:col-span-2 space-y-6">
                    <Card className="border-none shadow-sm ring-1 ring-border/50">
                        <CardHeader>
                            <CardTitle className="text-lg font-heading">
                                Informasi UMKM
                            </CardTitle>
                            <CardDescription>
                                Detail dasar mengenai usaha mikro kecil
                                menengah.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid gap-4 md:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="name">Nama UMKM</Label>
                                    <div className="relative">
                                        <Store className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                        <Input
                                            id="name"
                                            placeholder="Contoh: Warung Halal Mak Nyak"
                                            className="pl-9"
                                            {...form.register("name")}
                                        />
                                    </div>
                                    {form.formState.errors.name && (
                                        <p className="text-xs text-destructive">
                                            {form.formState.errors.name.message}
                                        </p>
                                    )}
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="owner">Nama Pemilik (Opsional)</Label>
                                    <div className="relative">
                                        <UserIcon className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                        <Input
                                            id="owner"
                                            placeholder="Contoh: Bpk. Slamet"
                                            className="pl-9"
                                            {...form.register("owner")}
                                        />
                                    </div>
                                    {form.formState.errors.owner && (
                                        <p className="text-xs text-destructive">
                                            {
                                                form.formState.errors.owner
                                                    .message
                                            }
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="grid gap-4 md:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="categoryId">
                                        Kategori UMKM
                                    </Label>
                                    <Combobox
                                        id="categoryId"
                                        value={form.watch("categoryId") ?? ""}
                                        onValueChange={(value) =>
                                            form.setValue("categoryId", value)
                                        }
                                        options={categoryOptions}
                                        placeholder="Pilih Kategori"
                                        searchPlaceholder="Cari kategori..."
                                        ariaLabel="Kategori UMKM"
                                    />
                                    {form.formState.errors.categoryId && (
                                        <p className="text-xs text-destructive">
                                            {
                                                form.formState.errors.categoryId
                                                    .message
                                            }
                                        </p>
                                    )}
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="coverageAreaId">
                                        Wilayah Cakupan
                                    </Label>
                                    <Combobox
                                        id="coverageAreaId"
                                        value={form.watch("coverageAreaId") ?? ""}
                                        onValueChange={(value) =>
                                            form.setValue(
                                                "coverageAreaId",
                                                value || null,
                                            )
                                        }
                                        options={coverageAreaOptions}
                                        placeholder="Tidak ada (default)"
                                        searchPlaceholder="Cari area..."
                                        ariaLabel="Wilayah cakupan UMKM"
                                    />
                                    <p className="text-[10px] text-muted-foreground">
                                        Filter visibilitas publik. Bukan
                                        penghubung ke destinasi.
                                    </p>
                                </div>
                            </div>

                            <div className="grid gap-4 md:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="phone">Nomor Telepon</Label>
                                    <div className="relative">
                                        <Phone className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                        <Input
                                            id="phone"
                                            placeholder="081234567890"
                                            className="pl-9"
                                            {...form.register("phone")}
                                        />
                                    </div>
                                    {form.formState.errors.phone && (
                                        <p className="text-xs text-destructive">
                                            {
                                                form.formState.errors.phone
                                                    .message
                                            }
                                        </p>
                                    )}
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="address">
                                        Alamat Lengkap
                                    </Label>
                                    <div className="relative">
                                        <MapPin className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                        <textarea
                                            id="address"
                                            rows={2}
                                            className="flex min-h-[60px] w-full rounded-md border border-input bg-background pl-9 pr-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                            placeholder="Jl. Raya Utama No. 123..."
                                            {...form.register("address")}
                                        />
                                    </div>
                                    <p className="text-[10px] text-muted-foreground">
                                        Hanya untuk tampilan. Coverage destinasi
                                        dihitung dari koordinat.
                                    </p>
                                    {form.formState.errors.address && (
                                        <p className="text-xs text-destructive">
                                            {
                                                form.formState.errors.address
                                                    .message
                                            }
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="estimatedCost">Estimasi Harga (Rp)</Label>
                                <Input
                                    id="estimatedCost"
                                    type="number"
                                    min={0}
                                    placeholder="Contoh: 50000"
                                    value={form.watch("estimatedCost") ?? ""}
                                    onChange={(e) =>
                                        form.setValue(
                                            "estimatedCost",
                                            e.target.value === "" ? null : Number(e.target.value),
                                        )
                                    }
                                />
                                {form.formState.errors.estimatedCost && (
                                    <p className="text-xs text-destructive">
                                        {form.formState.errors.estimatedCost.message}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="description">
                                    Deskripsi Usaha
                                </Label>
                                <textarea
                                    id="description"
                                    rows={4}
                                    className="flex min-h-[100px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                    placeholder="Jelaskan produk dan layanan UMKM..."
                                    {...form.register("description")}
                                />
                                {form.formState.errors.description && (
                                    <p className="text-xs text-destructive">
                                        {
                                            form.formState.errors.description
                                                .message
                                        }
                                    </p>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-none shadow-sm ring-1 ring-border/50">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-lg font-heading">
                                <BadgeCheck className="h-5 w-5 text-primary" />
                                Sertifikasi Halal
                            </CardTitle>
                            <CardDescription>
                                Status sertifikasi halal dan bukti sertifikat
                                UMKM.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid gap-2">
                                <Label>Status Sertifikasi</Label>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            form.setValue(
                                                "certification.hasCertification",
                                                true,
                                            )
                                        }
                                        className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-semibold transition-colors ${
                                            hasCertification
                                                ? "border-primary bg-primary/10 text-primary"
                                                : "border-border bg-background text-muted-foreground hover:bg-muted"
                                        }`}
                                    >
                                        <BadgeCheck className="h-4 w-4" />
                                        Sudah Ada
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            form.setValue(
                                                "certification.hasCertification",
                                                false,
                                            )
                                        }
                                        className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm font-semibold transition-colors ${
                                            !hasCertification
                                                ? "border-amber-300 bg-amber-50 text-amber-700"
                                                : "border-border bg-background text-muted-foreground hover:bg-muted"
                                        }`}
                                    >
                                        Belum Ada
                                    </button>
                                </div>
                                <p className="text-[10px] text-muted-foreground">
                                    Pilih &ldquo;Sudah Ada&rdquo; jika UMKM
                                    memiliki sertifikat halal resmi beserta
                                    nomor atau bukti sertifikatnya.
                                </p>
                            </div>

                            {hasCertification && (
                                <>
                                    <div className="grid gap-4 md:grid-cols-2">
                                        <div className="space-y-2">
                                            <Label htmlFor="certificateNo">
                                                Nomor Sertifikat
                                            </Label>
                                            <Input
                                                id="certificateNo"
                                                placeholder="Contoh: ID00110000234567"
                                                {...form.register(
                                                    "certification.certificateNo",
                                                )}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="certificationIssuer">
                                                Lembaga Penerbit
                                            </Label>
                                            <Input
                                                id="certificationIssuer"
                                                placeholder="Contoh: BPJPH / MUI"
                                                {...form.register(
                                                    "certification.issuer",
                                                )}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid gap-4 md:grid-cols-2">
                                        <div className="space-y-2">
                                            <Label htmlFor="certificationIssuedAt">
                                                Tanggal Terbit
                                            </Label>
                                            <Input
                                                id="certificationIssuedAt"
                                                type="date"
                                                {...form.register(
                                                    "certification.issuedAt",
                                                )}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="certificationExpiredAt">
                                                Berlaku Sampai
                                            </Label>
                                            <Input
                                                id="certificationExpiredAt"
                                                type="date"
                                                {...form.register(
                                                    "certification.expiredAt",
                                                )}
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="certificationStatus">
                                            Status Keberlakuan
                                        </Label>
                                        <Combobox
                                            id="certificationStatus"
                                            value={
                                                form.watch(
                                                    "certification.status",
                                                ) ??
                                                CERTIFICATION_STATUS_OPTIONS[0]
                                                    .value
                                            }
                                            onValueChange={(value) =>
                                                form.setValue(
                                                    "certification.status",
                                                    value as (typeof CERTIFICATION_STATUS_OPTIONS)[number]["value"],
                                                )
                                            }
                                            options={[
                                                ...CERTIFICATION_STATUS_OPTIONS,
                                            ]}
                                            placeholder="Pilih status"
                                            searchPlaceholder="Cari status..."
                                            ariaLabel="Status keberlakuan sertifikasi"
                                        />
                                        <p className="text-[10px] text-muted-foreground">
                                            Status &ldquo;Berlaku /
                                            Tersertifikasi&rdquo; akan
                                            menampilkan badge halal pada
                                            halaman publik.
                                        </p>
                                    </div>

                                    <div className="space-y-2">
                                        <Label>
                                            Bukti / Dokumen Sertifikat
                                        </Label>
                                        {certificationDocumentUrl ? (
                                            <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-3">
                                                <a
                                                    href={
                                                        certificationDocumentUrl
                                                    }
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="flex min-w-0 items-center gap-2 text-sm font-medium text-primary hover:underline"
                                                >
                                                    <FileText className="h-4 w-4 shrink-0" />
                                                    <span className="truncate">
                                                        Lihat bukti sertifikat
                                                    </span>
                                                </a>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-7 w-7 shrink-0 text-destructive hover:text-destructive"
                                                    onClick={() =>
                                                        form.setValue(
                                                            "certification.documentUrl",
                                                            "",
                                                        )
                                                    }
                                                    title="Hapus bukti sertifikat"
                                                >
                                                    <X className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        ) : (
                                            <DocumentDropzone
                                                onUploadComplete={(url) =>
                                                    form.setValue(
                                                        "certification.documentUrl",
                                                        url,
                                                    )
                                                }
                                            />
                                        )}
                                        <p className="text-[10px] text-muted-foreground">
                                            Unggah dokumen sertifikat halal dalam
                                            format PDF (maks. 10MB).
                                        </p>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="certificationNotes">
                                            Catatan (Opsional)
                                        </Label>
                                        <textarea
                                            id="certificationNotes"
                                            rows={2}
                                            className="flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                                            placeholder="Catatan tambahan terkait sertifikasi..."
                                            {...form.register(
                                                "certification.notes",
                                            )}
                                        />
                                    </div>
                                </>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="border-none shadow-sm ring-1 ring-border/50">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-lg font-heading">
                                <BadgeCheck className="h-5 w-5 text-primary" />
                                Fasilitas Halal
                            </CardTitle>
                            <CardDescription>
                                Centang fasilitas halal yang tersedia di UMKM.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="mb-3 flex justify-end">
                                <ManagerFacilityQuickAdd
                                    scope="UMKM"
                                    onCreated={(facility) => {
                                        setMasterFacilities((current) => [
                                            ...current,
                                            facility,
                                        ]);
                                        form.setValue("facilityIds", [
                                            ...selectedFacilityIds,
                                            facility.id,
                                        ]);
                                    }}
                                />
                            </div>
                            <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 sm:grid-cols-3">
                                {masterFacilities.map((facility) => (
                                    <label
                                        key={facility.id}
                                        className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors ${
                                            selectedFacilityIds.includes(
                                                facility.id,
                                            )
                                                ? "border-emerald-300 bg-emerald-50"
                                                : "border-stone-200 bg-white hover:border-stone-300"
                                        }`}
                                    >
                                        <Checkbox
                                            checked={selectedFacilityIds.includes(
                                                facility.id,
                                            )}
                                            onCheckedChange={(checked) => {
                                                if (checked) {
                                                    form.setValue(
                                                        "facilityIds",
                                                        [
                                                            ...selectedFacilityIds,
                                                            facility.id,
                                                        ],
                                                    );
                                                } else {
                                                    form.setValue(
                                                        "facilityIds",
                                                        selectedFacilityIds.filter(
                                                            (id) =>
                                                                id !==
                                                                facility.id,
                                                        ),
                                                    );
                                                }
                                            }}
                                        />
                                        <span className="text-sm font-medium text-stone-700">
                                            {facility.name}
                                        </span>
                                    </label>
                                ))}
                                {masterFacilities.length === 0 && (
                                    <p className="col-span-full text-sm text-stone-500">
                                        Belum ada fasilitas UMKM. Tambahkan
                                        melalui halaman Manajemen Fasilitas.
                                    </p>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-none shadow-sm ring-1 ring-border/50">
                        <CardHeader>
                            <CardTitle className="text-lg font-heading">
                                Koordinat & Coverage
                            </CardTitle>
                            <CardDescription>
                                Koordinat menentukan destinasi yang mencakup
                                UMKM ini.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <p className="text-xs text-muted-foreground">
                                UMKM otomatis tampil pada destinasi yang radius
                                keterjangkauannya mencakup koordinat UMKM.
                            </p>

                            <div className="space-y-4">
                                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                    Koordinat UMKM
                                </Label>

                                <MapPicker
                                    latitude={form.watch("latitude") ?? null}
                                    longitude={form.watch("longitude") ?? null}
                                    onChange={(lat, lng) => {
                                        form.setValue("latitude", lat);
                                        form.setValue("longitude", lng);
                                    }}
                                />

                                <div className="grid gap-4 md:grid-cols-2 mt-2">
                                    <div className="space-y-2">
                                        <Label htmlFor="latitude">
                                            Latitude
                                        </Label>
                                        <Input
                                            id="latitude"
                                            type="number"
                                            step="any"
                                            placeholder="-6.2088"
                                            {...form.register("latitude", {
                                                valueAsNumber: true,
                                            })}
                                            onChange={(e) =>
                                                form.setValue(
                                                    "latitude",
                                                    e.target.value === ""
                                                        ? null
                                                        : Number(
                                                              e.target.value,
                                                          ),
                                                )
                                            }
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="longitude">
                                            Longitude
                                        </Label>
                                        <Input
                                            id="longitude"
                                            type="number"
                                            step="any"
                                            placeholder="106.8456"
                                            {...form.register("longitude", {
                                                valueAsNumber: true,
                                            })}
                                            onChange={(e) =>
                                                form.setValue(
                                                    "longitude",
                                                    e.target.value === ""
                                                        ? null
                                                        : Number(
                                                              e.target.value,
                                                          ),
                                                )
                                            }
                                        />
                                    </div>
                                </div>
                                {!form.watch("latitude") && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="w-full text-xs"
                                        onClick={() => {
                                            form.setValue(
                                                "latitude",
                                                DEFAULT_CENTER[0],
                                            );
                                            form.setValue(
                                                "longitude",
                                                DEFAULT_CENTER[1],
                                            );
                                        }}
                                    >
                                        <MapPin className="mr-2 h-3 w-3" />
                                        Gunakan Lokasi Default
                                    </Button>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="space-y-6">
                    <Card className="border-none shadow-sm ring-1 ring-border/50">
                        <CardHeader>
                            <CardTitle className="text-lg font-heading">
                                Foto UMKM
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ImageDropzone
                                folder="umkm"
                                multiple={true}
                                selectablePrimary
                                maxFiles={3}
                                value={(form.watch("images") ?? []).map(
                                    (img) => img.imageUrl,
                                )}
                                onChange={(urls) => {
                                    form.setValue(
                                        "images",
                                        urls.map((url) => ({ imageUrl: url })),
                                        { shouldDirty: true },
                                    );
                                }}
                            />
                            <p className="text-[10px] text-muted-foreground mt-4 text-center">
                                Unggah foto terbaik untuk menarik minat
                                pengunjung. Maksimal 3 foto.
                            </p>
                        </CardContent>
                    </Card>

                    <div className="flex flex-col gap-2">
                        <Button
                            type="submit"
                            className="w-full"
                            size="lg"
                            disabled={isPending}
                        >
                            {isPending && (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            )}
                            {initialData ? "Simpan Perubahan" : "Simpan UMKM"}
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            className="w-full"
                            onClick={() => void onSaveDraft()}
                            disabled={isPending}
                        >
                            Simpan Draft
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            className="w-full"
                            onClick={() => router.back()}
                            disabled={isPending}
                        >
                            Batal
                        </Button>
                    </div>
                </div>
            </div>
        </form>
    );
}
