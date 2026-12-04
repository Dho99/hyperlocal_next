import { describe, expect, it } from "vitest";
import { makeUniqueSlug, slugifyName } from "@/lib/utils/slug";

describe("slug utilities", () => {
    it("normalizes names into URL-safe slugs", () => {
        expect(slugifyName("Warung Makan Barokah")).toBe(
            "warung-makan-barokah",
        );
        expect(slugifyName("  Pantai Karang Malang!  ")).toBe(
            "pantai-karang-malang",
        );
        expect(slugifyName("Café & Resto")).toBe("cafe-resto");
    });

    it("adds a suffix when the slug is already used", () => {
        const taken = new Set(["warung-halal"]);
        expect(makeUniqueSlug("warung-halal", taken)).toBe("warung-halal-2");
        expect(makeUniqueSlug("warung-halal", taken)).toBe("warung-halal-3");
    });

    it("falls back when the name has no usable characters", () => {
        expect(slugifyName("!!!")).toBe("item");
    });
});