import { describe, expect, it } from "vitest";
import {
    CONFIDENCE_DESCRIPTIONS,
    CONFIDENCE_LABELS,
    SATISFACTION_DESCRIPTIONS,
    SATISFACTION_LABELS,
    aceshValueToStars,
    evidenceValueToStars,
    starsToAceshValue,
    starsToEvidenceValue,
} from "@/lib/config/acesh-labels";

describe("ACESH star scale mapping", () => {
    it("maps stored values 0-4 to one-based stars", () => {
        expect(aceshValueToStars(0)).toBe(1);
        expect(aceshValueToStars(1)).toBe(2);
        expect(aceshValueToStars(4)).toBe(5);
        expect(aceshValueToStars(null)).toBeNull();
    });

    it("maps selected stars back to the stored 0-4 value", () => {
        expect(starsToAceshValue(1)).toBe(0);
        expect(starsToAceshValue(3)).toBe(2);
        expect(starsToAceshValue(5)).toBe(4);
    });

    it("keeps all five satisfaction levels labelled", () => {
        expect(Object.keys(SATISFACTION_LABELS)).toHaveLength(5);
        expect(Object.keys(SATISFACTION_DESCRIPTIONS)).toHaveLength(5);
    });

    it("maps evidence confidence values to the nearest star", () => {
        expect(evidenceValueToStars(0)).toBe(1);
        expect(evidenceValueToStars(25)).toBe(2);
        expect(evidenceValueToStars(50)).toBe(3);
        expect(evidenceValueToStars(70)).toBe(4);
        expect(evidenceValueToStars(100)).toBe(5);
        expect(evidenceValueToStars(null)).toBeNull();
    });

    it("maps confidence stars back to 0-100 values", () => {
        expect(starsToEvidenceValue(1)).toBe(0);
        expect(starsToEvidenceValue(3)).toBe(50);
        expect(starsToEvidenceValue(5)).toBe(100);
    });

    it("keeps all five confidence levels labelled", () => {
        expect(Object.keys(CONFIDENCE_LABELS)).toHaveLength(5);
        expect(Object.keys(CONFIDENCE_DESCRIPTIONS)).toHaveLength(5);
    });
});
