"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PaginationControls({
    page,
    totalPages,
    onPageChange,
    className,
}: {
    page: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    className?: string;
}) {
    if (totalPages <= 1) return null;

    return (
        <div
            className={cn(
                "mt-4 flex flex-wrap items-center justify-between gap-3",
                className,
            )}
        >
            <p className="text-xs text-muted-foreground">
                Halaman {page} dari {totalPages}
            </p>
            <div className="flex items-center gap-2">
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => onPageChange(page - 1)}
                    aria-label="Halaman sebelumnya"
                >
                    <ChevronLeft className="size-4" />
                    Sebelumnya
                </Button>
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page >= totalPages}
                    onClick={() => onPageChange(page + 1)}
                    aria-label="Halaman berikutnya"
                >
                    Berikutnya
                    <ChevronRight className="size-4" />
                </Button>
            </div>
        </div>
    );
}
