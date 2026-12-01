import { z } from "@/lib/zod";
import { isPdfDocumentUrl } from "@/lib/utils/pdf-document";

export const UMKM_CERTIFICATION_STATUSES = [
    "VALID",
    "PENDING",
    "EXPIRED",
    "REVOKED",
] as const;

/**
 * Halal certification data attached to a UMKM. `hasCertification: false`
 * means the business has no certificate at all (status "Belum ada").
 */
export const umkmCertificationSchema = z
    .object({
        hasCertification: z.boolean(),
        certificateNo: z.string().trim().max(120).optional().nullable(),
        issuer: z.string().trim().max(150).optional().nullable(),
        issuedAt: z.string().optional().nullable(),
        expiredAt: z.string().optional().nullable(),
        status: z.enum(UMKM_CERTIFICATION_STATUSES).optional(),
        documentUrl: z.string().trim().optional().nullable(),
        notes: z.string().trim().max(500).optional().nullable(),
    })
    .superRefine((value, ctx) => {
        if (
            value.hasCertification &&
            value.documentUrl &&
            !isPdfDocumentUrl(value.documentUrl)
        ) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["documentUrl"],
                message: "Bukti sertifikat harus berupa dokumen PDF",
            });
        }
    });

export type UmkmCertificationValues = z.infer<
    typeof umkmCertificationSchema
>;

export const umkmSchema = z.object({
    name: z.string().min(2, "Nama UMKM minimal 2 karakter"),
    slug: z
        .string()
        .min(2, "Slug minimal 2 karakter")
        .regex(
            /^[a-z0-9-]+$/,
            "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung",
        ),
    owner: z
        .preprocess(
            (v) => (typeof v === "string" && v.trim() === "" ? null : v),
            z.string().min(2, "Nama pemilik minimal 2 karakter").nullable().optional(),
        ),
    destinationId: z
        .string()
        .uuid("Pilih destinasi yang valid")
        .optional()
        .nullable(),
    coverageAreaId: z.string().nullable().optional(),
    categoryId: z
        .string()
        .uuid("Pilih kategori yang valid")
        .optional()
        .nullable(),
    description: z
        .string()
        .min(10, "Deskripsi minimal 10 karakter")
        .optional()
        .nullable(),
    address: z
        .string()
        .min(5, "Alamat minimal 5 karakter")
        .optional()
        .nullable(),
    phone: z
        .string()
        .min(10, "Nomor telepon minimal 10 karakter")
        .optional()
        .nullable(),
    estimatedCost: z.number().positive("Harga harus positif").optional().nullable(),
    latitude: z.number().optional().nullable(),
    longitude: z.number().optional().nullable(),
    images: z.array(z.object({ imageUrl: z.string() })).optional(),
    facilityIds: z.array(z.string().uuid()).optional(),
    certification: umkmCertificationSchema.optional().nullable(),
});

export type UmkmFormValues = z.infer<typeof umkmSchema>;
