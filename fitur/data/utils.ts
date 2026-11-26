import type { ComponentType } from "react";
import type { Reason, Step, Faq } from "./landing";

export type { Reason, Step, Faq };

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

export function scoreLabel(score: number | null) {
    if (score == null) return "Belum Dinilai";
    if (score >= 80) return "A-Grade";
    if (score >= 60) return "B-Grade";
    return "C-Grade";
}
