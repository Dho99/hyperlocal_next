import { prisma } from "@/lib/prisma";
import { getErrorMessage } from "@/lib/api-error";
import { deleteDestination } from "@/lib/services/destination-service";
import { deleteAccommodation } from "@/lib/services/accommodation-service";
import { deleteUmkm } from "@/lib/services/umkm-service";
import { deleteCategory } from "@/lib/services/category-service";
import { deleteFacility } from "@/lib/services/facility-service";
import { deleteReport } from "@/lib/services/report-service";
import { deleteSurveyResponse } from "@/lib/services/survey-service";
import { clearCoverageAreaCache } from "@/lib/services/coverage-area-service";

export type BulkDeleteEntity =
    | "destination"
    | "accommodation"
    | "umkm"
    | "category"
    | "facility"
    | "coverageArea"
    | "user"
    | "report"
    | "survey"
    | "validation"
    | "certification";

export interface BulkDeleteResult {
    deleted: number;
    failed: Array<{ id: string; reason: string }>;
}

export type ManagerBulkDeleteEntity =
    | "destination"
    | "accommodation"
    | "umkm";

const ENTITY_MANAGER_TYPE: Record<
    ManagerBulkDeleteEntity,
    "DESTINATION" | "UMKM" | "ACCOMMODATION"
> = {
    destination: "DESTINATION",
    accommodation: "ACCOMMODATION",
    umkm: "UMKM",
};

const MAX_BATCH_SIZE = 100;

function failureReason(error: unknown): string {
    const code =
        typeof error === "object" && error !== null && "code" in error
            ? (error as { code?: string }).code
            : undefined;
    if (code === "P2003") return "Masih dipakai oleh data lain";
    if (code === "P2025") return "Data tidak ditemukan";
    return getErrorMessage(error);
}

async function deleteUser(id: string, actorId: string) {
    if (id === actorId) {
        throw new Error("Tidak dapat menghapus akun sendiri");
    }

    const target = await prisma.user.findUnique({
        where: { id },
        select: {
            id: true,
            role: true,
            _count: {
                select: {
                    managedDestinations: true,
                    managedUmkms: true,
                    managedAccommodations: true,
                },
            },
        },
    });
    if (!target) throw new Error("User tidak ditemukan");

    if (target.role === "admin") {
        const adminCount = await prisma.user.count({
            where: { role: "admin" },
        });
        if (adminCount <= 1) {
            throw new Error("Admin terakhir tidak dapat dihapus");
        }
    }

    const managedEntityCount =
        target._count.managedDestinations +
        target._count.managedUmkms +
        target._count.managedAccommodations;
    if (managedEntityCount > 0) {
        throw new Error(
            "Pengelola masih memiliki entitas. Pindahkan entitas terlebih dahulu.",
        );
    }

    await prisma.user.delete({ where: { id } });
}

async function deleteOne(
    entity: BulkDeleteEntity,
    id: string,
    actorId: string,
) {
    switch (entity) {
        case "destination":
            return deleteDestination(id);
        case "accommodation":
            return deleteAccommodation(id);
        case "umkm":
            return deleteUmkm(id);
        case "category":
            return deleteCategory(id);
        case "facility":
            return deleteFacility(id);
        case "coverageArea":
            await prisma.coverageArea.delete({ where: { id } });
            clearCoverageAreaCache();
            return;
        case "user":
            return deleteUser(id, actorId);
        case "report":
            return deleteReport(id);
        case "survey":
            return deleteSurveyResponse(id);
        case "validation":
            return prisma.halalValidation.delete({ where: { id } });
        case "certification":
            return prisma.halalCertification.delete({ where: { id } });
    }
}

export async function bulkDeleteEntities(
    entity: BulkDeleteEntity,
    ids: string[],
    actorId: string,
): Promise<BulkDeleteResult> {
    const uniqueIds = [...new Set(ids)].slice(0, MAX_BATCH_SIZE);
    const failed: Array<{ id: string; reason: string }> = [];
    let deleted = 0;

    for (const id of uniqueIds) {
        try {
            await deleteOne(entity, id, actorId);
            deleted += 1;
        } catch (error: unknown) {
            failed.push({
                id,
                reason: failureReason(error),
            });
        }
    }

    return { deleted, failed };
}

async function getEntityManagerId(
    entity: ManagerBulkDeleteEntity,
    id: string,
): Promise<{ found: boolean; managerId: string | null }> {
    if (entity === "destination") {
        const row = await prisma.destination.findUnique({
            where: { id },
            select: { managerId: true },
        });
        return { found: Boolean(row), managerId: row?.managerId ?? null };
    }
    if (entity === "umkm") {
        const row = await prisma.umkm.findUnique({
            where: { id },
            select: { managerId: true },
        });
        return { found: Boolean(row), managerId: row?.managerId ?? null };
    }
    const row = await prisma.accommodation.findUnique({
        where: { id },
        select: { managerId: true },
    });
    return { found: Boolean(row), managerId: row?.managerId ?? null };
}

export async function bulkDeleteOwnedEntities(
    entity: ManagerBulkDeleteEntity,
    ids: string[],
    actor: {
        id: string;
        role: string;
        managerType: string | null;
    },
): Promise<BulkDeleteResult> {
    const uniqueIds = [...new Set(ids)].slice(0, MAX_BATCH_SIZE);
    const failed: Array<{ id: string; reason: string }> = [];
    let deleted = 0;

    for (const id of uniqueIds) {
        try {
            const target = await getEntityManagerId(entity, id);
            if (!target.found) {
                throw new Error("Data tidak ditemukan");
            }

            const allowed =
                actor.role === "admin" ||
                (actor.role === "manager" &&
                    actor.managerType === ENTITY_MANAGER_TYPE[entity] &&
                    target.managerId === actor.id);
            if (!allowed) {
                throw new Error("Bukan entitas milik Anda");
            }

            await deleteOne(entity, id, actor.id);
            deleted += 1;
        } catch (error: unknown) {
            failed.push({
                id,
                reason: failureReason(error),
            });
        }
    }

    return { deleted, failed };
}