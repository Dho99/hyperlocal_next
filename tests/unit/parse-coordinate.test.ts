import { describe, expect, it } from "vitest";
import { parseCoordinate } from "@/lib/utils/parse-coordinate";

describe("parseCoordinate", () => {
    it("parses dot decimals", () => {
        expect(parseCoordinate("-7.326551")).toBeCloseTo(-7.326551);
        expect(parseCoordinate("108.221179")).toBeCloseTo(108.221179);
    });

    it("parses Indonesian comma decimals", () => {
        expect(parseCoordinate("-7,326551")).toBeCloseTo(-7.326551);
        expect(parseCoordinate("108,221179")).toBeCloseTo(108.221179);
    });

    it("parses numbers, spaces, degree symbols, and unicode minus", () => {
        expect(parseCoordinate(-7.326551)).toBeCloseTo(-7.326551);
        expect(parseCoordinate(" -7,326551 ")).toBeCloseTo(-7.326551);
        expect(parseCoordinate("-7,326551°")).toBeCloseTo(-7.326551);
        expect(parseCoordinate("\u22127,326551")).toBeCloseTo(-7.326551);
    });

    it("handles values containing both separators", () => {
        expect(parseCoordinate("-7.326,551")).toBeCloseTo(-7326.551);
        expect(parseCoordinate("-7,326.551")).toBeCloseTo(-7326.551);
    });

    it("returns null for empty or invalid values", () => {
        expect(parseCoordinate(null)).toBeNull();
        expect(parseCoordinate(undefined)).toBeNull();
        expect(parseCoordinate("")).toBeNull();
        expect(parseCoordinate("abc")).toBeNull();
        expect(parseCoordinate("NaN")).toBeNull();
    });
});
