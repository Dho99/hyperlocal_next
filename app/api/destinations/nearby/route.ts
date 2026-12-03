import { NextResponse } from "next/server";
import { getErrorMessage } from "@/lib/api-error";
import { getNearbyDestinations } from "@/lib/services/destination-service";

function parseCoordinate(value: string | null, min: number, max: number) {
    if (value == null || value.trim() === "") return null;
    const parsed = Number(value.replace(",", "."));
    if (!Number.isFinite(parsed) || parsed < min || parsed > max) return null;
    return parsed;
}

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const latitude = parseCoordinate(searchParams.get("lat"), -90, 90);
        const longitude = parseCoordinate(searchParams.get("lng"), -180, 180);

        if (
            (searchParams.get("lat") != null && latitude == null) ||
            (searchParams.get("lng") != null && longitude == null) ||
            (latitude == null) !== (longitude == null)
        ) {
            return NextResponse.json(
                { error: "Koordinat lokasi tidak valid" },
                { status: 400 },
            );
        }

        const areaId = searchParams.get("areaId") || undefined;
        const destinations = await getNearbyDestinations({
            ...(latitude != null && longitude != null
                ? { latitude, longitude }
                : {}),
            areaId,
        });

        return NextResponse.json(
            {
                success: true,
                message: "Nearby destinations fetched successfully",
                data: destinations,
            },
            { status: 200 },
        );
    } catch (error: unknown) {
        return NextResponse.json(
            { error: getErrorMessage(error) },
            { status: 500 },
        );
    }
}