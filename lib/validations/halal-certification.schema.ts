import { z } from "@/lib/zod";
import { CertificationStatus } from "@/lib/generated/prisma";
import { isPdfDocumentUrl } from "@/lib/utils/pdf-document";

const certificateDocumentUrl = z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine(
        (value) => !value || isPdfDocumentUrl(value),
        "Dokumen sertifikat harus berupa PDF",
    );

export const createCertificationSchema = z.object({
    umkmId: z.string().min(1, { message: "UMKM ID wajib diisi" }),
    certificateNo: z.string().optional().or(z.literal("")).nullable(),
    issuer: z.string().optional().or(z.literal("")).nullable(),
    issuedAt: z.date().optional().nullable(),
    expiredAt: z.date().optional().nullable(),
    status: z.nativeEnum(CertificationStatus),
    documentUrl: certificateDocumentUrl,
});

export const updateCertificationSchema = createCertificationSchema.partial();

export type CreateCertificationInput = z.infer<typeof createCertificationSchema>;
export type UpdateCertificationInput = z.infer<typeof updateCertificationSchema>;
