import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
    canManageOwnedEntity,
    requireManager,
} from "@/lib/auth-guard";
import { getUmkm, updateUmkm, deleteUmkm } from "@/lib/services/umkm-service";
import {
    UmkmFormValues,
    umkmDraftSchema,
    umkmSchema,
} from "@/lib/validations/umkm.schema";
import { getErrorMessage } from "@/lib/api-error";

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    try {
        const { id } = await params;
        const umkm = await getUmkm(id, "public");
        if (!umkm) {
            return NextResponse.json(
                { error: "UMKM tidak ditemukan" },
                { status: 404 },
            );
        }
        return NextResponse.json({ data: umkm }, { status: 200 });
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

        const existingUmkm = await getUmkm(id);
        if (!existingUmkm) {
            return NextResponse.json(
                { error: "UMKM tidak ditemukan" },
                { status: 404 },
            );
        }

        const existingOwner = await prisma.umkm.findUnique({
            where: { id },
            select: { managerId: true },
        });
        if (
            !existingOwner ||
            !canManageOwnedEntity(
                session,
                "UMKM",
                existingOwner.managerId,
            )
        ) {
            return NextResponse.json(
                { error: "Forbidden" },
                { status: 403 },
            );
        }

        const draft =
            new URL(request.url).searchParams.get("draft") === "true";
        const body = await request.json();
        const validated = (draft ? umkmDraftSchema : umkmSchema.partial())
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

        const updated = await updateUmkm(
            id,
            validated.data as UmkmFormValues,
            { draft },
        );
        return NextResponse.json({ data: updated }, { status: 200 });
    } catch (error: unknown) {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            (error as { code?: string }).code === "P2002"
        ) {
            return NextResponse.json(
                {
                    error: "Nomor sertifikat halal sudah digunakan UMKM lain",
                },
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

        if (!session) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 },
            );
        }

        const existingUmkm = await getUmkm(id);
        if (!existingUmkm) {
            return NextResponse.json(
                { error: "UMKM tidak ditemukan" },
                { status: 404 },
            );
        }

        // Authorization: Admin only
        if (session.user.role !== "admin") {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 },
            );
        }

        await deleteUmkm(id);
        return NextResponse.json(
            { message: "UMKM berhasil dihapus" },
            { status: 200 },
        );
    } catch (error: unknown) {
        return NextResponse.json(
            { error: getErrorMessage(error) },
            { status: 500 },
        );
    }
}
