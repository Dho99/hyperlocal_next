import { prisma } from "@/lib/prisma";
import type { ReportTargetType } from "@/lib/generated/prisma";

export type ManagerEntityType = "destination" | "umkm" | "accommodation";

export interface ManagerFeedbackEntity {
    id: string;
    name: string;
    slug: string;
    managerId: string | null;
    rating: number | null;
    reviewCount: number | null;
}

const REPORT_TARGET: Record<ManagerEntityType, ReportTargetType> = {
    destination: "DESTINATION",
    umkm: "UMKM",
    accommodation: "ACCOMMODATION",
};

export async function getManagerFeedbackEntity(
    type: ManagerEntityType,
    id: string,
): Promise<ManagerFeedbackEntity | null> {
    if (type === "destination") {
        return prisma.destination.findUnique({
            where: { id },
            select: {
                id: true,
                name: true,
                slug: true,
                managerId: true,
                rating: true,
                reviewCount: true,
            },
        });
    }
    if (type === "umkm") {
        return prisma.umkm.findUnique({
            where: { id },
            select: {
                id: true,
                name: true,
                slug: true,
                managerId: true,
                rating: true,
                reviewCount: true,
            },
        });
    }
    return prisma.accommodation.findUnique({
        where: { id },
        select: {
            id: true,
            name: true,
            slug: true,
            managerId: true,
            rating: true,
            reviewCount: true,
        },
    });
}

export async function getManagerEntityFeedback(
    type: ManagerEntityType,
    entity: ManagerFeedbackEntity,
) {
    const reviewWhere =
        type === "destination"
            ? { destinationId: entity.id }
            : type === "umkm"
              ? { umkmId: entity.id }
              : { accommodationId: entity.id };

    const [reviews, reports] = await Promise.all([
        prisma.review.findMany({
            where: reviewWhere,
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: 50,
            select: {
                id: true,
                rating: true,
                comment: true,
                createdAt: true,
                user: { select: { name: true, image: true } },
            },
        }),
        prisma.report.findMany({
            where: {
                targetType: REPORT_TARGET[type],
                targetId: { in: [entity.id, entity.slug] },
            },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: 50,
            select: {
                id: true,
                reason: true,
                description: true,
                status: true,
                createdAt: true,
                reporter: { select: { name: true } },
            },
        }),
    ]);

    return {
        entity: {
            id: entity.id,
            name: entity.name,
            slug: entity.slug,
            rating: entity.rating ?? 0,
            reviewCount: entity.reviewCount ?? 0,
        },
        reviews,
        reports,
        counts: {
            reviews: reviews.length,
            reports: reports.length,
        },
    };
}

export async function getEntityReportCounts(
    type: ManagerEntityType,
    entities: Array<{ id: string; slug: string }>,
): Promise<Map<string, number>> {
    const ids = entities.map((entity) => entity.id);
    const slugs = entities.map((entity) => entity.slug);
    if (ids.length === 0) return new Map();

    const rows = await prisma.report.groupBy({
        by: ["targetId"],
        where: {
            targetType: REPORT_TARGET[type],
            targetId: { in: [...ids, ...slugs] },
        },
        _count: { _all: true },
    });
    const countByRef = new Map(
        rows.map((row) => [row.targetId, row._count._all]),
    );

    return new Map(
        entities.map((entity) => [
            entity.id,
            (countByRef.get(entity.id) ?? 0) +
                (countByRef.get(entity.slug) ?? 0),
        ]),
    );
}
