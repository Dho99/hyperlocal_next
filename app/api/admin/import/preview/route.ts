import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { previewImport, type ImportType } from "@/lib/services/import-service";

const VALID_TYPES: ImportType[] = [
    "destination",
    "umkm",
    "accommodation",
    "facility",
];

export async function POST(request: Request) {
    try {
        const session = await auth.api.getSession({ headers: await headers() });
        if (!session?.user || session.user.role !== "admin") {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const formData = await request.formData();
        const file = formData.get("file") as File | null;
        const type = formData.get("type") as ImportType | null;

        if (!file) {
            return NextResponse.json(
                { error: "File tidak ditemukan" },
                { status: 400 },
            );
        }
        if (!type || !VALID_TYPES.includes(type)) {
            return NextResponse.json(
                { error: "Tipe import tidak valid" },
                { status: 400 },
            );
        }
        if (file.type !== "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" && !file.name.endsWith(".xlsx")) {
            return NextResponse.json(
                { error: "Hanya file .xlsx yang diterima" },
                { status: 400 },
            );
        }
        if (file.size > 10 * 1024 * 1024) {
            return NextResponse.json(
                { error: "Ukuran file maksimal 10 MB" },
                { status: 400 },
            );
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const result = await previewImport(buffer, type);
        return NextResponse.json(result, { status: 200 });
    } catch (error) {
        console.error("[IMPORT_PREVIEW]", error);
        return NextResponse.json(
            { error: "Gagal memproses preview import" },
            { status: 500 },
        );
    }
}
