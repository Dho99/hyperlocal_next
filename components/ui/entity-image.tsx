"use client";

import Image from "next/image";
import { useState } from "react";
import {
    getEntityPlaceholder,
    type PlaceholderEntityType,
} from "@/lib/config/entity-placeholders";

interface EntityImageProps {
    src?: string | null;
    type: PlaceholderEntityType;
    categoryName?: string | null;
    alt: string;
    fill?: boolean;
    width?: number;
    height?: number;
    sizes?: string;
    className?: string;
    priority?: boolean;
    onLoad?: () => void;
}

export function EntityImage({
    src,
    type,
    categoryName,
    alt,
    fill = false,
    width = 640,
    height = 480,
    sizes,
    className,
    priority = false,
    onLoad,
}: EntityImageProps) {
    const [failed, setFailed] = useState(false);
    const placeholder = getEntityPlaceholder(type, categoryName);
    const imageSrc = !src || failed ? placeholder : src;

    const handleError = () => {
        if (!failed) setFailed(true);
    };

    if (fill) {
        return (
            <Image
                src={imageSrc}
                alt={alt}
                fill
                sizes={sizes}
                priority={priority}
                className={className}
                onError={handleError}
                onLoad={onLoad}
            />
        );
    }

    return (
        <Image
            src={imageSrc}
            alt={alt}
            width={width}
            height={height}
            sizes={sizes}
            priority={priority}
            className={className}
            onError={handleError}
            onLoad={onLoad}
        />
    );
}