"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { Combobox } from "@/components/ui/combobox";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { FACILITY_LABELS } from "@/lib/config/halal-readiness";
import {
    getFacilityIcon,
    getFacilityIconBg,
    formatDistance,
    type FacilityInfo,
} from "@/fitur/destinasi/data/destinasi-detail-data";

const PAGE_SIZE = 6;

interface FacilitiesSectionProps {
    facilities: FacilityInfo[];
}

function PhotoValidityBadge({
    validity,
}: {
    validity: FacilityInfo["photoValidity"];
}) {
    if (!validity) {
        return (
            <span className="mt-2 inline-flex rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                Belum ada bukti foto
            </span>
        );
    }
    if (validity.invalidPosition > 0) {
        return (
            <span className="mt-2 inline-flex rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                Bukti foto di luar radius
            </span>
        );
    }
    if (validity.invalidTime > 0) {
        return (
            <span className="mt-2 inline-flex rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-700">
                Waktu foto tidak wajar
            </span>
        );
    }
    if (validity.valid === validity.total) {
        return (
            <span className="mt-2 inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                Bukti foto valid ({validity.valid}/{validity.total})
            </span>
        );
    }
    return (
        <span className="mt-2 inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
            Sebagian bukti tanpa metadata
        </span>
    );
}

function getTypeLabel(type: string | null): string {
    if (!type) return "-";
    const known = FACILITY_LABELS[type as keyof typeof FACILITY_LABELS];
    if (known) return known;
    return type
        .replace(/_/g, " ")
        .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function FacilitiesSection({ facilities }: FacilitiesSectionProps) {
    const [typeFilter, setTypeFilter] = useState("");
    const [page, setPage] = useState(1);

    const typeOptions = useMemo(() => {
        const types = Array.from(
            new Set(
                facilities
                    .map((facility) => facility.type)
                    .filter((type): type is string => Boolean(type)),
            ),
        ).sort();
        return [
            { value: "", label: "Semua Tipe" },
            ...types.map((type) => ({ value: type, label: getTypeLabel(type) })),
        ];
    }, [facilities]);

    const filtered = useMemo(
        () =>
            typeFilter
                ? facilities.filter(
                      (facility) => facility.type === typeFilter,
                  )
                : facilities,
        [facilities, typeFilter],
    );
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const pageItems = filtered.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE,
    );

    if (facilities.length === 0) {
        return (
            <section id="fasilitas">
                <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground mb-4">
                    Fasilitas Terdekat
                </h2>
                <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                    Belum ada fasilitas yang terdata untuk destinasi ini.
                </p>
            </section>
        );
    }

    return (
        <section id="fasilitas">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground">
                        Fasilitas Terdekat
                    </h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                        {filtered.length} fasilitas ditemukan
                    </p>
                </div>
                <Combobox
                    value={typeFilter}
                    onValueChange={(value) => {
                        setTypeFilter(value);
                        setPage(1);
                    }}
                    options={typeOptions}
                    placeholder="Semua Tipe"
                    searchPlaceholder="Cari tipe fasilitas..."
                    ariaLabel="Filter tipe fasilitas"
                    className="h-9 sm:w-[220px]"
                />
            </div>

            {pageItems.length === 0 ? (
                <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                    Tidak ada fasilitas dengan tipe tersebut.
                </p>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {pageItems.map((fac) => {
                        const Icon = getFacilityIcon(fac.type);
                        const iconBg = getFacilityIconBg(fac.type);
                        return (
                            <div
                                key={fac.id}
                                className="bg-card border border-border/50 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow"
                            >
                                <div
                                    className={cn(
                                        "w-12 h-12 rounded-lg flex items-center justify-center mb-4",
                                        iconBg,
                                    )}
                                >
                                    <Icon className="size-6" />
                                </div>
                                <h3 className="font-bold text-sm mb-1 text-foreground line-clamp-1">
                                    {fac.instanceName || fac.name}
                                </h3>
                                <p className="text-xs text-muted-foreground">
                                    {formatDistance(fac.distance)}
                                    {fac.travelMinutes != null
                                        ? ` · ${fac.travelMinutes} menit`
                                        : ""}
                                    {fac.type
                                        ? ` · ${getTypeLabel(fac.type)}`
                                        : ""}
                                </p>
                                <div className="flex">
                                    <PhotoValidityBadge
                                        validity={fac.photoValidity}
                                    />
                                </div>
                            </div>
                        );
                    })}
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
