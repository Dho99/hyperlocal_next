"use client";

import { useState, useMemo, useDeferredValue } from "react";
import Image from "next/image";
import Link from "next/link";
import {
    MapPin,
    Star,
    Search,
    Loader2,
    Building,
    AlertCircle,
    BadgeCheck,
    Clock,
    XCircle,
    RefreshCw,
} from "lucide-react";
import { useCursorPagination } from "@/hooks/use-cursor-pagination";
import { InfiniteScroll } from "@/components/ui/infinite-scroll";
import type { Accommodation } from "@/types/accommodation";
import { HalalBadge } from "@/components/ui/halal-badge";
import { PhotoAttribution } from "@/components/ui/photo-attribution";

const VALIDATION_STATUS_META: Record<
    string,
    { label: string; className: string; icon: typeof BadgeCheck }
> = {
    APPROVED: {
        label: "Tervalidasi Halal",
        className: "bg-emerald-600/90 text-white",
        icon: BadgeCheck,
    },
    PENDING: {
        label: "Menunggu Validasi",
        className: "bg-amber-500/90 text-white",
        icon: Clock,
    },
    REJECTED: {
        label: "Ditolak",
        className: "bg-red-600/90 text-white",
        icon: XCircle,
    },
    REVISION: {
        label: "Perlu Revisi",
        className: "bg-blue-600/90 text-white",
        icon: RefreshCw,
    },
};

const VALIDATION_FILTERS = [
    {
        value: "all",
        label: "Semua Status",
        description: "Tampilkan seluruh penginapan.",
    },
    {
        value: "APPROVED",
        label: "Tervalidasi",
        description: "Penginapan yang sudah disetujui.",
    },
    {
        value: "PENDING",
        label: "Menunggu Validasi",
        description: "Penginapan yang masih menunggu validasi.",
    },
    {
        value: "REJECTED",
        label: "Ditolak",
        description: "Penginapan yang ditolak saat validasi.",
    },
    {
        value: "REVISION",
        label: "Perlu Revisi",
        description: "Penginapan yang perlu melengkapi data.",
    },
] as const;

function AccommodationCard({ item }: { item: Accommodation }) {
    const primaryImageData = item.images?.[0];
    const primaryImage = primaryImageData?.imageUrl ?? null;
    const facilityNames = item.facilities?.map((f) => f.facility.name) ?? [];
    const status = VALIDATION_STATUS_META[item.validationStatus];
    const StatusIcon = status?.icon;

    return (
        <div className="relative">
            <Link
                href={`/penginapan/${item.id}`}
                className="group relative block rounded-xl bg-card/70 backdrop-blur-md border border-border/40 shadow-sm hover:shadow-lg transition-all duration-300 hover:-translate-y-1"
            >
                <HalalBadge score={item.validatedScore} />
                <div className="relative h-48 bg-muted rounded-t-xl overflow-hidden">
                    {primaryImage ? (
                        <Image
                            src={primaryImage}
                            alt={item.name}
                            fill
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        />
                    ) : (
                        <div className="flex h-full items-center justify-center rounded-t-xl overflow-hidden">
                            <Building className="h-10 w-10 text-muted-foreground" />
                        </div>
                    )}
                    {status && StatusIcon && (
                        <div className="absolute bottom-2 left-2">
                            <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold shadow-sm backdrop-blur-sm ${status.className}`}
                            >
                                <StatusIcon size={11} />
                                {status.label}
                            </span>
                        </div>
                    )}
                    {item.rating != null && item.rating > 0 && (
                        <div className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-background/85 px-2.5 py-1 text-xs font-semibold text-foreground shadow-sm backdrop-blur-md">
                            <Star className="size-3.5 fill-amber-400 text-amber-400" />
                            {item.rating.toFixed(1)}
                            <span className="text-[9px] font-medium opacity-75">
                                {item.ratingSource === "external" ? "Google" : "SAFAR"}
                            </span>
                        </div>
                    )}
                </div>
                <div className="p-4 space-y-2">
                    <h3 className="font-heading font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                        {item.name}
                    </h3>
                    {item.city && (
                        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                            <MapPin className="size-3.5 shrink-0" />
                            {item.city}
                            {item.province ? `, ${item.province}` : ""}
                        </p>
                    )}
                    {facilityNames.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                            {facilityNames.slice(0, 4).map((name) => (
                                <span
                                    key={name}
                                    className="text-xs bg-accent/10 text-accent px-2 py-0.5 rounded-full border border-accent/20"
                                >
                                    {name}
                                </span>
                            ))}
                            {facilityNames.length > 4 && (
                                <span className="text-xs text-muted-foreground">
                                    +{facilityNames.length - 4}
                                </span>
                            )}
                        </div>
                    )}
                </div>
            </Link>
            <PhotoAttribution
                caption={primaryImageData?.caption}
                className="absolute left-2 top-[10.5rem] z-20 max-w-[calc(100%-1rem)] rounded bg-background/90 px-2 py-1 shadow-sm backdrop-blur-sm"
            />
        </div>
    );
}

export function PublicAccommodationList() {
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const deferredSearch = useDeferredValue(search);

    const params = useMemo(() => {
        const p: Record<string, string> = {};
        if (deferredSearch.trim()) p.search = deferredSearch.trim();
        p.validationStatus =
            statusFilter === "all"
                ? "APPROVED,PENDING,REJECTED,REVISION"
                : statusFilter;
        return p;
    }, [deferredSearch, statusFilter]);

    const { data, isLoading, error, hasMore, loadMore } =
        useCursorPagination<Accommodation>({
            url: "/api/accommodations",
            limit: 12,
            params,
        });

    return (
        <div className="space-y-8">
            <div className="sticky top-16 z-40 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 bg-background/95 backdrop-blur-sm py-4">
                <div className="relative max-w-2xl mx-auto">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                        <Search className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <input
                        type="text"
                        placeholder="Cari penginapan..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full rounded-xl border border-border bg-card py-3 pl-11 pr-4 text-sm outline-none transition-colors focus:border-accent focus:ring-1 focus:ring-accent/20"
                    />
                </div>
            </div>

            <section className="rounded-xl border border-border/50 bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="text-sm font-semibold text-foreground">
                            Status Validasi
                        </h2>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {VALIDATION_FILTERS.find(
                                (filter) => filter.value === statusFilter,
                            )?.description ??
                                "Filter penginapan berdasarkan status validasi."}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {VALIDATION_FILTERS.map((filter) => (
                            <button
                                key={filter.value}
                                type="button"
                                onClick={() => setStatusFilter(filter.value)}
                                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                                    statusFilter === filter.value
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

            {error && (
                <div className="flex items-center justify-center gap-2 text-red-600 bg-red-50 rounded-xl p-4">
                    <AlertCircle className="size-5" />
                    <span className="text-sm">{error.message}</span>
                </div>
            )}

            <InfiniteScroll
                hasMore={hasMore}
                isLoading={isLoading}
                next={loadMore}
                loadingComponent={
                    <div className="flex items-center justify-center py-8">
                        <Loader2 className="h-8 w-8 animate-spin text-accent" />
                    </div>
                }
                endComponent={
                    data.length > 0 ? (
                        <p className="text-center text-sm text-muted-foreground py-8">
                            Semua penginapan telah dimuat
                        </p>
                    ) : !isLoading ? (
                        <p className="text-center text-sm text-muted-foreground py-8">
                            {search
                                ? "Tidak ada penginapan yang sesuai"
                                : "Belum ada penginapan tersedia"}
                        </p>
                    ) : null
                }
            >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {data.map((item) => (
                        <AccommodationCard key={item.id} item={item} />
                    ))}
                </div>
            </InfiniteScroll>
        </div>
    );
}
