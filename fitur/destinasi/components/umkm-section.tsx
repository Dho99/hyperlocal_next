"use client";

import { useMemo, useState } from "react";
import { Star, CheckCircle2 } from "lucide-react";
import { Combobox } from "@/components/ui/combobox";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { EntityImage } from "@/components/ui/entity-image";
import {
    formatDistance,
    type NearbyUmkm,
} from "@/fitur/destinasi/data/destinasi-detail-data";

const PAGE_SIZE = 6;

interface UmkmSectionProps {
    umkms: NearbyUmkm[];
}

export function UmkmSection({ umkms }: UmkmSectionProps) {
    const [categoryFilter, setCategoryFilter] = useState("");
    const [page, setPage] = useState(1);

    const categoryOptions = useMemo(() => {
        const categories = new Map<string, string>();
        for (const umkm of umkms) {
            if (umkm.category) {
                categories.set(umkm.category.id, umkm.category.name);
            }
        }
        return [
            { value: "", label: "Semua Kategori" },
            ...Array.from(categories.entries())
                .sort(([, a], [, b]) => a.localeCompare(b))
                .map(([value, label]) => ({ value, label })),
        ];
    }, [umkms]);

    const filtered = useMemo(
        () =>
            categoryFilter
                ? umkms.filter(
                      (umkm) => umkm.category?.id === categoryFilter,
                  )
                : umkms,
        [categoryFilter, umkms],
    );
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const pageItems = filtered.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE,
    );

    if (umkms.length === 0) return null;

    return (
        <section>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground">
                        UMKM di Sekitar Destinasi ({filtered.length})
                    </h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Berdasarkan radius keterjangkauan destinasi.
                    </p>
                </div>
                <Combobox
                    value={categoryFilter}
                    onValueChange={(value) => {
                        setCategoryFilter(value);
                        setPage(1);
                    }}
                    options={categoryOptions}
                    placeholder="Semua Kategori"
                    searchPlaceholder="Cari kategori UMKM..."
                    ariaLabel="Filter kategori UMKM"
                    className="h-9 sm:w-[220px]"
                />
            </div>

            {pageItems.length === 0 ? (
                <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                    Tidak ada UMKM pada kategori tersebut.
                </p>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {pageItems.map((umkm) => (
                        <div
                            key={umkm.id}
                            className="bg-card border border-border/50 rounded-xl overflow-hidden shadow-sm"
                        >
                            <div className="flex gap-3 p-3">
                                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-accent">
                                    <EntityImage
                                        src={umkm.primaryImage}
                                        type="umkm"
                                        categoryName={umkm.category?.name}
                                        alt={umkm.name}
                                        fill
                                        sizes="80px"
                                        className="object-cover"
                                    />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-start justify-between gap-2">
                                        <h3 className="line-clamp-2 text-sm font-bold text-foreground">
                                            {umkm.name}
                                        </h3>
                                        {umkm.validCertification && (
                                            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                                        )}
                                    </div>
                                    <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                                        {umkm.category?.name ?? "UMKM"}
                                        {" · "}
                                        {formatDistance(umkm.distance)}
                                    </p>
                                    {umkm.rating != null && (
                                        <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-foreground">
                                            <Star className="size-3 fill-[#e7c365] text-[#e7c365]" />
                                            {umkm.rating.toFixed(1)}
                                            <span className="text-[9px] opacity-75">
                                                {umkm.ratingSource === "external"
                                                    ? "Google"
                                                    : "SAFAR"}
                                            </span>
                                            {umkm.reviewCount != null && (
                                                <span className="font-normal text-muted-foreground">
                                                    ({umkm.reviewCount})
                                                </span>
                                            )}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <PaginationControls
                page={currentPage}
                totalPages={totalPages}
                onPageChange={setPage}
            />
        </section>
    );
}
