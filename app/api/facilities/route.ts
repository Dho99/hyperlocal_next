import { NextResponse } from "next/server";
import {
    getFacilities,
    getPaginatedFacilities,
    createFacility,
} from "@/lib/services/facility-service";
import { requireManager } from "@/lib/auth-guard";
import { facilitySchema } from "@/lib/validations/facility.schema";
import { ZodError } from "zod";
import { getErrorMessage } from "@/lib/api-error";
import {
    isFacilityScope,
    type FacilityScope,
} from "@/lib/config/facility-scopes";

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const scopeParam = searchParams.get("scope");
        const scope: FacilityScope | undefined = isFacilityScope(scopeParam)
            ? scopeParam
            : undefined;

        // Paginated mode for the admin list; bare GET still returns all
        // facilities (used by the destination/accommodation form pickers).
        if (
            searchParams.has("limit") ||
            searchParams.has("cursor") ||
            searchParams.has("search") ||
            searchParams.has("facilityType")
        ) {
            const result = await getPaginatedFacilities({
                limit: searchParams.get("limit")
                    ? Number(searchParams.get("limit"))
                    : undefined,
                cursor: searchParams.get("cursor") || undefined,
                search: searchParams.get("search") || undefined,
                facilityType: searchParams.get("facilityType") || undefined,
                scope,
            });
            return NextResponse.json(result, { status: 200 });
        }

        const facilities = await getFacilities(scope);
        return NextResponse.json({ data: facilities }, { status: 200 });
    } catch (error: unknown) {
        return NextResponse.json(
            { error: getErrorMessage(error) },
            { status: 500 },
        );
    }
}

export async function POST(req: Request) {
    try {
        const session = await requireManager();
        if (!session) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 },
            );
        }

        const body = await req.json();
        const validatedData = facilitySchema.parse(body);
        const managerScope =
            session.user.role === "admin"
                ? validatedData.scope
                : session.user.managerType === "DESTINATION"
                  ? "DESTINATION"
                  : session.user.managerType === "UMKM"
                    ? "UMKM"
                    : session.user.managerType === "ACCOMMODATION"
                      ? "ACCOMMODATION"
                      : null;

        if (!managerScope) {
            return NextResponse.json(
                { error: "Forbidden" },
                { status: 403 },
            );
        }

        const facility = await createFacility({
            ...validatedData,
            scope: managerScope,
        } as Parameters<typeof createFacility>[0]);
        return NextResponse.json({ data: facility }, { status: 201 });
    } catch (error: unknown) {
        if (error instanceof ZodError) {
            return NextResponse.json(
                { error: "Data tidak valid", issues: error.issues },
                { status: 400 },
            );
        }
        return NextResponse.json(
            { error: getErrorMessage(error) },
            { status: 500 },
        );
    }
}
