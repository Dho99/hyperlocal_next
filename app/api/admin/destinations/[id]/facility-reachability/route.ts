import { NextResponse } from "next/server";
import { getErrorMessage } from "@/lib/api-error";
import {
    canManageDestination,
    requireManager,
} from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { getDestinationFacilityReachability } from "@/lib/services/acesh/facility-reachability-service";

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    const session = await requireManager();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { id } = await params;
        const destination = await prisma.destination.findUnique({
            where: { id },
            select: { managerId: true },
        });
        if (!destination) {
            return NextResponse.json(
                { error: "Destinasi tidak ditemukan" },
                { status: 404 },
            );
        }
        if (!canManageDestination(session, destination)) {
            return NextResponse.json(
                { error: "Forbidden" },
                { status: 403 },
            );
        }

        const rows = await getDestinationFacilityReachability(id);

        if (!rows) {
            return NextResponse.json(
                { error: "Destinasi tidak ditemukan" },
                { status: 404 },
            );
        }

        return NextResponse.json(
            { data: rows },
            { headers: { "Cache-Control": "no-store" } },
        );
    } catch (error: unknown) {
        return NextResponse.json(
            { error: getErrorMessage(error) },
            { status: 500 },
        );
    }
}
