import { prisma } from "@/lib/prisma";
import { displayRatingMetrics } from "@/lib/utils/rating-display";
import { makeUniqueSlug, slugifyName } from "@/lib/utils/slug";
import type { Prisma } from "@/lib/generated/prisma";
import type {
    HalalCertification,
    Umkm,
    UmkmFormValues,
    UmkmHalalFacility,
} from "@/types/umkm";
import type { UmkmCertificationValues } from "@/lib/validations/umkm.schema";
import type { PublicReview } from "@/types/review";
import { calculateHalalScoreFromWeights } from "@/lib/utils/calculate-halal-score";
import { deleteReportsForTarget } from "@/lib/services/report-service";
import {
    withCursorPagination,
    CursorPaginationParams,
} from "@/lib/pagination/cursorPagination";

const TRIAGE_NOTE =
    "PERLU ATENSI KHUSUS: Skor awal di bawah ambang batas minimal ekosistem.";

async function validateUmkmCategory(
    categoryId: string | null | undefined,
): Promise<void> {
    if (!categoryId) return;
    const category = await prisma.category.findUnique({
        where: { id: categoryId },
        select: { type: true },
    });
    if (!category) throw new Error("Kategori tidak ditemukan");
    if (category.type !== "UMKM") {
        throw new Error(
            "Kategori yang dipilih bukan kategori UMKM. Pilih kategori dengan tipe UMKM.",
        );
    }
}

function parseDateInput(value?: string | null): Date | null {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Maps the admin form certification payload to HalalCertification columns.
 * Empty strings are stored as null so the unique certificate number does not
 * collide on empty values.
 */
function buildCertificationData(input: UmkmCertificationValues) {
    return {
        certificateNo: input.certificateNo?.trim() || null,
        issuer: input.issuer?.trim() || null,
        issuedAt: parseDateInput(input.issuedAt),
        expiredAt: parseDateInput(input.expiredAt),
        status: input.status ?? "VALID",
        documentUrl: input.documentUrl?.trim() || null,
        notes: input.notes?.trim() || null,
    };
}

/**
 * Creates, updates, or removes the UMKM's primary halal certification. The
 * oldest row is treated as the record managed by admin/surveyor, so repeated
 * saves never pile up duplicate certifications.
 */
export async function syncUmkmCertification(
    tx: Prisma.TransactionClient,
    umkmId: string,
    certification: UmkmCertificationValues,
) {
    const existing = await tx.halalCertification.findFirst({
        where: { umkmId },
        orderBy: { createdAt: "asc" },
        select: { id: true },
    });

    if (!certification.hasCertification) {
        if (existing) {
            await tx.halalCertification.delete({ where: { id: existing.id } });
        }
        return;
    }

    if (existing) {
        await tx.halalCertification.update({
            where: { id: existing.id },
            data: buildCertificationData(certification),
        });
        return;
    }

    await tx.halalCertification.create({
        data: {
            umkmId,
            ...buildCertificationData(certification),
        },
    });
}

function serializeUmkm(raw: unknown): Umkm {
    const umkm = raw as Umkm & {
        latitude: unknown | null;
        longitude: unknown | null;
        certifications?: Array<Record<string, unknown>>;
        umkmHalalFacilities?: UmkmHalalFacility[];
    };
    return {
        ...umkm,
        ...displayRatingMetrics(umkm),
        latitude: umkm.latitude ? Number(umkm.latitude) : null,
        longitude: umkm.longitude ? Number(umkm.longitude) : null,
        createdAt: umkm.createdAt,
        updatedAt: umkm.updatedAt,
        facilities: umkm.umkmHalalFacilities ?? [],
        certifications: umkm.certifications?.map(
            (cert: HalalCertification) => ({
                ...cert,
                issuedAt: cert.issuedAt,
                expiredAt: cert.expiredAt,
                createdAt: cert.createdAt,
                updatedAt: cert.updatedAt,
                validations: cert.validations?.map((val) => ({
                    ...val,
                    validatedAt: val.validatedAt,
                    createdAt: val.createdAt,
                    updatedAt: val.updatedAt,
                })),
            }),
        ),
    };
}

export async function getPaginatedUmkms(
    params: CursorPaginationParams & {
        categoryId?: string;
        categorySlug?: string;
        search?: string;
        areaId?: string;
        scope?: "admin" | "public";
        validationStatus?: string;
        halalGrade?: string;
        minRating?: number;
    },
) {
    const validationStatuses = params.validationStatus
        ? params.validationStatus.split(",").filter(Boolean)
        : undefined;
    const halalGrades = params.halalGrade
        ? params.halalGrade.split(",").filter(Boolean)
        : undefined;
    const scopeOr = params.scope === "public"
        ? [{ coverageAreaId: null }, { coverageArea: { isActive: true } }]
        : undefined;

    return withCursorPagination(
        async (take, cursor, skip) => {
            const andConditions: Prisma.UmkmWhereInput[] = [];

            if (scopeOr) {
                andConditions.push({ OR: scopeOr });
            }

            if (params.scope === "public") {
                andConditions.push({ validationStatus: { not: "DRAFT" } });
            }

            if (params.search) {
                andConditions.push({
                    OR: [
                        { name: { contains: params.search, mode: "insensitive" } },
                        {
                            address: {
                                contains: params.search,
                                mode: "insensitive",
                            },
                        },
                    ],
                });
            }

            if (halalGrades && halalGrades.length > 0) {
                andConditions.push({
                    OR: halalGrades.map((grade) => {
                        if (grade === "certified") {
                            return { certifications: { some: { status: "VALID" } } };
                        }
                        if (grade === "friendly") {
                            return {
                                validationStatus: "APPROVED",
                                certifications: { none: { status: "VALID" } },
                            };
                        }
                        if (grade === "pending") {
                            return { certifications: { some: { status: "PENDING" } } };
                        }
                        return {
                            validationStatus: { not: "APPROVED" },
                            certifications: {
                                none: { status: { in: ["VALID", "PENDING"] } },
                            },
                        };
                    }),
                });
            }

            if (params.minRating != null) {
                andConditions.push({ rating: { gte: params.minRating } });
            }

            const umkms = await prisma.umkm.findMany({
                take,
                skip,
                cursor: cursor ? { id: cursor } : undefined,
                where: {
                    ...((!params.categoryId &&
                        (!params.categorySlug ||
                            params.categorySlug === "Semua")) && {
                        OR: [
                            { category: { type: "UMKM" } },
                            { categoryId: null },
                        ],
                    }),
                    ...(params.categoryId && { categoryId: params.categoryId }),
                    ...(params.categorySlug && params.categorySlug !== "Semua" && {
                        category: { slug: params.categorySlug },
                    }),
                    ...(params.areaId && { coverageAreaId: params.areaId }),
                    ...(validationStatuses && {
                        validationStatus: { in: validationStatuses },
                    }),
                    ...(andConditions.length > 1 && { AND: andConditions }),
                    ...(andConditions.length === 1 && andConditions[0] as Prisma.UmkmWhereInput),
                },
                include: {
                    category: true,
                    images: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
                    certifications: {
                        orderBy: { createdAt: "asc" },
                        include: {
                            validations: true,
                        },
                    },
                },
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            });

            return umkms.map((u) => serializeUmkm(u));
        },
        params,
        "UMKMs fetched successfully",
    );
}

export async function getUmkms(scope?: "admin" | "public") {
    const umkms = await prisma.umkm.findMany({
        where: {
            ...(scope === "public" && {
                validationStatus: { not: "DRAFT" },
                OR: [
                    { coverageAreaId: null },
                    { coverageArea: { isActive: true } },
                ],
            }),
        },
        include: {
            category: true,
            images: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
            certifications: {
                orderBy: { createdAt: "asc" },
                include: {
                    validations: true,
                },
            },
        },
        orderBy: { createdAt: "desc" },
    });

    return umkms.map((umkm) => serializeUmkm(umkm));
}

export async function getUmkm(id: string, scope?: "admin" | "public") {
    const umkm = await prisma.umkm.findUnique({
        where: {
            id,
            ...(scope === "public" && {
                validationStatus: { not: "DRAFT" },
                OR: [
                    { coverageAreaId: null },
                    { coverageArea: { isActive: true } },
                ],
            }),
        },
        include: {
            category: true,
            images: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
            umkmHalalFacilities: {
                include: { facility: true },
            },
            certifications: {
                orderBy: { createdAt: "asc" },
                include: {
                    validations: {
                        include: {
                            evidences: true,
                        },
                    },
                },
            },
        },
    });

    return umkm ? serializeUmkm(umkm) : null;
}

export async function createUmkm(
    values: UmkmFormValues,
    options?: { draft?: boolean },
) {
    const draft = options?.draft === true;
    const { images, certification, facilityIds, ...data } = values;
    delete data.slug;
    await validateUmkmCategory(data.categoryId);
    const existingSlugs = await prisma.umkm.findMany({ select: { slug: true } });
    const slug = makeUniqueSlug(
        slugifyName(data.name),
        new Set(existingSlugs.map((item) => item.slug)),
    );

    let halalScore = 0;
    if (facilityIds && facilityIds.length > 0) {
        const masterFacilities = await prisma.halalFacility.findMany({
            where: { id: { in: facilityIds }, scope: "UMKM" },
        });
        if (masterFacilities.length !== new Set(facilityIds).size) {
            throw new Error(
                "Fasilitas yang dipilih bukan fasilitas UMKM yang valid",
            );
        }
        const facilityWeights = masterFacilities.map((mf) => ({
            facilityType: mf.facilityType,
            weight: mf.weight ?? 0,
        }));
        halalScore = calculateHalalScoreFromWeights(facilityWeights);
    }

    const umkm = await prisma.umkm.create({
        data: {
            ...data,
            slug,
            validationStatus: draft ? "DRAFT" : "PENDING",
            images: images
                ? {
                      create: images.map((img, idx) => ({
                          imageUrl: img.imageUrl,
                          isPrimary: idx === 0,
                          caption: `Foto ${idx + 1}`,
                      })),
                  }
                : undefined,
            ...(certification?.hasCertification
                ? {
                      certifications: {
                          create: buildCertificationData(certification),
                      },
                  }
                : {}),
            ...(facilityIds && facilityIds.length > 0
                ? {
                      umkmHalalFacilities: {
                          create: facilityIds.map((fid) => ({
                              facilityId: fid,
                          })),
                      },
                  }
                : {}),
            ...(halalScore < 50 && facilityIds && facilityIds.length > 0
                ? { surveyorNote: TRIAGE_NOTE }
                : {}),
        },
        include: {
            category: true,
            images: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
            umkmHalalFacilities: {
                include: { facility: true },
            },
            certifications: {
                orderBy: { createdAt: "asc" },
                include: { validations: true },
            },
        },
    });

    return serializeUmkm(umkm);
}

export async function updateUmkm(
    id: string,
    values: UmkmFormValues,
    options?: { draft?: boolean },
) {
    const draft = options?.draft === true;
    const { images, certification, facilityIds, ...data } = values;
    delete data.slug;
    await validateUmkmCategory(data.categoryId);

    if (facilityIds && facilityIds.length > 0) {
        const validCount = await prisma.halalFacility.count({
            where: { id: { in: facilityIds }, scope: "UMKM" },
        });
        if (validCount !== new Set(facilityIds).size) {
            throw new Error(
                "Fasilitas yang dipilih bukan fasilitas UMKM yang valid",
            );
        }
    }

    const umkm = await prisma.$transaction(async (tx) => {
        // Delete old images if new ones are provided
        if (images) {
            await tx.umkmImage.deleteMany({
                where: { umkmId: id },
            });
        }

        if (certification) {
            await syncUmkmCertification(tx, id, certification);
        }

        if (facilityIds !== undefined) {
            await tx.umkmHalalFacility.deleteMany({
                where: { umkmId: id, facilityId: { notIn: facilityIds } },
            });

            const existing = await tx.umkmHalalFacility.findMany({
                where: { umkmId: id },
                select: { facilityId: true },
            });
            const existingIds = new Set(existing.map((f) => f.facilityId));
            const missing = facilityIds.filter((fid) => !existingIds.has(fid));

            if (missing.length > 0) {
                await tx.umkmHalalFacility.createMany({
                    data: missing.map((facilityId) => ({
                        umkmId: id,
                        facilityId,
                    })),
                });
            }
        }

        return await tx.umkm.update({
            where: { id },
            data: {
                ...data,
                validationStatus: draft ? "DRAFT" : "PENDING",
                images: images
                    ? {
                          create: images.map((img, idx) => ({
                              imageUrl: img.imageUrl,
                              isPrimary: idx === 0,
                              caption: `Foto ${idx + 1}`,
                          })),
                      }
                    : undefined,
            },
            include: {
                category: true,
                images: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
                umkmHalalFacilities: {
                    include: { facility: true },
                },
                certifications: {
                    orderBy: { createdAt: "asc" },
                    include: { validations: true },
                },
            },
        });
    });

    return serializeUmkm(umkm);
}
export async function deleteUmkm(id: string) {
    const umkm = await prisma.umkm.findUnique({
        where: { id },
        select: { slug: true },
    });

    return await prisma.$transaction(async (tx) => {
        await deleteReportsForTarget(tx, "UMKM", [id, umkm?.slug ?? ""]);
        return tx.umkm.delete({
            where: { id },
        });
    });
}

export interface FacilityInfo {
    id: string;
    name: string;
    instanceName: string | null;
    type: string | null;
}

export interface UmkmDetail extends Umkm {
    reviews: PublicReview[];
    destinationFacilities: FacilityInfo[];
}

export async function getUmkmDetail(idOrSlug: string, scope?: "admin" | "public") {
    const isUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
            idOrSlug,
        );
    const umkm = await prisma.umkm.findFirst({
        where: {
            ...(isUuid ? { id: idOrSlug } : { slug: idOrSlug }),
            ...(scope === "public" && {
                validationStatus: { not: "DRAFT" },
                OR: [
                    { coverageAreaId: null },
                    { coverageArea: { isActive: true } },
                ],
            }),
        },
        include: {
            category: true,
            images: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
            umkmHalalFacilities: {
                include: {
                    facility: true,
                },
            },
            certifications: {
                orderBy: { createdAt: "asc" },
                include: {
                    validations: {
                        include: {
                            evidences: true,
                        },
                    },
                },
            },
            reviews: {
                include: {
                    user: {
                        select: { id: true, name: true, image: true },
                    },
                    sentiment: true,
                },
                orderBy: { createdAt: "desc" },
                take: 10,
            },
        },
    });

    if (!umkm) return null;

    const facilities: FacilityInfo[] =
        umkm.umkmHalalFacilities?.map((row) => ({
            id: row.facility.id,
            name: row.facility.name,
            instanceName: row.name,
            type: row.facility.facilityType,
        })) || [];

    const reviews: PublicReview[] = umkm.reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.createdAt,
        user: { id: r.user.id, name: r.user.name, image: r.user.image },
        sentiment: r.sentiment ? { label: r.sentiment.label } : null,
    }));

    const serialized = serializeUmkm(umkm);

    return {
        ...serialized,
        reviews,
        destinationFacilities: facilities,
    } as UmkmDetail;
}
