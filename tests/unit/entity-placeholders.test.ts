import { describe, expect, it } from "vitest";
import {
    getAccommodationPlaceholder,
    getDestinationPlaceholder,
    getUmkmPlaceholder,
} from "@/lib/config/entity-placeholders";

describe("entity placeholders", () => {
    it("maps destination categories to local images", () => {
        expect(getDestinationPlaceholder("Pantai")).toBe("/Pantai.jpg");
        expect(getDestinationPlaceholder("Wisata Alam")).toBe(
            "/wisata_alam.jpg",
        );
        expect(getDestinationPlaceholder("Wisata Religi")).toBe(
            "/Wisata_religi.jpg",
        );
    });

    it("maps UMKM categories to local images", () => {
        expect(getUmkmPlaceholder("Kuliner Halal")).toBe(
            "/makanan_halal2.jpg",
        );
        expect(getUmkmPlaceholder("Oleh-Oleh & Souvenir")).toBe(
            "/souvenir.jpg",
        );
    });

    it("falls back when category is unknown", () => {
        expect(getDestinationPlaceholder("Tidak Dikenal")).toBe(
            "/taman_rekreasi.jpg",
        );
        expect(getUmkmPlaceholder(null)).toBe("/souvenir.jpg");
        expect(getAccommodationPlaceholder()).toBe("/Hotel_Syariah.jpg");
    });
});