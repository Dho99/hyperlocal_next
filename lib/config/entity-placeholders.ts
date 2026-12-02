export type PlaceholderEntityType = "destination" | "umkm" | "accommodation";

const DESTINATION_PLACEHOLDERS: Record<string, string> = {
    pantai: "/Pantai.jpg",
    wisata: "/wisata_alam.jpg",
    wisataalam: "/wisata_alam.jpg",
    tamanrekreasi: "/taman_rekreasi.jpg",
    wisatareligi: "/Wisata_religi.jpg",
    masjid: "/Wisata_religi.jpg",
    mosque: "/Wisata_religi.jpg",
};

const UMKM_PLACEHOLDERS: Record<string, string> = {
    kuliner: "/makanan_halal2.jpg",
    kulinerhalal: "/makanan_halal2.jpg",
    oleholehsouvenir: "/souvenir.jpg",
    fashionmuslim: "/fashion_muslim.jpg",
    umkm: "/souvenir.jpg",
    penginapan: "/Hotel_Syariah.jpg",
};

const FALLBACKS: Record<PlaceholderEntityType, string> = {
    destination: "/taman_rekreasi.jpg",
    umkm: "/souvenir.jpg",
    accommodation: "/Hotel_Syariah.jpg",
};

function normalizeCategory(value?: string | null): string {
    return (value ?? "")
        .toLowerCase()
        .replace(/&/g, "")
        .replace(/[^a-z0-9]/g, "");
}

export function getDestinationPlaceholder(categoryName?: string | null): string {
    return (
        DESTINATION_PLACEHOLDERS[normalizeCategory(categoryName)] ??
        FALLBACKS.destination
    );
}

export function getUmkmPlaceholder(categoryName?: string | null): string {
    return (
        UMKM_PLACEHOLDERS[normalizeCategory(categoryName)] ??
        FALLBACKS.umkm
    );
}

export function getAccommodationPlaceholder(): string {
    return FALLBACKS.accommodation;
}

export function getEntityPlaceholder(
    type: PlaceholderEntityType,
    categoryName?: string | null,
): string {
    if (type === "destination") return getDestinationPlaceholder(categoryName);
    if (type === "umkm") return getUmkmPlaceholder(categoryName);
    return getAccommodationPlaceholder();
}