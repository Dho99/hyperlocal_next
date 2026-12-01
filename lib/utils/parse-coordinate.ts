/**
 * Parses latitude/longitude values from spreadsheets that may use either
 * Indonesian decimal commas or standard decimal dots. Excel text cells and
 * manually typed coordinates otherwise arrive as strings.
 */
export function parseCoordinate(value: unknown): number | null {
    if (value === null || value === undefined) return null;
    if (typeof value === "number") {
        return Number.isFinite(value) ? value : null;
    }

    let normalized = String(value)
        .trim()
        .replace(/\u2212/g, "-")
        .replace(/[\u00a0\s]/g, "")
        .replace(/[°]/g, "");

    if (!normalized) return null;

    const commaIndex = normalized.lastIndexOf(",");
    const dotIndex = normalized.lastIndexOf(".");

    if (commaIndex >= 0 && dotIndex >= 0) {
        if (commaIndex > dotIndex) {
            normalized = normalized.replace(/\./g, "").replace(/,/g, ".");
        } else {
            normalized = normalized.replace(/,/g, "");
        }
    } else if (commaIndex >= 0) {
        normalized = normalized.replace(/,/g, ".");
    }

    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
}
