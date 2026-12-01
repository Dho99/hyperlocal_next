import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/lib/generated/prisma";
import type {
    CreateFacilityInput,
    UpdateFacilityInput,
} from "@/types/fasilitas";
import {
    withCursorPagination,
    CursorPaginationParams,
} from "@/lib/pagination/cursorPagination";

export async function getFacilities() {
    return await prisma.halalFacility.findMany({
        orderBy: {
            updatedAt: "desc",
        },
    });
}

export async function getPaginatedFacilities(
    params: CursorPaginationParams & { search?: string; facilityType?: string },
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
    return await prisma.halalFacility.create({
        data,
    });
}

export async function updateFacility(id: string, data: UpdateFacilityInput) {
    return await prisma.halalFacility.update({
        where: { id },
        data,
    });
}

export async function deleteFacility(id: string) {
    return await prisma.halalFacility.delete({
        where: { id },
    });
}
