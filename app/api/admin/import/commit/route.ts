import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import {
    commitImportRows,
    IMPORT_PREVIEW_LIMIT,
    type ImportType,
    type ParsedImportRow,
} from "@/lib/services/import-service";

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

        const body = (await request.json()) as {
            type?: ImportType;
            rows?: ParsedImportRow[];
        };
        if (!body.type || !VALID_TYPES.includes(body.type)) {
            return NextResponse.json(
                { error: "Tipe import tidak valid" },
                { status: 400 },
            );
        }
        if (!Array.isArray(body.rows) || body.rows.length === 0) {
            return NextResponse.json(
                { error: "Tidak ada baris untuk diimport" },
                { status: 400 },
            );
        }
        if (body.rows.length > IMPORT_PREVIEW_LIMIT) {
            return NextResponse.json(
                {
                    error: `Maksimal ${IMPORT_PREVIEW_LIMIT} baris per import. Perbaiki dan pisahkan data di Excel.`,
                },
                { status: 400 },
            );
        }

        const rows = body.rows
            .filter(
                (row) =>
                    row &&
                    typeof row.rowNum === "number" &&
                    row.data &&
                    typeof row.data === "object",
            )
            .map((row) => ({
                rowNum: row.rowNum,
                data: Object.fromEntries(
                    Object.entries(row.data).map(([key, value]) => [
                        key,
                        value == null ? "" : String(value),
                    ]),
                ),
            }));

        if (rows.length === 0) {
            return NextResponse.json(
                { error: "Format baris import tidak valid" },
                { status: 400 },
            );
        }

        const result = await commitImportRows(body.type, rows);
        return NextResponse.json(result, { status: 200 });
    } catch (error) {
        console.error("[IMPORT_COMMIT]", error);
        return NextResponse.json(
            { error: "Gagal menyimpan data import" },
            { status: 500 },
        );
    }
}
