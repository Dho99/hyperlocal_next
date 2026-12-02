import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "./auth";
import { prisma } from "./prisma";

async function isBanned(userId: string) {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { banned: true },
    });
    return user?.banned === true;
}

export async function requireSession() {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) return null;
    if (await isBanned(session.user.id)) return null;
    return session;
}

export async function requireAdmin() {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user || session.user.role !== "admin") return null;
    if (await isBanned(session.user.id)) return null;
    return session;
}

export async function requireManager() {
    const session = await auth.api.getSession({ headers: await headers() });
    if (
        !session?.user ||
        (session.user.role !== "manager" && session.user.role !== "admin")
    ) {
        return null;
    }
    if (await isBanned(session.user.id)) return null;
    return session;
}

type ManagerSession = NonNullable<
    Awaited<ReturnType<typeof requireManager>>
>;

/**
 * Admin can manage every entity. A manager can only manage entities of their
 * own type that are assigned to their account.
 */
export function canManageOwnedEntity(
    session: ManagerSession,
    managerType: "DESTINATION" | "UMKM" | "ACCOMMODATION",
    managerId: string | null | undefined,
): boolean {
    if (session.user.role === "admin") return true;
    return (
        session.user.role === "manager" &&
        session.user.managerType === managerType &&
        managerId === session.user.id
    );
}

/**
 * Admin can manage every destination. A destination manager can only manage
 * the destination assigned to their account.
 */
export function canManageDestination(
    session: ManagerSession,
    destination: { managerId: string | null } | null | undefined,
): boolean {
    if (!destination) return false;
    return canManageOwnedEntity(
        session,
        "DESTINATION",
        destination.managerId,
    );
}

export function isManagerOfType(
    session: Awaited<ReturnType<typeof requireManager>>,
    type: "DESTINATION" | "UMKM" | "ACCOMMODATION",
) {
    if (!session?.user) return false;
    if (session.user.role === "admin") return true;
    return (
        session.user.role === "manager" &&
        session.user.managerType === type
    );
}

export function unauthorizedResponse() {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
}

export function forbiddenResponse() {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
}

export async function assertAdmin() {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user || session.user.role !== "admin") throw new Error("Unauthorized: admin required");
    if (await isBanned(session.user.id)) throw new Error("Unauthorized: admin required");
    return session;
}
