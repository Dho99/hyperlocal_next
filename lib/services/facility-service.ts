import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/lib/generated/prisma";
import type { FacilityScope } from "@/lib/config/facility-scopes";
import type {
    CreateFacilityInput,
    UpdateFacilityInput,
} from "@/types/fasilitas";
import {
    withCursorPagination,
    CursorPaginationParams,
} from "@/lib/pagination/cursorPagination";

export async function getFacilities(scope?: FacilityScope) {
    return await prisma.halalFacility.findMany({
        where: scope ? { scope } : undefined,
        orderBy: {
            updatedAt: "desc",
        },
    });
}

export async function getPaginatedFacilities(
    params: CursorPaginationParams & {
        search?: string;
        facilityType?: string;
        scope?: FacilityScope;
    },
) {
    return withCursorPagination(
        async (take, cursor, skip) => {
            const andConditions: Prisma.HalalFacilityWhereInput[] = [];
            if (params.search) {
                andConditions.push({
                    name: {
                        contains: params.search,
                        mode: "insensitive",
                    },
                });
            }
            if (params.facilityType) {
                andConditions.push({ facilityType: params.facilityType });
            }
            if (params.scope) {
                andConditions.push({ scope: params.scope });
            }

            return await prisma.halalFacility.findMany({
                take,
                skip,
                cursor: cursor ? { id: cursor } : undefined,
                where: andConditions.length > 0 ? { AND: andConditions } : undefined,
                orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
            });
        },
        params,
        "Facilities fetched successfully",
    );
}

export async function getFacilityById(id: string) {
    return await prisma.halalFacility.findUnique({
        where: { id },
    });
}

export async function createFacility(data: CreateFacilityInput) {
    const duplicate = await prisma.halalFacility.findFirst({
        where: {
            scope: data.scope,
            name: { equals: data.name.trim(), mode: "insensitive" },
            facilityType: data.facilityType,
        },
        select: { id: true },
    });
    if (duplicate) {
        throw new Error("Fasilitas dengan nama dan tipe yang sama sudah ada");
    }
    return await prisma.halalFacility.create({
        data: { ...data, name: data.name.trim() },
    });
}

export async function updateFacility(id: string, data: UpdateFacilityInput) {
    const existing = await prisma.halalFacility.findUnique({
        where: { id },
        select: { name: true, facilityType: true, scope: true },
    });
    if (!existing) {
        throw new Error("Fasilitas tidak ditemukan");
    }

    const nextName = data.name?.trim() ?? existing.name;
    const nextType =
        data.facilityType !== undefined
            ? data.facilityType
            : existing.facilityType;
    const nextScope = data.scope ?? existing.scope;

    const duplicate = await prisma.halalFacility.findFirst({
        where: {
            id: { not: id },
            scope: nextScope,
            name: { equals: nextName, mode: "insensitive" },
            facilityType: nextType,
        },
        select: { id: true },
    });
    if (duplicate) {
        throw new Error(
            "Fasilitas dengan nama dan tipe yang sama sudah ada pada entitas tersebut",
        );
    }

    return await prisma.halalFacility.update({
        where: { id },
        data: {
            ...data,
            ...(data.name != null && { name: nextName }),
            scope: nextScope,
        },
    });
}

export async function deleteFacility(id: string) {
    return await prisma.halalFacility.delete({
        where: { id },
    });
}
