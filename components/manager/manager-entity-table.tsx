"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { BulkDeleteBar } from "@/components/admin/bulk/bulk-delete-bar";
import { StarRatingDisplay } from "@/components/ui/star-rating";
import { useBulkSelection } from "@/hooks/use-bulk-selection";
import {
    ManagerFeedbackDialog,
    type FeedbackEntityType,
} from "@/components/manager/feedback-dialog";

export interface ManagerEntityRow {
    id: string;
    name: string;
    subtitle: string | null;
    status: string;
    createdAt: string;
    rating: number | null;
    reviewCount: number | null;
    reportCount: number;
    validationHref: string;
}

export function ManagerEntityTable({
    entity,
    entityLabel,
    subtitleLabel,
    rows,
    emptyMessage,
}: {
    entity: FeedbackEntityType;
    entityLabel: string;
    subtitleLabel: string;
    rows: ManagerEntityRow[];
    emptyMessage: string;
}) {
    const router = useRouter();
    const bulk = useBulkSelection(rows);

    return (
        <div>
            <BulkDeleteBar
                entity={entity}
                entityLabel={entityLabel}
                selectedIds={bulk.selectedIds}
                onClear={bulk.clear}
                onDeleted={() => router.refresh()}
                endpoint="/api/manager/bulk-delete"
            />

            <div className="overflow-x-auto rounded-lg border bg-card">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead className="w-10">
                                <Checkbox
                                    checked={
                                        bulk.allSelected
                                            ? true
                                            : bulk.isIndeterminate
                                              ? "indeterminate"
                                              : false
                                    }
                                    onCheckedChange={bulk.toggleAll}
                                    aria-label={`Pilih semua ${entityLabel}`}
                                />
                            </TableHead>
                            <TableHead>Nama</TableHead>
                            <TableHead>{subtitleLabel}</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Rating</TableHead>
                            <TableHead>Ulasan</TableHead>
                            <TableHead>Laporan</TableHead>
                            <TableHead>Didaftarkan</TableHead>
                            <TableHead className="text-right">Aksi</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.length === 0 ? (
                            <TableRow>
                                <TableCell
                                    colSpan={9}
                                    className="py-10 text-center text-sm text-muted-foreground"
                                >
                                    {emptyMessage}
                                </TableCell>
                            </TableRow>
                        ) : (
                            rows.map((row) => (
                                <TableRow key={row.id}>
                                    <TableCell>
                                        <Checkbox
                                            checked={bulk.isSelected(row.id)}
                                            onCheckedChange={() =>
                                                bulk.toggle(row.id)
                                            }
                                            aria-label={`Pilih ${row.name}`}
                                        />
                                    </TableCell>
                                    <TableCell className="font-medium">
                                        {row.name}
                                    </TableCell>
                                    <TableCell>{row.subtitle || "-"}</TableCell>
                                    <TableCell>
                                        <Badge variant="outline">
                                            {row.status}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                                            <StarRatingDisplay
                                                value={row.rating}
                                                size="sm"
                                            />
                                            <span className="text-xs text-muted-foreground">
                                                {(row.rating ?? 0).toFixed(1)}
                                            </span>
                                        </div>
                                    </TableCell>
                                    <TableCell>{row.reviewCount ?? 0}</TableCell>
                                    <TableCell>
                                        <Badge
                                            variant="outline"
                                            className={
                                                row.reportCount > 0
                                                    ? "border-amber-200 bg-amber-50 text-amber-800"
                                                    : ""
                                            }
                                        >
                                            {row.reportCount}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-xs text-muted-foreground">
                                        {new Date(
                                            row.createdAt,
                                        ).toLocaleDateString("id-ID")}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex justify-end gap-2">
                                            <ManagerFeedbackDialog
                                                entityType={entity}
                                                entityId={row.id}
                                                entityName={row.name}
                                            />
                                            <Button
                                                asChild
                                                size="sm"
                                                variant="outline"
                                            >
                                                <Link href={row.validationHref}>
                                                    Validasi
                                                </Link>
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}
