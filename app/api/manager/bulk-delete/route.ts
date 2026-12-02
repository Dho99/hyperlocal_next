import { NextResponse } from "next/server";
import { z } from "@/lib/zod";
import { requireManager } from "@/lib/auth-guard";
import { getErrorMessage } from "@/lib/api-error";
import {
    bulkDeleteOwnedEntities,
    type ManagerBulkDeleteEntity,
} from "@/lib/services/bulk-delete-service";

const entitySchema = z.enum(["destination", "accommodation", "umkm"]);

const bulkDeleteSchema = z.object({
    entity: entitySchema,
    ids: z.array(z.string().uuid("ID tidak valid")).min(1).max(100),
});

export async function POST(request: Request) {
    const session = await requireManager();
    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const body = await request.json();
        const validated = bulkDeleteSchema.safeParse(body);
        if (!validated.success) {
            return NextResponse.json(
                {
                    error: "Data bulk delete tidak valid",
                    issues: validated.error.flatten(),
                },
                { status: 400 },
            );
        }

        const result = await bulkDeleteOwnedEntities(
            validated.data.entity as ManagerBulkDeleteEntity,
            validated.data.ids,
            {
                id: session.user.id,
                role: session.user.role,
                managerType: session.user.managerType ?? null,
            },
        );
        return NextResponse.json(result, { status: 200 });
    } catch (error: unknown) {
        return NextResponse.json(
            { error: getErrorMessage(error) },
            { status: 500 },
        );
    }
}
