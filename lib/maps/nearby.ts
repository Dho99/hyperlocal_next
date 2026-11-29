import { haversineDistance } from "@/lib/utils/haversine-distance";

export interface CoordinateItem {
    latitude: number | null;
    longitude: number | null;
}

export interface CoordinateOrigin {
    latitude: number;
    longitude: number;
}

/**
 * Annotate items with their distance from the user and sort nearest-first.
 * Items without valid coordinates are excluded.
 */
export function withDistanceFrom<T extends CoordinateItem>(
    items: T[],
    origin: CoordinateOrigin,
): Array<T & { distanceKm: number }> {
    return items
        .filter(
            (item): item is T & { latitude: number; longitude: number } =>
                item.latitude != null && item.longitude != null,
        )
        .map((item) => ({
            ...item,
            distanceKm: haversineDistance(
                origin.latitude,
                origin.longitude,
                item.latitude,
                item.longitude,
            ),
        }))
        .sort((a, b) => a.distanceKm - b.distanceKm);
}

/** Keep only items inside the selected radius. */
export function withinRadius<T extends { distanceKm: number }>(
    items: T[],
    radiusKm: number,
): T[] {
    return items.filter((item) => item.distanceKm <= radiusKm);
}