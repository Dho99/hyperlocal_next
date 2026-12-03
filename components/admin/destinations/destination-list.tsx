"use client";

import { useState, useMemo, useEffect } from "react";
import { deleteDestination } from "@/lib/api/destination";
import { getApiErrorMessage } from "@/lib/api-error";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import {
    Edit,
    Trash2,
    MoreHorizontal,
    Search,
    Eye,
    Loader2,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import { EntityImage } from "@/components/ui/entity-image";
import { BulkDeleteBar } from "@/components/admin/bulk/bulk-delete-bar";
import { useBulkSelection } from "@/hooks/use-bulk-selection";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import type { Destination, Category } from "@/types/destination";
import { cn } from "@/lib/utils";
import { useCursorPagination } from "@/hooks/use-cursor-pagination";
import { InfiniteScroll } from "@/components/ui/infinite-scroll";

interface DestinationListProps {
    categories: Category[];
    initialDestinations?: Destination[];
}

const STATUS_FILTER_OPTIONS = [
    { value: "all", label: "Semua Status" },
    { value: "DRAFT", label: "Draft" },
    { value: "APPROVED", label: "Terverifikasi" },
    { value: "PENDING", label: "Pending" },
    { value: "REJECTED", label: "Ditolak" },
];

export function DestinationList({
    categories,
    initialDestinations,
}: DestinationListProps) {
    const [search, setSearch] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");
    const [selectedDestination, setSelectedDestination] =
        useState<Destination | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const router = useRouter();

    const params = useMemo(
        () => ({
            scope: "admin",
            search: search || undefined,
            categoryId: categoryFilter === "all" ? undefined : categoryFilter,
            validationStatus: statusFilter === "all" ? undefined : statusFilter,
        }),
        [search, categoryFilter, statusFilter],
    );

    const {
        data: destinations,
        isLoading,
        hasMore,
        loadMore,
        refresh,
    } = useCursorPagination<Destination>({
        url: "/api/destinations",
        params,
    });
    const bulk = useBulkSelection(destinations);
    const categoryOptions = useMemo(
        () => [
            { value: "all", label: "Semua Kategori" },
            ...categories.map((category) => ({
                value: category.id,
                label: category.name,
            })),
        ],
        [categories],
    );

    async function handleDelete() {
        if (!selectedDestination) return;

        setIsDeleting(true);
        try {
            await deleteDestination(selectedDestination.id);
            toast.success(
                `Destinasi ${selectedDestination.name} berhasil dihapus`,
            );
            setSelectedDestination(null);
            refresh();
        } catch (err: unknown) {
            toast.error(getApiErrorMessage(err));
        } finally {
            setIsDeleting(false);
        }
    }

    return (
        <div className="space-y-4">
            <Card className="border-none shadow-sm ring-1 ring-border/50">
                <CardContent className="p-4">
                    <div className="grid gap-4 md:grid-cols-4">
                        <div className="md:col-span-2 relative">
                            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Cari nama destinasi..."
                                className="pl-9"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                        <Combobox
                            value={categoryFilter}
                            onValueChange={setCategoryFilter}
                            options={categoryOptions}
                            placeholder="Semua Kategori"
                            searchPlaceholder="Cari kategori..."
                            ariaLabel="Filter kategori destinasi"
                            className="h-9"
                        />
                        <Combobox
                            value={statusFilter}
                            onValueChange={setStatusFilter}
                            options={STATUS_FILTER_OPTIONS}
                            placeholder="Semua Status"
                            searchPlaceholder="Cari status..."
                            ariaLabel="Filter status destinasi"
                            className="h-9"
                        />
                    </div>
                </CardContent>
            </Card>

            <BulkDeleteBar
                entity="destination"
                entityLabel="destinasi"
                selectedIds={bulk.selectedIds}
                onClear={bulk.clear}
                onDeleted={refresh}
            />

            <div className="rounded-md border bg-card overflow-hidden">
                <Table>
                    <TableHeader className="bg-muted/50">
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
                                    aria-label="Pilih semua destinasi"
                                />
                            </TableHead>
                            <TableHead className="w-[300px]">
                                DESTINASI
                            </TableHead>
                            <TableHead>KATEGORI</TableHead>
                            <TableHead>LOKASI</TableHead>
                            <TableHead>HALAL SCORE</TableHead>
                            <TableHead>ACES-H</TableHead>
                            <TableHead>STATUS</TableHead>
                            <TableHead className="w-[100px] text-center">
                                AKSI
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {destinations.length === 0 && !isLoading ? (
                            <TableRow>
                                <TableCell
                                    colSpan={8}
                                    className="h-32 text-center text-muted-foreground"
                                >
                                    Tidak ada destinasi ditemukan.
                                </TableCell>
                            </TableRow>
                        ) : (
                            destinations.map((destination) => (
                                <TableRow
                                    key={destination.id}
                                    className="group hover:bg-muted/50 transition-colors"
                                >
                                    <TableCell>
                                        <Checkbox
                                            checked={bulk.isSelected(destination.id)}
                                            onCheckedChange={() =>
                                                bulk.toggle(destination.id)
                                            }
                                            aria-label={`Pilih ${destination.name}`}
                                        />
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-3">
                                            <div className="h-10 w-10 rounded bg-muted flex items-center justify-center overflow-hidden shrink-0 border relative">
                                                <EntityImage
                                                    src={destination.images?.[0]?.imageUrl}
                                                    type="destination"
                                                    categoryName={destination.category?.name}
                                                    alt={destination.name}
                                                    fill
                                                    sizes="40px"
                                                    className="object-cover"
                                                />
                                            </div>
                                            <div className="flex flex-col min-w-0">
                                                <span className="font-bold text-sm leading-tight truncate max-w-[180px]">
                                                    {destination.name}
                                                </span>
                                                <span className="text-[10px] text-muted-foreground">
                                                    Update:{" "}
                                                    {destination.updatedAt
                                                        ? new Date(
                                                              destination.updatedAt,
                                                          ).toLocaleDateString()
                                                        : "-"}
                                                </span>
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <Badge
                                            variant="secondary"
                                            className="bg-primary/10 text-primary border-none text-[10px]"
                                        >
                                            {destination.category?.name}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-sm max-w-[130px] truncate">
                                        {destination.city},{" "}
                                        {destination.province}
                                    </TableCell>
                                    <TableCell>
                                        <ScoreCell halalScore={destination.halalScore} validatedScore={destination.validatedScore} />
                                    </TableCell>
                                    <TableCell>
                                        <AceshScoreCell destinationId={destination.id} />
                                    </TableCell>
                                    <TableCell>
                                        {destination.status === "DRAFT" && (
                                            <Badge
                                                variant="outline"
                                                className="text-[10px] font-bold"
                                            >
                                                Draft
                                            </Badge>
                                        )}
                                        {destination.status === "APPROVED" && (
                                            <Badge
                                                variant="success"
                                                className="text-[10px] font-bold"
                                            >
                                                Terverifikasi
                                            </Badge>
                                        )}
                                        {destination.status === "PENDING" && (
                                            <Badge
                                                variant="secondary"
                                                className="text-[10px] font-bold"
                                            >
                                                Pending
                                            </Badge>
                                        )}
                                        {destination.status === "REJECTED" && (
                                            <Badge
                                                variant="destructive"
                                                className="text-[10px] font-bold"
                                            >
                                                Ditolak
                                            </Badge>
                                        )}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        {/* <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity"> */}
                                        <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            onClick={() => {
                                                router.push(
                                                    `/destinations/${destination.id}`,
                                                );
                                            }}
                                        >
                                            <Eye className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            onClick={() => {
                                                router.push(
                                                    `/destinations/${destination.id}/edit`,
                                                );
                                            }}
                                        >
                                            <Edit className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                            onClick={() =>
                                                setSelectedDestination(
                                                    destination,
                                                )
                                            }
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                        {/* </div> */}
                                        {/* <div className="group-hover:hidden">
                                            <MoreHorizontal className="h-4 w-4 text-muted-foreground ml-auto" />
                                        </div> */}
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
                <InfiniteScroll
                    hasMore={hasMore}
                    isLoading={isLoading}
                    next={loadMore}
                />
            </div>
            <div className="flex items-center justify-between px-2 text-xs text-muted-foreground">
                <p>Menampilkan {destinations.length} entri</p>
                <div className="flex gap-2">
                    {/* Pagination control could go here if using page numbers, but with cursor we use InfiniteScroll or Load More */}
                </div>
            </div>

            <AlertDialog
                open={Boolean(selectedDestination)}
                onOpenChange={(open) => {
                    if (!open && !isDeleting) {
                        setSelectedDestination(null);
                    }
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="font-heading">
                            Hapus Destinasi
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Apakah Anda yakin ingin menghapus destinasi{" "}
                            <span className="font-medium text-foreground">
                                {selectedDestination?.name || "ini"}
                            </span>
                            ? Tindakan ini tidak dapat dibatalkan.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isDeleting}>
                            Batal
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={(event) => {
                                event.preventDefault();
                                void handleDelete();
                            }}
                            disabled={isDeleting}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                            {isDeleting && (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            )}
                            Hapus
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

function AceshScoreCell({ destinationId }: { destinationId: string }) {
    const [datum, setDatum] = useState<{ baseScore: number | null; verifiedScore: number | null; classification: string | null; verificationStatus: string | null } | null>(null);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await fetch(`/api/destinations/${destinationId}/acesh`);
                if (!res.ok) { if (!cancelled) setDatum(null); return; }
                const json = await res.json();
                if (!cancelled) setDatum(json.data);
            } catch { if (!cancelled) setDatum(null); } finally { if (!cancelled) setLoading(false); }
        })();
        return () => { cancelled = true; };
    }, [destinationId]);
    if (loading) return <span className="text-[11px] text-muted-foreground">...</span>;
    if (!datum || datum.baseScore == null) return <span className="text-[11px] text-muted-foreground">— Belum dinilai</span>;
    const score = datum.verificationStatus === "VERIFIED" && datum.verifiedScore != null ? datum.verifiedScore : datum.baseScore;
    const isVerified = datum.verificationStatus === "VERIFIED";
    return (
        <div className="flex flex-col">
            <span className={cn("text-xs font-bold", isVerified ? "text-emerald-700" : "text-amber-700")}>{score.toFixed(1)}</span>
            <span className="text-[10px] leading-tight text-muted-foreground">{datum.classification?.replace(/_/g," ") ?? "—"} {isVerified ? "✓" : "• PENDING"}</span>
        </div>
    );
}

function ScoreCell({ halalScore, validatedScore }: { halalScore?: number | null; validatedScore?: number | null }) {
    const score = validatedScore ?? halalScore ?? 0;
    const isValidated = validatedScore != null;

    const getColor = (s: number) => {
        if (s >= 70) return "bg-green-500";
        if (s >= 40) return "bg-yellow-500";
        return "bg-red-500";
    };

    const getTextColor = (s: number) => {
        if (s >= 70) return "text-green-600";
        if (s >= 40) return "text-yellow-600";
        return "text-red-600";
    };

    return (
        <div className="flex items-center gap-2">
            <div className="h-2 w-16 bg-muted rounded-full overflow-hidden">
                <div
                    className={cn("h-full transition-all", getColor(score))}
                    style={{ width: `${Math.min(score, 100)}%` }}
                />
            </div>
            <div className="flex flex-col items-start">
                <span className={cn("text-xs font-bold", getTextColor(score))}>
                    {score}
                </span>
                <span className="text-[9px] text-muted-foreground leading-tight">
                    {isValidated ? "Tervalidasi" : "Otomatis"}
                </span>
            </div>
        </div>
    );
}
