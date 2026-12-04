import { describe, expect, it } from "vitest";
import { accommodationSchema } from "@/lib/validations/accommodation.schema";

const BASE = {
    name: "Penginapan Uji",
    latitude: -7.3,
    longitude: 108.2,
};

describe("accommodation coverage coordinates", () => {
    it("accepts an accommodation with coordinates", () => {
        const parsed = accommodationSchema.parse(BASE);
        expect(parsed.latitude).toBe(-7.3);
        expect(parsed.longitude).toBe(108.2);
    });

    it("requires latitude", () => {
        expect(() =>
            accommodationSchema.parse({ name: BASE.name, longitude: 108.2 }),
        ).toThrow();
    });

    it("requires longitude", () => {
        expect(() =>
            accommodationSchema.parse({ name: BASE.name, latitude: -7.3 }),
        ).toThrow();
    });

    it("ignores legacy destinationId input", () => {
        const parsed = accommodationSchema.parse({
            ...BASE,
            destinationId: "7f9a6b5c-4d3e-4f21-9a8b-7c6d5e4f3a2b",
        });
        expect(parsed).not.toHaveProperty("destinationId");
    });
});
