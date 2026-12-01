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

        const current = await prisma.user.findUnique({
            where: { id },
            select: {
                id: true,
                email: true,
                role: true,
                managerType: true,
            },
        });
        if (!current) {
            return NextResponse.json(
                { error: "User tidak ditemukan" },
                { status: 404 },
            );
        }

        const nextRole = parsed.data.role ?? current.role;
        const nextManagerType =
            nextRole === "manager"
                ? parsed.data.managerType !== undefined
                    ? parsed.data.managerType
                    : current.managerType
                : null;

        if (nextRole === "manager" && !nextManagerType) {
            return NextResponse.json(
                { error: "Tipe pengelola wajib dipilih" },
                { status: 400 },
            );
        }

        if (id === session.user.id && nextRole !== "admin") {
            return NextResponse.json(
                { error: "Tidak dapat menurunkan role akun sendiri" },
                { status: 400 },
            );
        }

        if (current.role === "admin" && nextRole !== "admin") {
            const adminCount = await prisma.user.count({
                where: { role: "admin" },
            });
            if (adminCount <= 1) {
                return NextResponse.json(
                    { error: "Admin terakhir tidak dapat diturunkan" },
                    { status: 400 },
                );
            }
        }

        if (parsed.data.email && parsed.data.email !== current.email) {
            const emailTaken = await prisma.user.findUnique({
                where: { email: parsed.data.email },
                select: { id: true },
            });
            if (emailTaken) {
                return NextResponse.json(
                    { error: "Email sudah digunakan user lain" },
                    { status: 409 },
                );
            }
        }

        const user = await prisma.user.update({
            where: { id },
            data: {
                ...(parsed.data.name && { name: parsed.data.name }),
                ...(parsed.data.email && { email: parsed.data.email }),
                ...(parsed.data.role && { role: parsed.data.role }),
                managerType: nextManagerType,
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

export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    const session = await requireAdmin();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { id } = await params;
        if (id === session.user.id) {
            return NextResponse.json(
                { error: "Tidak dapat menghapus akun sendiri" },
                { status: 400 },
            );
        }

        const target = await prisma.user.findUnique({
            where: { id },
            select: {
                id: true,
                role: true,
                _count: {
                    select: {
                        managedDestinations: true,
                        managedUmkms: true,
                        managedAccommodations: true,
                    },
                },
            },
        });
        if (!target) {
            return NextResponse.json(
                { error: "User tidak ditemukan" },
                { status: 404 },
            );
        }

        if (target.role === "admin") {
            const adminCount = await prisma.user.count({
                where: { role: "admin" },
            });
            if (adminCount <= 1) {
                return NextResponse.json(
                    { error: "Admin terakhir tidak dapat dihapus" },
                    { status: 400 },
                );
            }
        }

        const managedEntityCount =
            target._count.managedDestinations +
            target._count.managedUmkms +
            target._count.managedAccommodations;
        if (managedEntityCount > 0) {
            return NextResponse.json(
                {
                    error: "Pengelola masih memiliki entitas. Pindahkan entitas terlebih dahulu.",
                },
                { status: 400 },
            );
        }

        await prisma.user.delete({ where: { id } });

        return NextResponse.json({ success: true });
    } catch (error: unknown) {
        return NextResponse.json(
            { error: getErrorMessage(error) },
            { status: 500 },
        );
    }
}
