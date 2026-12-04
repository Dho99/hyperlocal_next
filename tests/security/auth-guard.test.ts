import { describe, it, expect, vi } from "vitest";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth", () => ({
    auth: { api: { getSession: vi.fn(async () => null) } },
}));

import { canManageDestination, requireAdmin } from "@/lib/auth-guard";
import { auth } from "@/lib/auth";

type AdminSession = NonNullable<Awaited<ReturnType<typeof requireAdmin>>>;
type ManagerSession = Parameters<typeof canManageDestination>[0];

const adminSession = (id = "1") =>
    ({
        user: { id, role: "admin" },
    }) as unknown as AdminSession;

const managerSession = (
    id: string,
    managerType: "DESTINATION" | "UMKM" | "ACCOMMODATION",
) =>
    ({
        user: { id, role: "manager", managerType },
    }) as unknown as ManagerSession;

describe("requireAdmin", () => {
    it("returns null when no session", async () => {
        vi.mocked(auth.api.getSession).mockResolvedValueOnce(null);
        expect(await requireAdmin()).toBeNull();
    });
    it("returns null when role is not admin", async () => {
        vi.mocked(auth.api.getSession).mockResolvedValueOnce(
            managerSession("1", "UMKM") as unknown as Awaited<
                ReturnType<typeof auth.api.getSession>
            >,
        );
        expect(await requireAdmin()).toBeNull();
    });
    it("returns session when admin", async () => {
        const sess = adminSession();
        vi.mocked(auth.api.getSession).mockResolvedValueOnce(
            sess as unknown as Awaited<
                ReturnType<typeof auth.api.getSession>
            >,
        );
        expect(await requireAdmin()).toBe(sess);
    });
});

describe("canManageDestination", () => {
    const destination = { managerId: "manager-1" };

    it("allows admin for any destination", () => {
        expect(
            canManageDestination(
                adminSession("admin-1") as unknown as ManagerSession,
                destination,
            ),
        ).toBe(true);
    });

    it("allows the destination owner", () => {
        expect(
            canManageDestination(
                managerSession("manager-1", "DESTINATION"),
                destination,
            ),
        ).toBe(true);
    });

    it("rejects another destination manager", () => {
        expect(
            canManageDestination(
                managerSession("manager-2", "DESTINATION"),
                destination,
            ),
        ).toBe(false);
    });

    it("rejects a manager of another entity type", () => {
        expect(
            canManageDestination(
                managerSession("manager-1", "UMKM"),
                destination,
            ),
        ).toBe(false);
    });

    it("rejects a missing destination", () => {
        expect(
            canManageDestination(
                adminSession("admin-1") as unknown as ManagerSession,
                null,
            ),
        ).toBe(false);
    });
});
