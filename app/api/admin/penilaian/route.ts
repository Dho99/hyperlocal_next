import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getErrorMessage } from "@/lib/api-error";
import { requireAdmin } from "@/lib/auth-guard";

export async function GET(request: Request) {
    if (!(await requireAdmin())) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { searchParams } = new URL(request.url);
        const search = searchParams.get("search")?.trim();
        const limit = Math.min(Number(searchParams.get("limit") ?? "100"), 200);

        const destinations = await prisma.destination.findMany({
            where: {
                surveyResponses: { some: {} },
                ...(search
                    ? {
                          OR: [
                              { name: { contains: search, mode: "insensitive" } },
                              { city: { contains: search, mode: "insensitive" } },
                          ],
                      }
                    : {}),
            },
            select: {
                id: true,
                name: true,
                slug: true,
                city: true,
                province: true,
                rating: true,
                reviewCount: true,
                aceshAssessment: {
                    select: {
                        baseScore: true,
                        verifiedScore: true,
                        classification: true,
                        verificationStatus: true,
                    },
                },
                surveyResponses: {
                    select: { overallScore: true, scoreHiddenAt: true },
                },
            },
            orderBy: [{ name: "asc" }],
            take: limit,
        });

        const data = destinations.map((destination) => {
            const visibleScores = destination.surveyResponses
                .filter((response) => response.scoreHiddenAt == null)
                .map((response) => response.overallScore)
                .filter((score): score is number => score != null);
            const averageScore =
                visibleScores.length > 0
                    ? Math.round(
                          (visibleScores.reduce((sum, score) => sum + score, 0) /
                              visibleScores.length) *
                              10,
                      ) / 10
                    : null;

            return {
                destinationId: destination.id,
                destination: {
                    id: destination.id,
                    name: destination.name,
                    slug: destination.slug,
                    city: destination.city,
                    province: destination.province,
                },
                rating: destination.rating,
                reviewCount: destination.reviewCount,
                responseCount: destination.surveyResponses.length,
                averageScore,
                acesh: destination.aceshAssessment,
            };
        });

        return NextResponse.json({ data });
    } catch (error: unknown) {
        return NextResponse.json(
            { error: getErrorMessage(error) },
            { status: 500 },
        );
    }
}
