import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireAdmin } from "@/lib/auth-guard";
import { getErrorMessage } from "@/lib/api-error";
import { adminUserSchema } from "@/lib/validations/admin-user.schema";

export async function GET() {
    if (!(await requireAdmin())) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const users = await prisma.user.findMany({
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                managerType: true,
                emailVerified: true,
                banned: true,
                createdAt: true,
                _count: {
                    select: {
                        managedDestinations: true,
                        managedUmkms: true,
                        managedAccommodations: true,
                    },
                },
            },
            orderBy: [{ role: "asc" }, { name: "asc" }],
        });

        return NextResponse.json({ data: users });
    } catch (error: unknown) {
        return NextResponse.json(
            { error: getErrorMessage(error) },
            { status: 500 },
        );
    }
}

export async function POST(request: Request) {
    if (!(await requireAdmin())) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const body = await request.json();
        const parsed = adminUserSchema.safeParse(body);
        if (!parsed.success) {
            return NextResponse.json(
                {
                    error: "Data user tidak valid",
                    issues: parsed.error.flatten(),
                },
                { status: 400 },
            );
        }

        const { name, email, password, role, managerType } = parsed.data;
        const existing = await prisma.user.findUnique({
            where: { email },
            select: { id: true },
        });
        if (existing) {
            return NextResponse.json(
                { error: "Email sudah terdaftar" },
                { status: 409 },
            );
        }

        const signUp = await auth.api.signUpEmail({
            body: {
                name,
                email,
                password,
            },
        });
        const userId =
            (signUp as { user?: { id?: string } }).user?.id ??
            (
                await prisma.user.findUnique({
                    where: { email },
                    select: { id: true },
                })
            )?.id;

        if (!userId) {
            return NextResponse.json(
                { error: "Gagal membuat akun" },
                { status: 500 },
            );
        }

        const user = await prisma.user.update({
            where: { id: userId },
            data: {
                role,
                managerType: role === "manager" ? managerType : null,
                emailVerified: true,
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

        return NextResponse.json({ data: user }, { status: 201 });
    } catch (error: unknown) {
        return NextResponse.json(
            { error: getErrorMessage(error) },
            { status: 500 },
        );
    }
}
