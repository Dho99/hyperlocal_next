export type BulkDeleteEntity =
    | "destination"
    | "accommodation"
    | "umkm"
    | "category"
    | "facility"
    | "coverageArea"
    | "user"
    | "report"
    | "survey"
    | "validation"
    | "certification";

export interface BulkDeleteResult {
    deleted: number;
    failed: Array<{ id: string; reason: string }>;
}

export async function bulkDelete(
    entity: BulkDeleteEntity,
    ids: string[],
): Promise<BulkDeleteResult> {
    const response = await fetch("/api/admin/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity, ids }),
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.error ?? "Gagal menghapus data");
    }
    return data as BulkDeleteResult;
}