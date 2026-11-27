import { describe, expect, it } from "vitest";
import { findImportHeaderRow } from "@/lib/services/import-service";

describe("import header detection", () => {
    it("keeps the official template header on row 1", () => {
        const detected = findImportHeaderRow([
            ["Nama UMKM*", "Pemilik", "Kategori*"],
            ["Warung A", "Ahmad", "Kuliner"],
        ]);

        expect(detected?.headerRow).toBe(1);
        expect(detected?.headerIndex.get("name")).toBe(0);
    });

    it("skips a title row above the header", () => {
        const detected = findImportHeaderRow([
            ["KULINER LEGEND TASIKMALAYA"],
            ["NO", "NAMA KULINER", "ALAMAT", "Latitude", "Longitude"],
            ["1", "BASO LAKSANA", "Jl. Pemuda No. 5", "-7.326551", "108.221179"],
        ]);

        expect(detected?.headerRow).toBe(2);
        expect(detected?.headerIndex.get("name")).toBe(1);
    });

    it("skips blank rows above the header", () => {
        const detected = findImportHeaderRow([
            [],
            ["No.", "CAFE", "ALAMAT", "Latitude", "Longitude"],
        ]);

        expect(detected?.headerRow).toBe(2);
        expect(detected?.headerIndex.get("name")).toBe(1);
    });

    it("recognizes legacy sheet-specific name columns", () => {
        expect(
            findImportHeaderRow([["Nama Restoran", "Alamat"]])?.headerIndex.get("name"),
        ).toBe(0);
        expect(
            findImportHeaderRow([["Nama Hotel", "Alamat"]])?.headerIndex.get("name"),
        ).toBe(0);
    });

    it("returns null when no name column exists", () => {
        expect(
            findImportHeaderRow([
                ["LAPORAN DATA"],
                ["NO", "ALAMAT", "Latitude"],
            ]),
        ).toBeNull();
    });
});
