import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireManagerMock, findUniqueMock, getRowsMock } = vi.hoisted(() => ({
    requireManagerMock: vi.fn(),
    findUniqueMock: vi.fn(),
    getRowsMock: vi.fn(),
}));

vi.mock("@/lib/auth-guard", () => ({
    requireManager: requireManagerMock,
    canManageDestination: (
        session: { user?: { id?: string; role?: string; managerType?: string } } | null,
        destination: { managerId: string | null } | null,
    ) => {
        if (!session?.user || !destination) return false;
        if (session.user.role === "admin") return true;
        return (
            session.user.role === "manager" &&
            session.user.managerType === "DESTINATION" &&
            destination.managerId === session.user.id
        );
    },
}));
vi.mock("@/lib/prisma", () => ({
    prisma: { destination: { findUnique: findUniqueMock } },
}));
vi.mock("@/lib/services/acesh/facility-reachability-service", () => ({
    getDestinationFacilityReachability: getRowsMock,
}));

import { GET } from "@/app/api/admin/destinations/[id]/facility-reachability/route";

const PARAMS = { params: Promise.resolve({ id: "destination-1" }) };

describe("admin destination facility reachability route", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("requires a manager or admin", async () => {
        requireManagerMock.mockResolvedValue(null);

        const response = await GET(new Request("http://localhost/api/test"), PARAMS);

        expect(response.status).toBe(401);
        expect(getRowsMock).not.toHaveBeenCalled();
    });

    it("returns 404 when the destination does not exist", async () => {
        requireManagerMock.mockResolvedValue({
            user: { id: "admin-1", role: "admin" },
        });
        findUniqueMock.mockResolvedValue(null);

        const response = await GET(new Request("http://localhost/api/test"), PARAMS);

        expect(response.status).toBe(404);
        expect(getRowsMock).not.toHaveBeenCalled();
    });

    it("forbids a manager that does not own the destination", async () => {
        requireManagerMock.mockResolvedValue({
            user: {
                id: "manager-1",
                role: "manager",
                managerType: "DESTINATION",
            },
        });
        findUniqueMock.mockResolvedValue({ managerId: "manager-2" });

        const response = await GET(new Request("http://localhost/api/test"), PARAMS);

        expect(response.status).toBe(403);
        expect(getRowsMock).not.toHaveBeenCalled();
    });

    it("returns live rows with no-store caching", async () => {
        requireManagerMock.mockResolvedValue({
            user: { id: "admin-1", role: "admin" },
        });
        findUniqueMock.mockResolvedValue({ managerId: null });
        getRowsMock.mockResolvedValue([
            {
                id: "df-1",
                facilityName: "Masjid",
                facilityType: "MOSQUE",
                latitude: -7.3,
                longitude: 108.2,
                stored: { distanceMeters: null, travelMinutes: null, travelMode: null },
                live: {
                    distanceMeters: 1200,
                    travelMinutes: 15,
                    travelMode: "WALKING",
                    source: "ESTIMATION",
                },
                liveReason: null,
                evidence: {
                    total: 0,
                    valid: 0,
                    invalidPosition: 0,
                    invalidTime: 0,
                    noMetadata: 0,
                },
            },
        ]);

        const response = await GET(new Request("http://localhost/api/test"), PARAMS);

        expect(response.status).toBe(200);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        await expect(response.json()).resolves.toEqual({
            data: expect.arrayContaining([
                expect.objectContaining({ facilityName: "Masjid" }),
            ]),
        });
        expect(getRowsMock).toHaveBeenCalledWith("destination-1");
    });
});
