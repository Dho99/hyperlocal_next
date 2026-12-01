import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/lib/generated/prisma";
import { parseCoordinate } from "@/lib/utils/parse-coordinate";

export type ImportType = "destination" | "umkm" | "accommodation" | "facility";

export interface ImportError {
  row: number;
  field: string;
  message: string;
}

export interface ImportResult {
  inserted: number;
  total: number;
  errors: ImportError[];
}

export interface ImportPreviewRow {
  rowNum: number;
  data: Record<string, string>;
  errors: ImportError[];
}

export interface ImportPreviewResult {
  type: ImportType;
  total: number;
  validCount: number;
  previewLimit: number;
  limitExceeded: boolean;
  rows: ImportPreviewRow[];
  errors: ImportError[];
  categories: string[];
}

export const IMPORT_PREVIEW_LIMIT = 20;

export interface ParsedImportRow {
  rowNum: number;
  data: Record<string, string>;
}

interface ImportPreparation<TCreate> {
  toInsert: TCreate[];
  errors: ImportError[];
}

const DESTINATION_COLUMNS = [
  { key: "name", label: "Nama Destinasi*" },
  { key: "address", label: "Alamat" },
  { key: "city", label: "Kota" },
  { key: "province", label: "Provinsi" },
  { key: "latitude", label: "Latitude" },
  { key: "longitude", label: "Longitude" },
  { key: "description", label: "Deskripsi" },
  { key: "categoryName", label: "Kategori*" },
  { key: "coverageAreaName", label: "Wilayah Cakupan" },
] as const;

const UMKM_COLUMNS = [
  { key: "name", label: "Nama UMKM*" },
  { key: "owner", label: "Pemilik" },
  { key: "address", label: "Alamat" },
  { key: "phone", label: "Telepon" },
  { key: "estimatedCost", label: "Estimasi Biaya" },
  { key: "latitude", label: "Latitude" },
  { key: "longitude", label: "Longitude" },
  { key: "description", label: "Deskripsi" },
  { key: "categoryName", label: "Kategori*" },
  { key: "coverageAreaName", label: "Wilayah Cakupan" },
  { key: "destinationName", label: "Destinasi Terkait" },
] as const;

const ACCOMMODATION_COLUMNS = [
  { key: "name", label: "Nama Penginapan*" },
  { key: "address", label: "Alamat" },
  { key: "city", label: "Kota" },
  { key: "province", label: "Provinsi" },
  { key: "phone", label: "Telepon" },
  { key: "website", label: "Website" },
  { key: "estimatedCost", label: "Estimasi Biaya" },
  { key: "latitude", label: "Latitude" },
  { key: "longitude", label: "Longitude" },
  { key: "description", label: "Deskripsi" },
] as const;

const FACILITY_COLUMNS = [
  { key: "name", label: "Nama Fasilitas*" },
  { key: "description", label: "Deskripsi" },
  { key: "facilityType", label: "Tipe Fasilitas" },
  { key: "weight", label: "Bobot" },
  { key: "maxDistance", label: "Jarak Maksimal (km)" },
  { key: "latitude", label: "Latitude" },
  { key: "longitude", label: "Longitude" },
] as const;

function isRowNumberName(value?: string): boolean {
  return Boolean(value && /^\d+$/.test(value.trim()));
}

// ─── Header aliases & sheet resolution ───────────────────────────────────────
// The admin UI accepts one .xlsx per type, but legacy combined workbooks
// (e.g. dataset_pritim/*.xlsx) contain one sheet per category with the same
// labels in varying order. Header-based mapping keeps both working.

function normalizeImportHeader(header: string): string {
  return header.toLowerCase().replace(/\*/g, "").replace(/[^a-z0-9]/g, "");
}

const IMPORT_HEADER_ALIASES: Record<string, string[]> = {
  name: [
    "namadestinasi",
    "namaumkm",
    "namapenginapan",
    "namafasilitas",
    "namakuliner",
    "namarestoran",
    "namahotel",
    "namacafe",
    "destinasiwisata",
    "nama",
    "name",
    "cafe",
  ],
  address: ["alamat", "address"],
  city: ["kota", "city", "kabupatenkota"],
  province: ["provinsi", "province"],
  latitude: ["latitude", "lat", "lintang"],
  longitude: ["longitude", "long", "lon", "bujur"],
  description: ["deskripsi", "description", "keterangan"],
  categoryName: ["kategori", "category", "categoryname"],
  coverageAreaName: ["wilayahcakupan", "wilayah", "coveragearea", "coverageareaname"],
  owner: ["pemilik", "owner", "namapemilik"],
  phone: ["telepon", "phone", "telp", "nomortelepon", "kontak"],
  estimatedCost: ["estimasibiaya", "estimatedcost", "biaya", "harga", "tarif"],
  destinationName: ["destinasiterkait", "destinationname", "destinasi", "destination"],
  website: ["website", "situs", "situsweb", "url"],
  facilityType: ["tipefasilitas", "facilitytype", "tipe", "jenisfasilitas"],
  weight: ["bobot", "weight"],
  maxDistance: ["jarakmaksimalkm", "jarakmaksimal", "maxdistance", "jarak", "jarakkm"],
  icon: ["ikon", "icon"],
};

/** Map header texts (row 1) to import keys. Exported for testing/reuse. */
export function buildHeaderIndex(headers: string[]): Map<string, number> {
  const index = new Map<string, number>();
  headers.forEach((h, i) => {
    const normalized = normalizeImportHeader(h);
    if (!normalized) return;
    for (const [key, aliases] of Object.entries(IMPORT_HEADER_ALIASES)) {
      if (aliases.includes(normalized)) {
        if (!index.has(key)) index.set(key, i);
        break;
      }
    }
  });
  return index;
}

const MAX_HEADER_SCAN_ROWS = 10;

/**
 * Find the header row within the first rows of a sheet. Older workbooks
 * often put a title or blank row above the table header; the official
 * template still has its header in row 1.
 *
 * Exported for testing/reuse.
 */
export function findImportHeaderRow(rows: string[][]): {
  headerRow: number;
  headerIndex: Map<string, number>;
} | null {
  const limit = Math.min(rows.length, MAX_HEADER_SCAN_ROWS);
  for (let i = 0; i < limit; i++) {
    const headerIndex = buildHeaderIndex(rows[i] ?? []);
    if (headerIndex.has("name")) {
      return { headerRow: i + 1, headerIndex };
    }
  }
  return null;
}

const IMPORT_SHEET_CANDIDATES: Record<ImportType, string[]> = {
  destination: ["data", "destinasi", "destination", "destinations"],
  umkm: ["data", "umkm"],
  accommodation: ["data", "penginapan", "accommodation", "accommodations", "akomodasi"],
  facility: ["data", "fasilitas", "facility", "facilities"],
};

interface ImportWorkbook {
  getWorksheet(name: string): unknown;
  worksheets: { name: string }[];
}

/**
 * Find the sheet to parse for a given import type. Accepts the official
 * single-type template (sheet "Data") as well as combined workbooks where
 * each category has its own sheet. Falls back to the first sheet.
 * Exported for testing/reuse.
 */
export function resolveImportSheet(workbook: ImportWorkbook, type: ImportType): unknown {
  const direct = workbook.getWorksheet("Data");
  if (direct) return direct;
  const lowered = new Map(workbook.worksheets.map((ws) => [String(ws.name).toLowerCase().trim(), ws]));
  for (const candidate of IMPORT_SHEET_CANDIDATES[type]) {
    if (candidate === "data") continue;
    const found = lowered.get(candidate);
    if (found) return found;
  }
  return workbook.worksheets[0];
}

// ACES sub-category labels (used by legacy datasets) → FacilityType codes.
const FACILITY_TYPE_LABEL_MAP: Record<string, string> = {
  prayerplaces: "MOSQUE",
  halaldining: "RESTAURANT",
  heritageexperiences: "FAMILY",
  transportinfrastructure: "ACCESSIBILITY",
  sustainability: "CLEANLINESS",
  generalsafety: "ADDITIONAL",
  // Legacy Indonesian values found in older seeds/datasets
  ibadah: "MOSQUE",
  mushola: "MOSQUE",
  musala: "MOSQUE",
  masjid: "MOSQUE",
  kuliner: "RESTAURANT",
  restoran: "RESTAURANT",
  rekreasi: "FAMILY",
  transportasi: "ACCESSIBILITY",
  parkir: "ACCESSIBILITY",
  akses: "ACCESSIBILITY",
  sanitasi: "CLEANLINESS",
  toilet: "CLEANLINESS",
  wudhu: "CLEANLINESS",
  kebersihan: "CLEANLINESS",
  lingkungan: "CLEANLINESS",
  sertifikasi: "ADDITIONAL",
  keamanan: "ADDITIONAL",
  informasi: "ADDITIONAL",
  fasilitas: "ADDITIONAL",
};

/**
 * Normalize a raw facility-type value to a FacilityType code when
 * recognizable; otherwise keep the raw value (backward compatible).
 * Exported for testing/reuse.
 */
export function mapFacilityType(raw: string): string | null {
  if (!raw || !raw.trim()) return null;
  const upper = raw.trim().toUpperCase().replace(/[^A-Z]/g, "");
  const known = ["MOSQUE", "RESTAURANT", "FAMILY", "ACCESSIBILITY", "CLEANLINESS", "ADDITIONAL"];
  if (known.includes(upper)) return upper;
  const normalized = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  return FACILITY_TYPE_LABEL_MAP[normalized] ?? raw.trim();
}

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function toTiptapJson(text: string) {
  return {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text }],
      },
    ],
  };
}

function columnLetter(col: number): string {
  let letter = "";
  let n = col;
  while (n > 0) {
    const mod = (n - 1) % 26;
    letter = String.fromCharCode(65 + mod) + letter;
    n = Math.floor((n - 1) / 26);
  }
  return letter;
}

function getCellValue(cell: unknown): string {
  if (cell === null || cell === undefined) return "";
  const c = cell as { text?: string; richText?: { text: string }[]; value?: unknown };
  if (typeof c === "object" && c !== null) {
    if ("richText" in c && Array.isArray(c.richText)) {
      return c.richText.map((r) => r.text).join("");
    }
    if ("text" in c && typeof c.text === "string") return c.text;
    if ("value" in c) return String(c.value ?? "").trim();
  }
  return String(cell).trim();
}

// ─── Template Generation ─────────────────────────────────────────────────────

export async function generateTemplate(
  type: ImportType,
  categories: { name: string }[],
  coverageAreas: { name: string }[]
): Promise<Buffer> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const ExcelJS = require("exceljs");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Admin HalalTourism";
  workbook.created = new Date();

  const columns =
    type === "destination"
      ? DESTINATION_COLUMNS
      : type === "umkm"
        ? UMKM_COLUMNS
        : type === "facility"
          ? FACILITY_COLUMNS
          : ACCOMMODATION_COLUMNS;

  const dataSheet = workbook.addWorksheet("Data");

  // Header row
  const headerRow = dataSheet.addRow(columns.map((c) => c.label));
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF065F46" },
  };
  headerRow.alignment = { horizontal: "center", vertical: "middle" };
  headerRow.height = 24;

  // Column widths
  columns.forEach((col, i) => {
    dataSheet.getColumn(i + 1).width = Math.max(col.label.length + 4, 22);
  });

  // Freeze header
  dataSheet.views = [{ state: "frozen", ySplit: 1 }];

  // Dropdown validation for category (destination/umkm only)
  const hasCategoryCol = type !== "accommodation" && type !== "facility";

  if (hasCategoryCol && categories.length > 0) {
    const catSheet = workbook.addWorksheet("_Kategori");
    catSheet.state = "hidden";
    categories.forEach((c, i) => {
      catSheet.getCell(`A${i + 1}`).value = c.name;
    });

    const categoryRange = `'_Kategori'!$A$1:$A$${categories.length}`;
    workbook.definedNames.add(categoryRange, "KategoriUMKM");

    const catColIndex = columns.findIndex((c) => c.key === "categoryName") + 1;
    if (catColIndex > 0) {
      const letter = columnLetter(catColIndex);
      for (let row = 2; row <= 1000; row++) {
        dataSheet.getCell(`${letter}${row}`).dataValidation = {
          type: "list",
          allowBlank: true,
          formulae: ["KategoriUMKM"],
          showErrorMessage: true,
          errorTitle: "Kategori tidak valid",
          error: "Pilih kategori dari daftar yang tersedia",
          promptTitle: "Kategori",
          prompt: "Pilih salah satu kategori UMKM yang tersedia.",
          showInputMessage: true,
        };
      }
    }
  }

  if (hasCategoryCol && coverageAreas.length > 0) {
    const areaSheet = workbook.addWorksheet("_Wilayah");
    areaSheet.state = "hidden";
    coverageAreas.forEach((a, i) => {
      areaSheet.getCell(`A${i + 1}`).value = a.name;
    });

    const areaColIndex = columns.findIndex((c) => c.key === "coverageAreaName") + 1;
    if (areaColIndex > 0) {
      const letter = columnLetter(areaColIndex);
      for (let row = 2; row <= 500; row++) {
        dataSheet.getCell(`${letter}${row}`).dataValidation = {
          type: "list",
          allowBlank: true,
          formulae: [`_Wilayah!$A$1:$A$${coverageAreas.length}`],
          showErrorMessage: true,
          errorTitle: "Wilayah tidak valid",
          error: "Pilih wilayah dari daftar yang tersedia",
        };
      }
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

// ─── Import Parsing ───────────────────────────────────────────────────────────

async function extractImportRows(
  buffer: Buffer,
  type: ImportType
): Promise<{ rows: ParsedImportRow[]; sheetError: ImportError | null }> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const ExcelJS = require("exceljs");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const sheet = resolveImportSheet(workbook, type) as {
    getRow(n: number): { getCell(n: number): { value: unknown }; cellCount: number };
    rowCount: number;
  } | undefined;
  if (!sheet) {
    return {
      rows: [],
      sheetError: { row: 0, field: "-", message: "Sheet 'Data' tidak ditemukan dalam file" },
    };
  }

  const columns =
    type === "destination"
      ? DESTINATION_COLUMNS
      : type === "umkm"
        ? UMKM_COLUMNS
        : type === "facility"
          ? FACILITY_COLUMNS
          : ACCOMMODATION_COLUMNS;

  const scanRows: string[][] = [];
  const scanLimit = Math.min(sheet.rowCount, MAX_HEADER_SCAN_ROWS);
  for (let r = 1; r <= scanLimit; r++) {
    const row = sheet.getRow(r);
    const width = Math.max(row.cellCount, columns.length);
    const cells: string[] = [];
    for (let i = 1; i <= width; i++) {
      cells.push(getCellValue(row.getCell(i).value));
    }
    scanRows.push(cells);
  }

  const detected = findImportHeaderRow(scanRows);
  if (!detected) {
    return {
      rows: [],
      sheetError: {
        row: 1,
        field: "Header",
        message:
          "Baris header tidak ditemukan pada 10 baris pertama. Pastikan ada kolom Nama, Nama UMKM, Nama Destinasi, Nama Penginapan, atau Nama Fasilitas.",
      },
    };
  }

  const { headerRow, headerIndex } = detected;
  const parsed: ParsedImportRow[] = [];

  for (let r = headerRow + 1; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const record: Record<string, string> = {};

    for (const col of columns) {
      const idx = headerIndex.get(col.key);
      if (idx === undefined) continue;
      const val = getCellValue(row.getCell(idx + 1).value).trim();
      if (val) record[col.key] = val;
    }

    if (record.name) {
      parsed.push({ rowNum: r, data: record });
    }
  }

  return { rows: parsed, sheetError: null };
}

function prepareImportRows(
  rows: ParsedImportRow[],
  type: ImportType
): Promise<
  ImportPreparation<
    | Prisma.DestinationCreateManyInput
    | Prisma.UmkmCreateManyInput
    | Prisma.AccommodationCreateManyInput
    | Prisma.HalalFacilityCreateManyInput
  >
> {
  if (type === "destination") {
    return prepareDestinations(rows) as Promise<
      ImportPreparation<
        | Prisma.DestinationCreateManyInput
        | Prisma.UmkmCreateManyInput
        | Prisma.AccommodationCreateManyInput
        | Prisma.HalalFacilityCreateManyInput
      >
    >;
  }
  if (type === "umkm") {
    return prepareUmkms(rows) as Promise<
      ImportPreparation<
        | Prisma.DestinationCreateManyInput
        | Prisma.UmkmCreateManyInput
        | Prisma.AccommodationCreateManyInput
        | Prisma.HalalFacilityCreateManyInput
      >
    >;
  }
  if (type === "facility") {
    return prepareFacilities(rows) as Promise<
      ImportPreparation<
        | Prisma.DestinationCreateManyInput
        | Prisma.UmkmCreateManyInput
        | Prisma.AccommodationCreateManyInput
        | Prisma.HalalFacilityCreateManyInput
      >
    >;
  }
  return prepareAccommodations(rows) as Promise<
    ImportPreparation<
      | Prisma.DestinationCreateManyInput
      | Prisma.UmkmCreateManyInput
      | Prisma.AccommodationCreateManyInput
      | Prisma.HalalFacilityCreateManyInput
    >
  >;
}

export async function previewImport(
  buffer: Buffer,
  type: ImportType
): Promise<ImportPreviewResult> {
  const { rows, sheetError } = await extractImportRows(buffer, type);
  const categories = await getPreviewCategories(type);

  if (sheetError) {
    return {
      type,
      total: 0,
      validCount: 0,
      previewLimit: IMPORT_PREVIEW_LIMIT,
      limitExceeded: false,
      rows: [],
      errors: [sheetError],
      categories,
    };
  }

  if (rows.length > IMPORT_PREVIEW_LIMIT) {
    return {
      type,
      total: rows.length,
      validCount: 0,
      previewLimit: IMPORT_PREVIEW_LIMIT,
      limitExceeded: true,
      rows: [],
      errors: [],
      categories,
    };
  }

  const preparation = await prepareImportRows(rows, type);
  const previewRows = rows.map((row) => ({
    ...row,
    errors: preparation.errors.filter((error) => error.row === row.rowNum),
  }));

  return {
    type,
    total: rows.length,
    validCount: previewRows.filter((row) => row.errors.length === 0).length,
    previewLimit: IMPORT_PREVIEW_LIMIT,
    limitExceeded: false,
    rows: previewRows,
    errors: preparation.errors,
    categories,
  };
}

async function getPreviewCategories(type: ImportType): Promise<string[]> {
  if (type === "destination") {
    const categories = await prisma.category.findMany({
      where: { type: "DESTINATION" },
      select: { name: true },
      orderBy: { name: "asc" },
    });
    return categories.map((category) => category.name);
  }
  if (type === "umkm") {
    const categories = await prisma.category.findMany({
      where: { type: "UMKM" },
      select: { name: true },
      orderBy: { name: "asc" },
    });
    return categories.map((category) => category.name);
  }
  return [];
}

export async function commitImportRows(
  type: ImportType,
  rows: ParsedImportRow[]
): Promise<ImportResult> {  const preparation = await prepareImportRows(rows, type);
  if (preparation.errors.length > 0) {
    return { inserted: 0, total: rows.length, errors: preparation.errors };
  }

  let inserted = 0;
  if (type === "destination") {
    const result = await prisma.destination.createMany({
      data: preparation.toInsert as Prisma.DestinationCreateManyInput[],
      skipDuplicates: true,
    });
    inserted = result.count;
  } else if (type === "umkm") {
    const result = await prisma.umkm.createMany({
      data: preparation.toInsert as Prisma.UmkmCreateManyInput[],
      skipDuplicates: true,
    });
    inserted = result.count;
  } else if (type === "facility") {
    const result = await prisma.halalFacility.createMany({
      data: preparation.toInsert as Prisma.HalalFacilityCreateManyInput[],
    });
    inserted = result.count;
  } else {
    const result = await prisma.accommodation.createMany({
      data: preparation.toInsert as Prisma.AccommodationCreateManyInput[],
      skipDuplicates: true,
    });
    inserted = result.count;
  }

  return { inserted, total: rows.length, errors: [] };
}

export async function parseAndImport(
  buffer: Buffer,
  type: ImportType
): Promise<ImportResult> {
  const { rows, sheetError } = await extractImportRows(buffer, type);
  if (sheetError) {
    return { inserted: 0, total: 0, errors: [sheetError] };
  }

  const preparation = await prepareImportRows(rows, type);
  let inserted = 0;
  if (type === "destination") {
    const result = await prisma.destination.createMany({
      data: preparation.toInsert as Prisma.DestinationCreateManyInput[],
      skipDuplicates: true,
    });
    inserted = result.count;
  } else if (type === "umkm") {
    const result = await prisma.umkm.createMany({
      data: preparation.toInsert as Prisma.UmkmCreateManyInput[],
      skipDuplicates: true,
    });
    inserted = result.count;
  } else if (type === "facility") {
    const result = await prisma.halalFacility.createMany({
      data: preparation.toInsert as Prisma.HalalFacilityCreateManyInput[],
    });
    inserted = result.count;
  } else {
    const result = await prisma.accommodation.createMany({
      data: preparation.toInsert as Prisma.AccommodationCreateManyInput[],
      skipDuplicates: true,
    });
    inserted = result.count;
  }

  return { inserted, total: rows.length, errors: preparation.errors };
}

// ─── Per-entity import ────────────────────────────────────────────────────────

async function makeUniqueSlug(base: string, taken: Set<string>): Promise<string> {
  const slug = toSlug(base) || "item";
  if (!taken.has(slug)) {
    taken.add(slug);
    return slug;
  }
  let n = 2;
  while (taken.has(`${slug}-${n}`)) n++;
  const final = `${slug}-${n}`;
  taken.add(final);
  return final;
}

async function prepareDestinations(
  rows: { rowNum: number; data: Record<string, string> }[]
): Promise<ImportPreparation<Prisma.DestinationCreateManyInput>> {
  const errors: ImportError[] = [];

  const [categories, coverageAreas, existing] = await Promise.all([
    prisma.category.findMany({ where: { type: "DESTINATION" }, select: { id: true, name: true } }),
    prisma.coverageArea.findMany({ select: { id: true, name: true } }),
    prisma.destination.findMany({ select: { slug: true } }),
  ]);

  const catMap = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]));
  const areaMap = new Map(coverageAreas.map((a) => [a.name.toLowerCase(), a.id]));
  const slugs = new Set(existing.map((d) => d.slug));

  const toInsert: Prisma.DestinationCreateManyInput[] = [];

  for (const { rowNum, data } of rows) {
    if (!data.name) {
      errors.push({ row: rowNum, field: "Nama Destinasi", message: "Wajib diisi" });
      continue;
    }
    if (isRowNumberName(data.name)) {
      errors.push({ row: rowNum, field: "Nama Destinasi", message: "Tidak boleh berisi nomor baris Excel" });
      continue;
    }
    if (!data.categoryName) {
      errors.push({ row: rowNum, field: "Kategori", message: "Wajib diisi" });
      continue;
    }

    const categoryId = catMap.get(data.categoryName.toLowerCase());
    if (!categoryId) {
      errors.push({ row: rowNum, field: "Kategori", message: `"${data.categoryName}" tidak ditemukan` });
      continue;
    }

    let coverageAreaId: string | null = null;
    if (data.coverageAreaName) {
      const found = areaMap.get(data.coverageAreaName.toLowerCase());
      if (!found) {
        errors.push({ row: rowNum, field: "Wilayah Cakupan", message: `"${data.coverageAreaName}" tidak ditemukan` });
        continue;
      }
      coverageAreaId = found;
    }

    const latitude = parseCoordinate(data.latitude);
    const longitude = parseCoordinate(data.longitude);

    if (data.latitude && (latitude == null || latitude < -90 || latitude > 90)) {
      errors.push({ row: rowNum, field: "Latitude", message: `Nilai tidak valid: "${data.latitude}" (contoh: -8.650979 atau -8,650979)` });
      continue;
    }
    if (data.longitude && (longitude == null || longitude < -180 || longitude > 180)) {
      errors.push({ row: rowNum, field: "Longitude", message: `Nilai tidak valid: "${data.longitude}" (contoh: 116.324134 atau 116,324134)` });
      continue;
    }

    const slug = await makeUniqueSlug(data.name, slugs);

    toInsert.push({
      name: data.name,
      slug,
      categoryId,
      coverageAreaId,
      address: data.address ?? null,
      city: data.city ?? null,
      province: data.province ?? null,
      latitude: latitude,
      longitude: longitude,
      description: data.description ? toTiptapJson(data.description) : undefined,
    });
  }

  return { toInsert, errors };
}

async function prepareUmkms(
  rows: { rowNum: number; data: Record<string, string> }[]
): Promise<ImportPreparation<Prisma.UmkmCreateManyInput>> {
  const errors: ImportError[] = [];

  const [categories, coverageAreas, destinations, existing] = await Promise.all([
    prisma.category.findMany({ where: { type: "UMKM" }, select: { id: true, name: true } }),
    prisma.coverageArea.findMany({ select: { id: true, name: true } }),
    prisma.destination.findMany({ select: { id: true, name: true } }),
    prisma.umkm.findMany({ select: { slug: true } }),
  ]);

  const catMap = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]));
  const areaMap = new Map(coverageAreas.map((a) => [a.name.toLowerCase(), a.id]));
  const destMap = new Map(destinations.map((d) => [d.name.toLowerCase(), d.id]));
  const slugs = new Set(existing.map((u) => u.slug));

  const toInsert: Prisma.UmkmCreateManyInput[] = [];

  for (const { rowNum, data } of rows) {
    if (!data.name) {
      errors.push({ row: rowNum, field: "Nama UMKM", message: "Wajib diisi" });
      continue;
    }
    if (isRowNumberName(data.name)) {
      errors.push({ row: rowNum, field: "Nama UMKM", message: "Tidak boleh berisi nomor baris Excel" });
      continue;
    }
    // Owner is optional: empty values are stored as NULL (no placeholder).
    const owner = data.owner?.trim() ? data.owner : null;

    if (!data.categoryName) {
      errors.push({ row: rowNum, field: "Kategori", message: "Wajib dipilih" });
      continue;
    }
    const categoryId = catMap.get(data.categoryName.toLowerCase());
    if (!categoryId) {
      errors.push({ row: rowNum, field: "Kategori", message: `"${data.categoryName}" tidak ditemukan` });
      continue;
    }

    let coverageAreaId: string | null = null;
    if (data.coverageAreaName) {
      const found = areaMap.get(data.coverageAreaName.toLowerCase());
      if (!found) {
        errors.push({ row: rowNum, field: "Wilayah Cakupan", message: `"${data.coverageAreaName}" tidak ditemukan` });
        continue;
      }
      coverageAreaId = found;
    }

    const destinationId = data.destinationName
      ? (destMap.get(data.destinationName.toLowerCase()) ?? null)
      : null;

    const latitude = parseCoordinate(data.latitude);
    const longitude = parseCoordinate(data.longitude);
    const estimatedCost = data.estimatedCost ? parseFloat(data.estimatedCost) : null;

    if (data.latitude && (latitude == null || latitude < -90 || latitude > 90)) {
      errors.push({ row: rowNum, field: "Latitude", message: `Nilai tidak valid: "${data.latitude}" (contoh: -8.650979 atau -8,650979)` });
      continue;
    }
    if (data.longitude && (longitude == null || longitude < -180 || longitude > 180)) {
      errors.push({ row: rowNum, field: "Longitude", message: `Nilai tidak valid: "${data.longitude}" (contoh: 116.324134 atau 116,324134)` });
      continue;
    }

    const slug = await makeUniqueSlug(data.name, slugs);

    toInsert.push({
      name: data.name,
      slug,
      owner,
      categoryId,
      coverageAreaId,
      destinationId,
      address: data.address ?? null,
      phone: data.phone ?? null,
      estimatedCost: estimatedCost,
      latitude: latitude,
      longitude: longitude,
      description: data.description ?? null,
    });
  }

  return { toInsert, errors };
}

async function prepareAccommodations(
  rows: { rowNum: number; data: Record<string, string> }[]
): Promise<ImportPreparation<Prisma.AccommodationCreateManyInput>> {
  const errors: ImportError[] = [];

  const existing = await prisma.accommodation.findMany({ select: { slug: true } });
  const slugs = new Set(existing.map((a) => a.slug));

  const toInsert: Prisma.AccommodationCreateManyInput[] = [];

  for (const { rowNum, data } of rows) {
    if (!data.name) {
      errors.push({ row: rowNum, field: "Nama Penginapan", message: "Wajib diisi" });
      continue;
    }
    if (isRowNumberName(data.name)) {
      errors.push({ row: rowNum, field: "Nama Penginapan", message: "Tidak boleh berisi nomor baris Excel" });
      continue;
    }

    const latitude = parseCoordinate(data.latitude);
    const longitude = parseCoordinate(data.longitude);
    const estimatedCost = data.estimatedCost ? parseFloat(data.estimatedCost) : null;

    if (data.latitude && (latitude == null || latitude < -90 || latitude > 90)) {
      errors.push({ row: rowNum, field: "Latitude", message: `Nilai tidak valid: "${data.latitude}" (contoh: -8.650979 atau -8,650979)` });
      continue;
    }
    if (data.longitude && (longitude == null || longitude < -180 || longitude > 180)) {
      errors.push({ row: rowNum, field: "Longitude", message: `Nilai tidak valid: "${data.longitude}" (contoh: 116.324134 atau 116,324134)` });
      continue;
    }

    const slug = await makeUniqueSlug(data.name, slugs);

    toInsert.push({
      name: data.name,
      slug,
      address: data.address ?? null,
      city: data.city ?? null,
      province: data.province ?? null,
      phone: data.phone ?? null,
      website: data.website ?? null,
      estimatedCost: estimatedCost,
      latitude: latitude,
      longitude: longitude,
      description: data.description ? toTiptapJson(data.description) : undefined,
    });
  }

  return { toInsert, errors };
}

async function prepareFacilities(
  rows: { rowNum: number; data: Record<string, string> }[]
): Promise<ImportPreparation<Prisma.HalalFacilityCreateManyInput>> {
  const errors: ImportError[] = [];
  const toInsert: Prisma.HalalFacilityCreateManyInput[] = [];

  for (const { rowNum, data } of rows) {
    if (!data.name) {
      errors.push({ row: rowNum, field: "Nama Fasilitas", message: "Wajib diisi" });
      continue;
    }
    if (isRowNumberName(data.name)) {
      errors.push({ row: rowNum, field: "Nama Fasilitas", message: "Tidak boleh berisi nomor baris Excel" });
      continue;
    }

    const weight = data.weight ? parseInt(data.weight, 10) : 0;
    const maxDistance = data.maxDistance ? parseFloat(data.maxDistance) : 5.0;

    if (data.weight && isNaN(weight)) {
      errors.push({ row: rowNum, field: "Bobot", message: "Harus berupa angka bulat" });
      continue;
    }
    if (data.maxDistance && isNaN(maxDistance)) {
      errors.push({ row: rowNum, field: "Jarak Maksimal", message: "Harus berupa angka desimal (contoh: 5.0)" });
      continue;
    }

    const latitude = parseCoordinate(data.latitude);
    const longitude = parseCoordinate(data.longitude);

    if (data.latitude && (latitude == null || latitude < -90 || latitude > 90)) {
      errors.push({ row: rowNum, field: "Latitude", message: `Nilai tidak valid: "${data.latitude}" (contoh: -7.326689 atau -7,326689)` });
      continue;
    }
    if (data.longitude && (longitude == null || longitude < -180 || longitude > 180)) {
      errors.push({ row: rowNum, field: "Longitude", message: `Nilai tidak valid: "${data.longitude}" (contoh: 108.224194 atau 108,224194)` });
      continue;
    }

    toInsert.push({
      name: data.name,
      description: data.description ?? null,
      facilityType: mapFacilityType(data.facilityType ?? "") ?? null,
      latitude,
      longitude,
      weight,
      maxDistance,
    });
  }

  return { toInsert, errors };
}
