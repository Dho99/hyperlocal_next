"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

type StarSize = "sm" | "md" | "lg";

const ICON_SIZE: Record<StarSize, string> = {
    sm: "size-4",
    md: "size-5",
    lg: "size-6",
};

export interface StarRatingInputProps {
    value: number | null;
    onChange: (value: number) => void;
    max?: number;
    size?: StarSize;
    labels?: Record<number, string>;
    descriptions?: Record<number, string>;
    readOnly?: boolean;
    disabled?: boolean;
    allowClear?: boolean;
    ariaLabel?: string;
    className?: string;
}

export function StarRatingInput({
    value,
    onChange,
    max = 5,
    size = "md",
    labels,
    descriptions,
    readOnly = false,
    disabled = false,
    allowClear = false,
    ariaLabel = "Rating bintang",
    className,
}: StarRatingInputProps) {
    const [hover, setHover] = useState<number | null>(null);
    const selected = value != null && value > 0 ? value : null;
    const displayValue = hover ?? selected;
    const isInteractive = !readOnly && !disabled;

    if (readOnly) {
        return (
            <StarRatingDisplay
                value={selected}
                max={max}
                size={size}
                labels={labels}
                className={className}
            />
        );
    }

    return (
        <div
            role="group"
            aria-label={ariaLabel}
            className={cn("inline-flex items-center gap-0.5", className)}
            onMouseLeave={() => setHover(null)}
        >
            {Array.from({ length: max }, (_, index) => {
                const star = index + 1;
                const label = labels?.[star];
                const description = descriptions?.[star];
                const selectedStar = selected === star;

                return (
                    <button
                        key={star}
                        type="button"
                        disabled={disabled}
                        aria-label={
                            label
                                ? `${star} bintang: ${label}`
                                : `${star} bintang`
                        }
                        aria-pressed={selectedStar}
                        title={
                            description
                                ? `${label ?? `${star} bintang`}: ${description}`
                                : label
                        }
                        onClick={() => {
                            if (!isInteractive) return;
                            if (allowClear && selected === star) {
                                onChange(0);
                                return;
                            }
                            onChange(star);
                        }}
                        onMouseEnter={() => {
                            if (isInteractive) setHover(star);
                        }}
                        onFocus={() => {
                            if (isInteractive) setHover(star);
                        }}
                        onBlur={() => setHover(null)}
                        className={cn(
                            "inline-flex size-11 items-center justify-center rounded-md transition-colors",
                            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                            "disabled:cursor-not-allowed disabled:opacity-60",
                        )}
                    >
                        <Star
                            aria-hidden="true"
                            className={cn(
                                ICON_SIZE[size],
                                star <= (displayValue ?? 0)
                                    ? "fill-amber-500 text-amber-600"
                                    : "fill-transparent text-muted-foreground",
                            )}
                        />
                    </button>
                );
            })}
        </div>
    );
}

export interface StarRatingDisplayProps {
    value: number | null;
    max?: number;
    size?: StarSize;
    labels?: Record<number, string>;
    className?: string;
}

export function StarRatingDisplay({
    value,
    max = 5,
    size = "md",
    labels,
    className,
}: StarRatingDisplayProps) {
    const selected = value != null && value > 0 ? value : null;
    const label = selected && labels?.[selected] ? `: ${labels[selected]}` : "";

    return (
        <span
            role="img"
            aria-label={
                selected
                    ? `${selected} dari ${max} bintang${label}`
                    : "Belum dinilai"
            }
            className={cn("inline-flex items-center gap-0.5", className)}
        >
            {Array.from({ length: max }, (_, index) => {
                const star = index + 1;
                return (
                    <Star
                        key={star}
                        aria-hidden="true"
                        className={cn(
                            ICON_SIZE[size],
                            star <= (selected ?? 0)
                                ? "fill-amber-500 text-amber-600"
                                : "fill-transparent text-muted-foreground",
                        )}
                    />
                );
            })}
        </span>
    );
}