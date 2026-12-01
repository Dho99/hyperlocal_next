import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getErrorMessage } from "@/lib/api-error";

/** Lightweight destination options for relation pickers. */
export async function GET() {
    try {
        const destinations = await prisma.destination.findMany({
            select: { id: true, name: true, slug: true },
            orderBy: { name: "asc" },
        });
        return NextResponse.json({ data: destinations });
    } catch (error: unknown) {
        return NextResponse.json(
            { error: getErrorMessage(error) },
            { status: 500 },
        );
    }
}