import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
    canManageDestination,
    requireManager,
} from "@/lib/auth-guard";
import { aceshEvidenceUpdateSchema } from "@/lib/validations/acesh.schema";
import { calculateAndSaveAssessment } from "@/lib/services/acesh/assessment-recalculation-service";
import { getErrorMessage } from "@/lib/api-error";

export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    try {
        const session = await requireManager();
        if (!session) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id } = await params;
        const existing = await prisma.aceshEvidenceRecord.findUnique({
            where: { id },
            select: {
                id: true,
                destination: { select: { managerId: true } },
            },
        });
        if (!existing) {
            return NextResponse.json(
                { error: "Evidence tidak ditemukan" },
                { status: 404 },
            );
        }
        if (!canManageDestination(session, existing.destination)) {
            return NextResponse.json(
                { error: "Forbidden" },
                { status: 403 },
            );
        }

        const body = await request.json();
        const validated = aceshEvidenceUpdateSchema.safeParse(body);

        if (!validated.success) {
            return NextResponse.json(
                { error: "Data evidence tidak valid", issues: validated.error.flatten() },
                { status: 400 },
            );
        }

        const evidence = await prisma.aceshEvidenceRecord.update({
            where: { id },
            data: {
                ...validated.data,
                validatedAt: validated.data.fieldValidated
                    ? (validated.data.validatedAt ?? new Date())
                    : validated.data.validatedAt,
            },
        });

        const snapshot = await calculateAndSaveAssessment(
            evidence.destinationId,
            session.user.id,
            "Pembaruan evidence",
        );

        return NextResponse.json({ data: { evidence, assessment: snapshot } }, { status: 200 });
    } catch (error: unknown) {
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
        const session = await requireManager();
        if (!session) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id } = await params;

        const existing = await prisma.aceshEvidenceRecord.findUnique({
            where: { id },
            select: {
                destinationId: true,
                destination: { select: { managerId: true } },
            },
        });
        if (!existing) {
            return NextResponse.json(
                { error: "Evidence tidak ditemukan" },
                { status: 404 },
            );
        }
        if (!canManageDestination(session, existing.destination)) {
            return NextResponse.json(
                { error: "Forbidden" },
                { status: 403 },
            );
        }

        await prisma.aceshEvidenceRecord.delete({ where: { id } });

        const snapshot = await calculateAndSaveAssessment(
            existing.destinationId,
            session.user.id,
            "Penghapusan evidence",
        );

        return NextResponse.json({ data: { assessment: snapshot } }, { status: 200 });
    } catch (error: unknown) {
        return NextResponse.json(
            { error: getErrorMessage(error) },
            { status: 500 },
        );
    }
}
