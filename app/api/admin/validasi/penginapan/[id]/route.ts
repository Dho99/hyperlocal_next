import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getErrorMessage } from "@/lib/api-error";
import { requireManager } from "@/lib/auth-guard";

const VALID_STATUSES = ["PENDING", "APPROVED", "REJECTED", "REVISION"];

export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    try {
        const { id } = await params;

        const session = await requireManager();

        if (!session) {
            return NextResponse.json(
                { success: false, message: "Unauthorized" },
                { status: 401 },
            );
        }

        const existing = await prisma.accommodation.findUnique({ where: { id } });
        if (!existing) {
            return NextResponse.json(
                { success: false, message: "Penginapan tidak ditemukan" },
                { status: 404 },
            );
        }

        if (
            session.user.role !== "admin" &&
            (session.user.managerType !== "ACCOMMODATION" ||
                existing.managerId !== session.user.id)
        ) {
            return NextResponse.json(
                { success: false, message: "Forbidden" },
                { status: 403 },
            );
        }

        const body = await request.json();
        const { validationStatus, surveyorNote } = body;

        if (!validationStatus || !VALID_STATUSES.includes(validationStatus)) {
            return NextResponse.json(
                {
                    success: false,
                    message:
                        "Status harus salah satu dari: PENDING, APPROVED, REJECTED, REVISION",
                },
                { status: 400 },
            );
        }

        await prisma.accommodation.update({
            where: { id },
            data: {
                validationStatus,
                surveyorNote: typeof surveyorNote === "string" ? surveyorNote : null,
            },
        });

        return NextResponse.json({
            success: true,
            message: "Status validasi berhasil diperbarui",
        });
    } catch (error: unknown) {
        return NextResponse.json(
            { success: false, message: getErrorMessage(error) },
            { status: 500 },
        );
    }
}
