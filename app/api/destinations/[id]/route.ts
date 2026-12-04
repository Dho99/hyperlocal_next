import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
    canManageDestination,
    requireManager,
} from "@/lib/auth-guard";
import {
    getDestination,
    updateDestination,
    deleteDestination,
} from "@/lib/services/destination-service";
import {
    destinationDraftSchema,
    destinationSchema,
} from "@/lib/validations/destination.schema";
import { getErrorMessage } from "@/lib/api-error";
import { PhotoValidationError } from "@/lib/services/photo-validation-service";

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    try {
        const { id } = await params;
        const destination = await getDestination(id, "public");

        if (!destination) {
            return NextResponse.json(
                { error: "Destinasi tidak ditemukan" },
                { status: 404 },
            );
        }

        return NextResponse.json({ data: destination }, { status: 200 });
    } catch (error: unknown) {
        return NextResponse.json(
            { error: getErrorMessage(error) },
            { status: 500 },
        );
    }
}

export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    try {
        const { id } = await params;
        const session = await requireManager();

        if (!session) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 },
            );
        }

        const existing = await prisma.destination.findUnique({
            where: { id },
            select: { managerId: true },
        });
        if (!existing) {
            return NextResponse.json(
                { error: "Destinasi tidak ditemukan" },
                { status: 404 },
            );
        }
        if (!canManageDestination(session, existing)) {
            return NextResponse.json(
                { error: "Forbidden" },
                { status: 403 },
            );
        }

        const draft =
            new URL(request.url).searchParams.get("draft") === "true";
        const body = await request.json();
        const validated = (draft ? destinationDraftSchema : destinationSchema)
            .safeParse(body);

        if (!validated.success) {
            return NextResponse.json(
                {
                    error: "Data tidak valid",
                    issues: validated.error.flatten(),
                },
                { status: 400 },
            );
        }

        if (validated.data.coverageAreaId) {
            const area = await prisma.coverageArea.findUnique({
                where: { id: validated.data.coverageAreaId },
            });
            if (!area || !area.isActive) {
                return NextResponse.json(
                    { error: "Coverage area tidak valid atau tidak aktif" },
                    { status: 400 },
                );
            }
        }

        const destination = await updateDestination(
            id,
            validated.data as Parameters<typeof updateDestination>[1],
            { draft },
        );
        return NextResponse.json({ data: destination }, { status: 200 });
    } catch (error: unknown) {
        if (error instanceof PhotoValidationError) {
            return NextResponse.json(
                { error: error.message, issues: error.issues },
                { status: 400 },
            );
        }
        return NextResponse.json(
            { error: getErrorMessage(error) },
            { status: 500 },
        );
    }
}

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    try {
        const { id } = await params;
        const session = await auth.api.getSession({
            headers: await headers(),
        });

        if (!session || session.user.role !== "admin") {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 },
            );
        }

        await deleteDestination(id);
        return NextResponse.json({ success: true }, { status: 200 });
    } catch (error: unknown) {
        return NextResponse.json(
            { error: getErrorMessage(error) },
            { status: 500 },
        );
    }
}
