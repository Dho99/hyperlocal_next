export const FACILITY_SCOPES = [
    "DESTINATION",
    "UMKM",
    "ACCOMMODATION",
] as const;

export type FacilityScope = (typeof FACILITY_SCOPES)[number];

export const FACILITY_SCOPE_LABELS: Record<FacilityScope, string> = {
    DESTINATION: "Destinasi",
    UMKM: "UMKM",
    ACCOMMODATION: "Penginapan",
};

export function isFacilityScope(value: unknown): value is FacilityScope {
    return (
        typeof value === "string" &&
        (FACILITY_SCOPES as readonly string[]).includes(value)
    );
}
