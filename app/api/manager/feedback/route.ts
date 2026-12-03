import { NextResponse } from "next/server";
import {
    canManageOwnedEntity,
    requireManager,
} from "@/lib/auth-guard";
import { getErrorMessage } from "@/lib/api-error";
import {
    getManagerEntityFeedback,
    getManagerFeedbackEntity,
    type ManagerEntityType,
} from "@/lib/services/manager-feedback-service";

const MANAGER_TYPE = {
    destination: "DESTINATION",
    umkm: "UMKM",
    accommodation: "ACCOMMODATION",
} as const;

function parseEntityType(value: string | null): ManagerEntityType | null {
    if (value === "destination" || value === "umkm" || value === "accommodation") {
        return value;
    }
    return null;
}

export async function GET(request: Request) {
    const session = await requireManager();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { searchParams } = new URL(request.url);
        const type = parseEntityType(searchParams.get("type"));
        const id = searchParams.get("id");

        if (!type || !id) {
            return NextResponse.json(
                { error: "Tipe dan ID entitas wajib diisi" },
                { status: 400 },
            );
        }

        const entity = await getManagerFeedbackEntity(type, id);
        if (!entity) {
            return NextResponse.json(
                { error: "Entitas tidak ditemukan" },
                { status: 404 },
            );
        }
        if (
            !canManageOwnedEntity(
                session,
                MANAGER_TYPE[type],
                entity.managerId,
            )
        ) {
            return NextResponse.json(
                { error: "Forbidden" },
                { status: 403 },
            );
        }

        const feedback = await getManagerEntityFeedback(type, entity);
        return NextResponse.json(
            { data: feedback },
            { headers: { "Cache-Control": "no-store" } },
        );
    } catch (error: unknown) {
        return NextResponse.json(
            { error: getErrorMessage(error) },
            { status: 500 },
        );
    }
}
