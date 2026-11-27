import { describe, expect, it } from "vitest";
import { generateTemplate } from "@/lib/services/import-service";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ExcelJS = require("exceljs");

describe("UMKM import template", () => {
    it("uses a named-range category dropdown", async () => {
        const buffer = await generateTemplate(
            "umkm",
            [{ name: "Oleh-Oleh & Souvenir" }],
            [{ name: "Tasikmalaya" }],
        );
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(buffer);
        const dataSheet = workbook.getWorksheet("Data");
        const categoryCell = dataSheet.getCell("I2");

        expect(categoryCell.dataValidation?.type).toBe("list");
        expect(categoryCell.dataValidation?.formulae).toEqual([
            "KategoriUMKM",
        ]);
        expect(
            workbook.definedNames.model.some(
                (entry: { name: string }) => entry.name === "KategoriUMKM",
            ),
        ).toBe(true);
    });
});
