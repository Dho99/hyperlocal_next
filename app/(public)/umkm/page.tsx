"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
    Store,
    MapPin,
    Star,
    BadgeCheck,
    Loader2,
    AlertCircle,
    Search,
} from "lucide-react";
import { PhotoAttribution } from "@/components/ui/photo-attribution";
import type { Umkm } from "@/types/umkm";

function getHalalBadge(
    umkm: Umkm,
): { label: string; variant: "certified" | "friendly" | "none" } {
    const cert = umkm.certifications?.[0];
    if (cert?.status === "VALID")
        return { label: "Bersertifikat Halal", variant: "certified" };
    if (umkm.validationStatus === "APPROVED")
        return { label: "Tervalidasi Halal", variant: "certified" };
    if (cert?.status === "PENDING")
        return { label: "Dalam Proses Sertifikasi", variant: "friendly" };
    if (cert?.status === "EXPIRED" || cert?.status === "REVOKED")
        return { label: "Sertifikat Tidak Berlaku", variant: "none" };
    return { label: "Belum Bersertifikat", variant: "none" };
}

function getRatingDisplay(umkm: Umkm): number {
    return umkm.rating ?? umkm.reviewCount ?? 0;
}

interface UmkmApiResponse {
    data: Umkm[];
}

const halalFilters = [
    {
        value: "Semua",
        label: "Semua Status",
        description: "Tampilkan seluruh UMKM.",
    },
    {
        value: "certified",
        label: "Bersertifikat Halal",
        description: "Memiliki sertifikat halal dengan status VALID.",
    },
    {
        value: "friendly",
        label: "Tervalidasi Halal",
        description: "Sudah disetujui admin, tetapi belum punya sertifikat VALID.",
    },
    {
        value: "pending",
        label: "Proses Sertifikasi",
        description: "Sertifikat halal masih berstatus PENDING.",
    },
    {
        value: "uncertified",
        label: "Belum Bersertifikat",
        description: "Belum punya sertifikat dan belum disetujui admin.",
    },
];

function UmkmContent() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const [umkms, setUmkms] = useState<Umkm[]>([]);

    const [isLoadingUmkms, setIsLoadingUmkms] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Read initial halal filter and search from URL
    const activeSearch = searchParams.get("search") || "";
    const activeHalal = searchParams.get("halal") || "Semua";

    const [keyword, setKeyword] = useState(activeSearch);

    // Debounce keyword change to update URL params
    useEffect(() => {
        const handler = setTimeout(() => {
            const params = new URLSearchParams(searchParams.toString());
            if (keyword) {
                params.set("search", keyword);
            } else {
                params.delete("search");
            }
            if (
                searchParams.get("search") !== (keyword || null) &&
                (searchParams.get("search") !== null || keyword !== "")
            ) {
                router.push(`/umkm?${params.toString()}`);
            }
        }, 500);

        return () => clearTimeout(handler);
    }, [keyword, router, searchParams]);

    // Fetch UMKMs when search or halal filter changes
    const fetchUmkms = useCallback(
        async (searchQuery: string, halalGrade: string) => {
            setIsLoadingUmkms(true);
            setError(null);
            try {
                const params = new URLSearchParams();
                params.set("limit", "24");
                if (searchQuery) {
                    params.set("search", searchQuery);
                }
                if (halalGrade && halalGrade !== "Semua") {
                    params.set("halalGrade", halalGrade);
                }

                const res = await fetch(`/api/umkms?${params.toString()}`);
                if (!res.ok) throw new Error("Gagal memuat data UMKM");
                const json: UmkmApiResponse = await res.json();
                setUmkms(json.data || []);
            } catch (err: unknown) {
                setError(
                    err instanceof Error ? err.message : "Terjadi kesalahan",
                );
            } finally {
                setIsLoadingUmkms(false);
            }
        },
        [],
    );

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        fetchUmkms(activeSearch, activeHalal);
    }, [fetchUmkms, activeSearch, activeHalal]);

    const handleHalalChange = (value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        if (value === "Semua") {
            params.delete("halal");
        } else {
            params.set("halal", value);
        }
        router.push(`/umkm?${params.toString()}`);
    };

    return (
        <div className="mx-auto min-h-screen max-w-7xl px-4 pb-8 bg-background">
            <div className="text-center space-y-3 sm:space-y-4 pt-8 sm:pt-12 mb-8 sm:mb-10">
                <h1 className="text-4xl sm:text-5xl font-heading font-bold text-foreground">
                    Pelaku UMKM
                </h1>
                <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                    Temukan berbagai UMKM yang terverifikasi di ekosistem kami.
                </p>
            </div>

            <div className="sticky top-16 z-40 -mx-4 px-4 bg-background/95 backdrop-blur-sm py-4 mb-4">
                <div className="relative max-w-2xl mx-auto">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                        <Search className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <input
                        type="text"
                        value={keyword}
                        onChange={(e) => setKeyword(e.target.value)}
                        placeholder="Cari nama UMKM atau destinasi terdekat (misal: Pantai Karang Tawulan)..."
                        className="w-full rounded-xl border border-border bg-card py-3 pl-11 pr-4 text-sm outline-none transition-colors focus:border-accent focus:ring-1 focus:ring-accent/20"
                    />
                </div>
            </div>

            <section className="mb-6 rounded-xl border border-border/50 bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h2 className="text-sm font-semibold text-foreground">
                            Status Kehalalan
                        </h2>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {halalFilters.find((filter) => filter.value === activeHalal)
                                ?.description ??
                                "Filter berdasarkan data sertifikasi dan validasi admin."}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {halalFilters.map((filter) => (
                            <button
                                key={filter.value}
                                type="button"
                                onClick={() => handleHalalChange(filter.value)}
                                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                                    activeHalal === filter.value
                                        ? "border-accent bg-accent text-white"
                                        : "border-border bg-background text-muted-foreground hover:border-accent hover:text-accent"
                                }`}
                            >
                                {filter.label}
                            </button>
                        ))}
                    </div>
                </div>
            </section>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {isLoadingUmkms && (
                    <div className="col-span-full flex h-64 items-center justify-center">
                        <Loader2 className="h-8 w-8 animate-spin text-accent" />
                    </div>
                )}

                {error && (
                    <div className="col-span-full flex h-64 flex-col items-center justify-center text-center">
                        <AlertCircle className="mb-4 h-10 w-10 text-destructive" />
                        <p className="text-sm text-destructive">{error}</p>
                    </div>
                )}

                {!isLoadingUmkms && !error && (
                    <>
                        {umkms.length === 0 ? (
                            <div className="col-span-full flex h-64 flex-col items-center justify-center text-center">
                                <Store className="mb-4 h-12 w-12 text-muted-foreground/60" />
                                <p className="text-sm text-muted-foreground">
                                    Belum ada pelaku UMKM yang terdaftar
                                    dengan filter ini.
                                </p>
                            </div>
                        ) : (
                            umkms.map((umkm) => {
                                const badge = getHalalBadge(umkm);
                                const coverImage = umkm.images?.[0];
                                const cover = coverImage?.imageUrl;

                                return (
                                    <div key={umkm.id} className="relative">
                                        <Link
                                            href={`/umkm/${umkm.slug}`}
                                            className="group flex flex-col overflow-hidden rounded-xl border border-border/50 bg-card shadow-sm transition-shadow duration-300 hover:shadow-lg"
                                        >
                                            <div className="relative h-48 overflow-hidden">
                                                {cover ? (
                                                    <Image
                                                        src={cover}
                                                        alt={umkm.name}
                                                        fill
                                                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                                                    />
                                                ) : (
                                                    <div className="flex h-full items-center justify-center bg-muted">
                                                        <Store className="h-10 w-10 text-muted-foreground" />
                                                    </div>
                                                )}
                                                {badge && (
                                                    <div
                                                        className={`absolute left-3 top-3 flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold backdrop-blur-sm ${badge.variant ===
                                                            "certified"
                                                            ? "bg-accent/90 text-white"
                                                            : badge.variant === "friendly"
                                                              ? "bg-amber-500/20 text-amber-400"
                                                              : "bg-card/80 text-muted-foreground"
                                                        }`}
                                                    >
                                                        <BadgeCheck size={14} />
                                                        {badge.label}
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex flex-1 flex-col p-4">
                                                <div className="mb-2 flex items-start justify-between">
                                                    <h2 className="line-clamp-1 text-base font-semibold text-foreground">
                                                        {umkm.name}
                                                    </h2>
                                                    <div className="flex shrink-0 items-center gap-1 rounded bg-amber-500/15 px-2 py-0.5 text-sm text-amber-400">
                                                        <Star
                                                            size={14}
                                                            className="fill-current"
                                                        />
                                                        {getRatingDisplay(
                                                            umkm,
                                                        ).toFixed(1)}
                                                        <span className="text-[9px] opacity-75">
                                                            {umkm.ratingSource === "external" ? "Google" : "SAFAR"}
                                                        </span>
                                                    </div>
                                                </div>
                                                <p className="mb-3 flex items-center gap-1 text-sm text-muted-foreground">
                                                    <MapPin size={16} />
                                                    {umkm.address ||
                                                        umkm.destination?.city ||
                                                        "Lokasi UMKM"}
                                                </p>
                                                <div className="mt-auto flex items-center justify-between border-t border-border/50 pt-3">
                                                    <span className="rounded-full bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                                                        {umkm.category?.name ||
                                                            "UMKM"}
                                                    </span>
                                                </div>
                                            </div>
                                        </Link>
                                        <PhotoAttribution
                                            caption={coverImage?.caption}
                                            className="absolute left-2 top-[10.5rem] z-20 max-w-[calc(100%-1rem)] rounded bg-background/90 px-2 py-1 shadow-sm backdrop-blur-sm"
                                        />
                                    </div>
                                );
                            })
                        )}
                    </>
                )}
            </div>
        </div>
    );
}

export default function UmkmPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen flex items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-accent" />
                </div>
            }
        >
            <UmkmContent />
        </Suspense>
    );
}
