import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    destinationFindUnique,
    umkmFindUnique,
    accommodationFindUnique,
    deleteDestination,
    deleteUmkm,
    deleteAccommodation,
} = vi.hoisted(() => ({
    destinationFindUnique: vi.fn(),
    umkmFindUnique: vi.fn(),
    accommodationFindUnique: vi.fn(),
    deleteDestination: vi.fn(),
    deleteUmkm: vi.fn(),
    deleteAccommodation: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
    prisma: {
        destination: { findUnique: destinationFindUnique },
        umkm: { findUnique: umkmFindUnique },
        accommodation: { findUnique: accommodationFindUnique },
    },
}));
vi.mock("@/lib/services/destination-service", () => ({
    deleteDestination,
}));
vi.mock("@/lib/services/umkm-service", () => ({ deleteUmkm }));
vi.mock("@/lib/services/accommodation-service", () => ({
    deleteAccommodation,
}));

import { bulkDeleteOwnedEntities } from "@/lib/services/bulk-delete-service";

describe("bulkDeleteOwnedEntities", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        deleteDestination.mockResolvedValue(undefined);
        deleteUmkm.mockResolvedValue(undefined);
        deleteAccommodation.mockResolvedValue(undefined);
    });

    it("deletes an entity owned by the manager", async () => {
        destinationFindUnique.mockResolvedValue({ managerId: "manager-1" });

        const result = await bulkDeleteOwnedEntities(
            "destination",
            ["destination-1"],
            {
                id: "manager-1",
                role: "manager",
                managerType: "DESTINATION",
            },
        );

        expect(result).toEqual({ deleted: 1, failed: [] });
        expect(deleteDestination).toHaveBeenCalledWith("destination-1");
    });

    it("rejects another manager's entity", async () => {
        umkmFindUnique.mockResolvedValue({ managerId: "manager-2" });

        const result = await bulkDeleteOwnedEntities(
            "umkm",
            ["umkm-1"],
            {
                id: "manager-1",
                role: "manager",
                managerType: "UMKM",
            },
        );

        expect(result.deleted).toBe(0);
        expect(result.failed[0]?.reason).toBe("Bukan entitas milik Anda");
        expect(deleteUmkm).not.toHaveBeenCalled();
    });

    it("rejects a manager of another entity type", async () => {
        accommodationFindUnique.mockResolvedValue({
            managerId: "manager-1",
        });

        const result = await bulkDeleteOwnedEntities(
            "accommodation",
            ["accommodation-1"],
            {
                id: "manager-1",
                role: "manager",
                managerType: "UMKM",
            },
        );

        expect(result.deleted).toBe(0);
        expect(result.failed[0]?.reason).toBe("Bukan entitas milik Anda");
        expect(deleteAccommodation).not.toHaveBeenCalled();
    });

    it("allows an admin to delete any entity", async () => {
        destinationFindUnique.mockResolvedValue({ managerId: "manager-2" });

        const result = await bulkDeleteOwnedEntities(
            "destination",
            ["destination-1"],
            {
                id: "admin-1",
                role: "admin",
                managerType: null,
            },
        );

        expect(result.deleted).toBe(1);
        expect(deleteDestination).toHaveBeenCalledWith("destination-1");
    });

    it("reports a missing entity", async () => {
        destinationFindUnique.mockResolvedValue(null);

        const result = await bulkDeleteOwnedEntities(
            "destination",
            ["destination-1"],
            {
                id: "manager-1",
                role: "manager",
                managerType: "DESTINATION",
            },
        );

        expect(result.deleted).toBe(0);
        expect(result.failed[0]?.reason).toBe("Data tidak ditemukan");
    });
});
