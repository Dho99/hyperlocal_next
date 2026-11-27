import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";
import { getErrorMessage } from "@/lib/api-error";
import { adminUserUpdateSchema } from "@/lib/validations/admin-user.schema";

export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    const session = await requireAdmin();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { id } = await params;
        const parsed = adminUserUpdateSchema.safeParse(await request.json());
        if (!parsed.success) {
            return NextResponse.json(
                {
                    error: "Data user tidak valid",
                    issues: parsed.error.flatten(),
                },
                { status: 400 },
            );
        }

        if (
            id === session.user.id &&
            parsed.data.role &&
            parsed.data.role !== "admin"
        ) {
            return NextResponse.json(
                { error: "Tidak dapat menurunkan role akun sendiri" },
                { status: 400 },
            );
        }

        const user = await prisma.user.update({
            where: { id },
            data: {
                ...(parsed.data.role && { role: parsed.data.role }),
                ...(parsed.data.role === "manager"
                    ? { managerType: parsed.data.managerType }
                    : parsed.data.role
                      ? { managerType: null }
                      : {}),
                ...(parsed.data.banned != null && {
                    banned: parsed.data.banned,
                }),
            },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                managerType: true,
                emailVerified: true,
                banned: true,
                createdAt: true,
            },
        });

        return NextResponse.json({ data: user });
    } catch (error: unknown) {
        return NextResponse.json(
            { error: getErrorMessage(error) },
            { status: 500 },
        );
    }
}
