import { z } from "@/lib/zod";

export const destinationSchema = z.object({
    name: z.string().min(2, "Nama destinasi minimal 2 karakter"),
    slug: z
        .string()
        .min(2, "Slug minimal 2 karakter")
        .regex(
            /^[a-z0-9-]+$/,
            "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung",
        )
        .optional(),
    categoryId: z.string().uuid("Pilih kategori yang valid"),
    coverageAreaId: z.string().nullable().optional(),
    description: z.any().optional(),
    address: z.string().min(5, "Alamat minimal 5 karakter"),
    city: z.string().min(2, "Kota minimal 2 karakter"),
    province: z.string().min(2, "Provinsi minimal 2 karakter"),
    latitude: z.number().optional(),
    longitude: z.number().optional(),
    maxReachabilityRadiusKm: z
        .number()
        .min(0, "Radius minimal 0 km")
        .max(100, "Radius maksimal 100 km")
        .default(5),
    images: z
        .preprocess(
            (val) => (val == null ? [] : val),
            z.array(z.object({ imageUrl: z.string() })),
        )
        .default([]),
    facilities: z
        .array(
            z.object({
                facilityId: z.string().min(1, "Pilih fasilitas yang valid"), // ponytail: uuid cek skip, FK di service; ketat lagi bila ID campur cuid/uuid perlu .uuid().or(.cuid())
                name: z.string().optional(),
                latitude: z.number().nullable(),
                longitude: z.number().nullable(),
                evidenceUrls: z
                    .array(z.string())
                    .min(1, "Minimal 1 bukti foto"),
            }),
        )
        .optional()
        .default([]),
});

export const destinationDraftSchema = destinationSchema.partial({
    address: true,
    city: true,
    province: true,
    description: true,
    latitude: true,
    longitude: true,
    maxReachabilityRadiusKm: true,
    images: true,
    facilities: true,
});

export type DestinationFormValues = z.infer<typeof destinationSchema>;
