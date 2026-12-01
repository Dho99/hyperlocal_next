import { prisma } from "@/lib/prisma";
import { ShieldCheck, Landmark, Utensils, Hotel } from "lucide-react";
import type { ComponentType } from "react";
import { filterDestinationsByCoverage } from "@/lib/maps/coverage-geometry";
import { getCoverageIndex } from "@/lib/services/coverage-area-service";
import { getAllMapDestinations } from "@/lib/services/dashboard-service";
import type { Faq } from "./landing";

export interface DestinationCard {
    id: string;
    name: string;
    slug: string;
    location: string;
    category: string;
    rating: number;
    reviewCount: number;
    halalScore: number | null;
    aceshScore: number | null;
    combinedScore: number;
    isValidated: boolean;
    status: string;
    imageUrl: string | null;
    imageCaption: string | null;
}

export interface FacilityHighlight {
    title: string;
    count: string;
    icon: ComponentType<{ className?: string }>;
}

export interface UmkmCard {
    id: string;
    name: string;
    rating: number | null;
    reviewCount: number | null;
    categoryName: string | null;
    location: string;
    hasCertification: boolean;
}

export interface TestimonialCard {
    id: string;
    userName: string;
    rating: number;
    score: number;
    comment: string;
    destinationName: string;
    destinationSlug: string;
    destinationLocation: string;
}

export interface RouteIdea {
    location: string;
    name: string;
    imageUrl: string | null;
}

export function formatNumber(value: number) {
    return new Intl.NumberFormat("id-ID").format(value);
}

export function percent(value: number, total: number) {
    if (!total) return 0;
    return Math.round((value / total) * 100);
}

export function locationLabel(city?: string | null, province?: string | null) {
    return [city, province].filter(Boolean).join(", ") || "Wilayah belum diisi";
}

function safeImage(src?: string | null) {
    if (!src) return null;
    return src;
}

export function scoreLabel(score: number | null) {
    if (score == null) return "Belum Dinilai";
    if (score >= 80) return "A-Grade";
    if (score >= 60) return "B-Grade";
    return "C-Grade";
}

function getAceshScore(assessment: {
    verifiedScore: number | null;
    baseScore: number;
    verificationStatus: string;
} | null): number | null {
    if (!assessment) return null;
    if (
        assessment.verificationStatus === "VERIFIED" &&
        assessment.verifiedScore != null
    ) {
        return assessment.verifiedScore;
    }
    return assessment.baseScore;
}

function getCombinedScore(
    aceshScore: number | null,
    rating: number | null,
    reviewCount: number | null,
): number {
    const ratingScore =
        rating != null && (reviewCount ?? 0) > 0
            ? Math.max(0, Math.min(100, rating * 20))
            : null;

    if (aceshScore != null && ratingScore != null) {
        return Math.round((aceshScore * 0.6 + ratingScore * 0.4) * 10) / 10;
    }

    return Math.round((aceshScore ?? ratingScore ?? 0) * 10) / 10;
}

function toDestinationCard(destination: {
    id: string;
    name: string;
    slug: string;
    city: string | null;
    province: string | null;
    status: string;
    rating: number | null;
    reviewCount: number | null;
    category: { name: string } | null;
    halalScore: number | null;
    images: Array<{ imageUrl: string; caption?: string | null }>;
    aceshAssessment: {
        verifiedScore: number | null;
        baseScore: number;
        verificationStatus: string;
    } | null;
    halalValidations: Array<{ id: string }>;
}): DestinationCard {
    const aceshScore = getAceshScore(destination.aceshAssessment);

    return {
        id: destination.id,
        name: destination.name,
        slug: destination.slug,
        location: locationLabel(destination.city, destination.province),
        category: destination.category?.name || "Destinasi",
        rating: destination.rating || 0,
        reviewCount: destination.reviewCount || 0,
        halalScore: destination.halalScore || null,
        aceshScore,
        combinedScore: getCombinedScore(
            aceshScore,
            destination.rating,
            destination.reviewCount,
        ),
        isValidated: destination.halalValidations.length > 0,
        status: destination.status,
        imageUrl: safeImage(destination.images[0]?.imageUrl),
        imageCaption: destination.images[0]?.caption ?? null,
    };
}

export const faqs: Faq[] = [
    {
        question: "Dari mana isi landing page diambil?",
        answer: "Angka, kategori, destinasi, fasilitas, UMKM, dan ulasan ditarik langsung dari database aplikasi.",
    },
    {
        question: "Apa arti skor pada kartu destinasi?",
        answer: "Skor publik saat ini dihitung dari rating destinasi approved karena database aktif belum memiliki kolom skor halal.",
    },
    {
        question: "Kenapa beberapa gambar tidak muncul?",
        answer: "Kartu akan menampilkan placeholder bila destinasi atau UMKM belum memiliki gambar yang tersimpan.",
    },
];

export async function getLandingData() {
    const [
        totalDestinations,
        approvedDestinations,
        totalUmkms,
        validCertifications,
        totalFacilities,
        categories,
        rankedRaw,
        testimonialResponses,
        topUmkms,
        coverageIndex,
        mapDestinations,
    ] = await Promise.all([
        prisma.destination.count(),
        prisma.destination.count({ where: { status: "APPROVED" } }),
        prisma.umkm.count(),
        prisma.halalCertification.count({ where: { status: "VALID" } }),
        prisma.halalFacility.count(),
        prisma.category.findMany({
            where: {
                type: "DESTINATION",
                destinations: { some: {} },
            },
            take: 8,
            orderBy: [{ destinations: { _count: "desc" } }, { name: "asc" }],
            include: {
                _count: {
                    select: {
                        destinations: true,
                        umkms: true,
                    },
                },
            },
        }),
        prisma.destination.findMany({
            where: { status: "APPROVED" },
            take: 60,
            select: {
                id: true,
                name: true,
                slug: true,
                city: true,
                province: true,
                status: true,
                rating: true,
                reviewCount: true,
                halalScore: true,
                latitude: true,
                longitude: true,
                category: {
                    select: {
                        name: true,
                    },
                },
                images: {
                    take: 1,
                    orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
                    select: {
                        imageUrl: true,
                        caption: true,
                    },
                },
                aceshAssessment: {
                    select: {
                        verifiedScore: true,
                        baseScore: true,
                        verificationStatus: true,
                    },
                },
                halalValidations: {
                    where: { status: "APPROVED" },
                    select: { id: true },
                    take: 1,
                },
            },
        }),
        prisma.destinationSurveyResponse.findMany({
            take: 24,
            where: {
                destination: { status: "APPROVED" },
                comment: { not: null },
                commentHiddenAt: null,
                scoreHiddenAt: null,
                overallScore: { not: null },
            },
            orderBy: [{ overallScore: "desc" }, { createdAt: "desc" }],
            select: {
                id: true,
                overallScore: true,
                comment: true,
                createdAt: true,
                userId: true,
                user: {
                    select: {
                        name: true,
                    },
                },
                destination: {
                    select: {
                        id: true,
                        name: true,
                        slug: true,
                        city: true,
                        province: true,
                        latitude: true,
                        longitude: true,
                    },
                },
            },
        }),
        prisma.umkm.findMany({
            take: 6,
            orderBy: [
                { reviewCount: "desc" },
                { rating: "desc" },
                { updatedAt: "desc" },
            ],
            select: {
                id: true,
                name: true,
                slug: true,
                rating: true,
                reviewCount: true,
                category: {
                    select: {
                        name: true,
                    },
                },
                destination: {
                    select: {
                        city: true,
                        province: true,
                    },
                },
                certifications: {
                    where: { status: "VALID" },
                    take: 1,
                    select: {
                        id: true,
                        status: true,
                    },
                },
                images: {
                    take: 1,
                    orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
                    select: {
                        imageUrl: true,
                        caption: true,
                    },
                },
            },
        }),
        getCoverageIndex(),
        getAllMapDestinations(),
    ]);

    const rankedCards = filterDestinationsByCoverage(
        rankedRaw,
        coverageIndex,
    )
        .map(toDestinationCard)
        .sort(
            (a, b) =>
                b.combinedScore - a.combinedScore ||
                (b.aceshScore ?? -1) - (a.aceshScore ?? -1) ||
                b.reviewCount - a.reviewCount ||
                a.name.localeCompare(b.name),
        );

    const popular = rankedCards.slice(0, 8);
    const verified = rankedCards
        .filter((destination) => destination.isValidated)
        .slice(0, 3);

    const facilityHighlights: FacilityHighlight[] = [
        {
            title: "Fasilitas Halal",
            count: `${formatNumber(totalFacilities)} item`,
            icon: Landmark,
        },
        {
            title: "UMKM Terdata",
            count: `${formatNumber(totalUmkms)} usaha`,
            icon: Utensils,
        },
        {
            title: "Sertifikasi Valid",
            count: `${formatNumber(validCertifications)} sertifikat`,
            icon: ShieldCheck,
        },
        {
            title: "Destinasi Approved",
            count: `${formatNumber(approvedDestinations)} lokasi`,
            icon: Hotel,
        },
    ];

    const routeIdeas = Array.from(
        new globalThis.Map(
            popular
                .filter((d) => d.location !== "Wilayah belum diisi")
                .map((d) => [d.location, d]),
        ).values(),
    ).slice(0, 3);

    const topUmkmCards: UmkmCard[] = topUmkms.map((umkm) => ({
        id: umkm.id,
        name: umkm.name,
        rating: umkm.rating,
        reviewCount: umkm.reviewCount,
        categoryName: umkm.category?.name ?? null,
        location: locationLabel(
            umkm.destination?.city,
            umkm.destination?.province,
        ),
        hasCertification: umkm.certifications.length > 0,
    }));

    const visibleTestimonialDestinationIds = new Set(
        filterDestinationsByCoverage(
            testimonialResponses.map((response) => response.destination),
            coverageIndex,
        ).map((destination) => destination.id),
    );
    const seenUsers = new Set<string>();
    const seenComments = new Set<string>();
    const seenDestinations = new Set<string>();
    const testimonialCards: TestimonialCard[] = [];

    for (const response of testimonialResponses) {
        if (testimonialCards.length >= 3) break;
        if (!visibleTestimonialDestinationIds.has(response.destination.id)) {
            continue;
        }

        const comment = response.comment?.trim();
        if (!comment) continue;

        const userName = response.user?.name?.trim() || "Traveller SAFAR";
        const userKey = response.userId ?? userName.toLowerCase();
        const commentKey = comment.toLowerCase();
        if (
            seenUsers.has(userKey) ||
            seenComments.has(commentKey) ||
            seenDestinations.has(response.destination.id)
        ) {
            continue;
        }

        const score = Math.max(
            0,
            Math.min(100, Math.round(response.overallScore ?? 0)),
        );

        testimonialCards.push({
            id: response.id,
            userName,
            rating: Math.max(1, Math.min(5, Math.round(score / 20))),
            score,
            comment,
            destinationName: response.destination.name,
            destinationSlug: response.destination.slug,
            destinationLocation: locationLabel(
                response.destination.city,
                response.destination.province,
            ),
        });

        seenUsers.add(userKey);
        seenComments.add(commentKey);
        seenDestinations.add(response.destination.id);
    }

    const coverageBounds = coverageIndex.activePolygons.reduce<{
        south: number;
        west: number;
        north: number;
        east: number;
    } | null>((acc, polygon) => {
        const { south, west, north, east } = polygon.bbox;
        if (!acc) return { south, west, north, east };
        return {
            south: Math.min(acc.south, south),
            west: Math.min(acc.west, west),
            north: Math.max(acc.north, north),
            east: Math.max(acc.east, east),
        };
    }, null);

    return {
        stats: {
            totalDestinations,
            approvedDestinations,
            totalUmkms,
            validCertifications,
            totalFacilities,
            verifiedPercent: percent(approvedDestinations, totalDestinations),
        },
        categories,
        popular,
        verified,
        testimonialCards,
        topUmkmCards,
        facilityHighlights,
        routeIdeas,
        mapDestinations,
        coverageBounds,
    };
}
