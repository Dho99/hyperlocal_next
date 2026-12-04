import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import {
    getUmkms,
    createUmkm,
    getPaginatedUmkms,
} from "@/lib/services/umkm-service";
import { umkmDraftSchema, umkmSchema } from "@/lib/validations/umkm.schema";
import { prisma } from "@/lib/prisma";
import { getErrorMessage } from "@/lib/api-error";

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);

        // If pagination or filtering parameters are present, use paginated service
        if (
            searchParams.has("limit") ||
            searchParams.has("cursor") ||
            searchParams.has("category") ||
            searchParams.has("categoryId") ||
            searchParams.has("areaId") ||
            searchParams.has("search") ||
            searchParams.has("scope") ||
            searchParams.has("validationStatus") ||
            searchParams.has("halalGrade") ||
            searchParams.has("minRating")
        ) {
            const limit = searchParams.get("limit")
                ? Number(searchParams.get("limit"))
                : undefined;
            const cursor = searchParams.get("cursor") || undefined;
            const categoryId = searchParams.get("categoryId") || undefined;
            const categorySlug = searchParams.get("category") || undefined;
            const areaId = searchParams.get("areaId") || undefined;
            const search = searchParams.get("search") || undefined;
            const scope =
                searchParams.get("scope") === "admin" ? "admin" : "public";
            if (scope === "admin") {
                const session = await auth.api.getSession({ headers: await headers() });
                if (!session?.user || session.user.role !== "admin") {
                    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
                }
            }
            const validationStatus =
                searchParams.get("validationStatus") || undefined;
            const halalGrade = searchParams.get("halalGrade") || undefined;
            const minRating = searchParams.get("minRating")
                ? Number(searchParams.get("minRating"))
                : undefined;

            const result = await getPaginatedUmkms({
                limit,
                cursor,
                categoryId,
                categorySlug,
                areaId,
                search,
                scope,
                validationStatus,
                halalGrade,
                minRating,
            });
            return NextResponse.json(result, { status: 200 });
        }

        // Default to all UMKMs (for admin list etc)
        const umkms = await getUmkms("public");
        return NextResponse.json({ data: umkms }, { status: 200 });
    } catch (error: unknown) {
        console.log(error);
        return NextResponse.json(
            { error: getErrorMessage(error) },
            { status: 500 },
        );
    }
}

export async function POST(request: Request) {
    try {
        const session = await auth.api.getSession({
            headers: await headers(),
        });

        if (!session) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 },
            );
        }

        const isAdmin = session.user.role === "admin";
        const isUmkmManager =
            session.user.role === "manager" &&
            session.user.managerType === "UMKM";
        if (!isAdmin && !isUmkmManager) {
            return NextResponse.json(
                { error: "Forbidden" },
                { status: 403 },
            );
        }

        const draft =
            new URL(request.url).searchParams.get("draft") === "true";
        const body = await request.json();
        const validated = (draft ? umkmDraftSchema : umkmSchema).safeParse(body);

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

        const umkm = await createUmkm(
            validated.data as Parameters<typeof createUmkm>[0],
            { draft },
        );
        if (isUmkmManager) {
            await prisma.umkm.update({
                where: { id: umkm.id },
                data: {
                    managerId: session.user.id,
                    validationStatus: draft ? "DRAFT" : "PENDING",
                },
            });
        }
        return NextResponse.json({ data: umkm }, { status: 201 });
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
