"use client";

import { useTransition, useEffect, useState, useCallback } from "react";
import { useForm, FormProvider } from "react-hook-form";
import type { Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
    accommodationDraftSchema,
    accommodationSchema,
} from "@/lib/validations/accommodation.schema";
import type { Accommodation, AccommodationFormValues } from "@/types/accommodation";
import { createAccommodation, updateAccommodation } from "@/lib/api/accommodation";
import { getApiErrorMessage } from "@/lib/api-error";
import { getFacilities } from "@/lib/api/facility";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Building2, MapPin } from "lucide-react";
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
import { TiptapEditor } from "@/components/editor/tiptap-editor";
import { ImageDropzone } from "@/components/upload/image-dropzone";
import { ManagerFacilityQuickAdd } from "@/components/facilities/manager-facility-quick-add";
import { AxiosError } from "axios";
import {
    FormField,
    FormControl,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import type { Facility } from "@/types/fasilitas";

interface AccommodationFormProps {
    initialData?: Accommodation;
    redirectTo?: string;
}

export function AccommodationForm({ initialData, redirectTo }: AccommodationFormProps) {
    const [isPending, startTransition] = useTransition();
    const [masterFacilities, setMasterFacilities] = useState<Facility[]>([]);
    const router = useRouter();

    useEffect(() => {
        getFacilities("ACCOMMODATION").then(setMasterFacilities).catch(() => toast.error("Gagal memuat data fasilitas"));
    }, []);

    const form = useForm<AccommodationFormValues>({
        resolver: zodResolver(accommodationSchema) as unknown as Resolver<AccommodationFormValues>,
        defaultValues: {
            name: initialData?.name || "",
            description: initialData?.description ?? null,
            address: initialData?.address || "",
            city: initialData?.city || "",
            province: initialData?.province || "",
            latitude:
                initialData?.latitude != null
                    ? Number(initialData.latitude)
                    : undefined,
            longitude:
                initialData?.longitude != null
                    ? Number(initialData.longitude)
                    : undefined,
            phone: initialData?.phone || "",
            website: initialData?.website || "",
            estimatedCost: initialData?.estimatedCost ? Number(initialData.estimatedCost) : null,
            // Foto utama di urutan pertama agar sesuai dengan galeri di form
            images: [...(initialData?.images ?? [])]
                .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
                .map((img) => ({ imageUrl: img.imageUrl, isPrimary: img.isPrimary, caption: img.caption ?? "" })),
            facilityIds: initialData?.facilities?.map((f) => f.facilityId) || [],
        },
    });

    async function onSubmit(values: AccommodationFormValues) {
        startTransition(async () => {
            try {
                if (initialData) {
                    await updateAccommodation(initialData.id, values);
                    toast.success("Penginapan berhasil diperbarui");
                } else {
                    await createAccommodation(values);
                    toast.success("Penginapan berhasil ditambahkan");
                }
                router.push(redirectTo ?? "/accommodations");
                router.refresh();
            } catch (err) {
                if (err instanceof AxiosError) {
                    toast.error(getApiErrorMessage(err.response?.data) || "Terjadi kesalahan saat menyimpan");
                } else {
                    toast.error("Terjadi kesalahan saat menyimpan");
                }
            }
        });
    }

    async function onSaveDraft() {
        const parsed = accommodationDraftSchema.safeParse(form.getValues());
        if (!parsed.success) {
            toast.error(
                parsed.error.issues[0]?.message ??
                    "Lengkapi nama penginapan sebelum menyimpan draft.",
            );
            return;
        }

        startTransition(async () => {
            try {
                if (initialData) {
                    await updateAccommodation(
                        initialData.id,
                        parsed.data as AccommodationFormValues,
                        { draft: true },
                    );
                    toast.success("Draft penginapan disimpan");
                    router.refresh();
                } else {
                    const saved = await createAccommodation(
                        parsed.data as AccommodationFormValues,
                        { draft: true },
                    );
                    toast.success("Draft penginapan disimpan");
                    router.replace(
                        `${redirectTo ?? "/accommodations"}/${saved.id}/edit`,
                    );
                }
            } catch (err) {
                toast.error(
                    err instanceof AxiosError
                        ? getApiErrorMessage(err.response?.data) ||
                              "Gagal menyimpan draft"
                        : "Gagal menyimpan draft",
                );
            }
        });
    }

    const selectedFacilityIds = form.watch("facilityIds") || [];
const imageUrls = (form.watch("images") || []).map((img) => img.imageUrl);

const handleImagesChange = useCallback((urls: string[]) => {
    // Urutan pertama = foto utama; caption foto yang sudah ada dipertahankan
    const byUrl = new Map((form.getValues("images") || []).map((img) => [img.imageUrl, img]));
    const next = urls.map((url, idx) => ({
        ...(byUrl.get(url) ?? { imageUrl: url }),
        isPrimary: idx === 0,
    }));
    form.setValue("images", next, { shouldDirty: true });
}, [form]);

    return (
        <FormProvider {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Building2 className="size-5" />
                                Informasi Penginapan
                            </CardTitle>
                            <CardDescription>Data dasar penginapan</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <FormField
                                control={form.control}
                                name="name"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Nama Penginapan</FormLabel>
                                        <FormControl>
                                            <Input {...field} placeholder="Nama penginapan" />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="phone"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Nomor Telepon</FormLabel>
                                        <FormControl>
                                            <Input {...field} value={field.value ?? ""} placeholder="08xxxx" />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="website"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Website</FormLabel>
                                        <FormControl>
                                            <Input {...field} value={field.value ?? ""} placeholder="https://" />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="estimatedCost"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Estimasi Harga (Rp)</FormLabel>
                                        <FormControl>
                                            <Input
                                                type="number"
                                                min={0}
                                                placeholder="Contoh: 150000"
                                                value={field.value ?? ""}
                                                onChange={(e) => field.onChange(e.target.value === "" ? null : Number(e.target.value))}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <MapPin className="size-5" />
                                Lokasi
                            </CardTitle>
                            <CardDescription>Alamat dan koordinat penginapan</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <FormField
                                control={form.control}
                                name="address"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Alamat</FormLabel>
                                        <FormControl>
                                            <Input {...field} value={field.value ?? ""} placeholder="Jl. Contoh No. 1" />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
                                <FormField
                                    control={form.control}
                                    name="city"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Kota</FormLabel>
                                            <FormControl>
                                                <Input {...field} value={field.value ?? ""} placeholder="Kota" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="province"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Provinsi</FormLabel>
                                            <FormControl>
                                                <Input {...field} value={field.value ?? ""} placeholder="Provinsi" />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>
                            <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
                                <FormField
                                    control={form.control}
                                    name="latitude"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Latitude</FormLabel>
                                            <FormControl>
                                                <Input type="number" step="any" value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="longitude"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Longitude</FormLabel>
                                            <FormControl>
                                                <Input type="number" step="any" value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>
                            <MapPicker
                                latitude={form.watch("latitude") ?? null}
                                longitude={form.watch("longitude") ?? null}
                                onChange={(lat: number, lng: number) => {
                                    form.setValue("latitude", lat);
                                    form.setValue("longitude", lng);
                                }}
                            />
                            <p className="text-xs text-muted-foreground">
                                Penginapan otomatis tampil pada destinasi yang
                                radius keterjangkauannya mencakup koordinat ini.
                            </p>
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Deskripsi</CardTitle>
                        <CardDescription>Informasi lengkap tentang penginapan</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <FormField
                            control={form.control}
                            name="description"
                            render={({ field }) => (
                                <FormItem>
                                    <FormControl>
                                        <TiptapEditor
                                            value={field.value}
                                            onChange={(value: unknown) => field.onChange(value)}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Fasilitas Halal</CardTitle>
                        <CardDescription>Pilih fasilitas halal yang tersedia</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="mb-3 flex justify-end">
                            <ManagerFacilityQuickAdd
                                scope="ACCOMMODATION"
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
                                    className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                                        selectedFacilityIds.includes(facility.id)
                                            ? "border-emerald-300 bg-emerald-50"
                                            : "border-stone-200 bg-white hover:border-stone-300"
                                    }`}
                                >
                                    <Checkbox
                                        checked={selectedFacilityIds.includes(facility.id)}
                                        onCheckedChange={(checked) => {
                                            if (checked) {
                                                form.setValue("facilityIds", [...selectedFacilityIds, facility.id]);
                                            } else {
                                                form.setValue("facilityIds", selectedFacilityIds.filter((id: string) => id !== facility.id));
                                            }
                                        }}
                                    />
                                    <span className="text-sm font-medium text-stone-700">{facility.name}</span>
                                </label>
                            ))}
                            {masterFacilities.length === 0 && (
                                <p className="text-sm text-stone-500 col-span-full">
                                    Belum ada fasilitas penginapan. Tambahkan
                                    melalui halaman Manajemen Fasilitas.
                                </p>
                            )}
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Foto</CardTitle>
                        <CardDescription>Upload foto penginapan</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <ImageDropzone
                            folder="accommodations"
                            multiple
                            selectablePrimary
                            maxFiles={5}
                            value={imageUrls}
                            onChange={handleImagesChange}
                        />
                    </CardContent>
                </Card>

                <div className="flex justify-end gap-4">
                    <Button type="button" variant="outline" onClick={() => router.back()} disabled={isPending}>
                        Batal
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => void onSaveDraft()}
                        disabled={isPending}
                    >
                        Simpan Draft
                    </Button>
                    <Button type="submit" disabled={isPending} className="bg-emerald-700 hover:bg-emerald-800 text-white">
                        {isPending && <Loader2 className="size-4 animate-spin mr-2" />}
                        {initialData ? "Simpan Perubahan" : "Tambah Penginapan"}
                    </Button>
                </div>
            </form>
        </FormProvider>
    );
}
