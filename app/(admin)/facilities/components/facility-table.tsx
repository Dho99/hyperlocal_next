"use client";

import { useState, useMemo, useEffect } from "react";
import { deleteFacility } from "@/lib/api/facility";
import { getApiErrorMessage } from "@/lib/api-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCursorPagination } from "@/hooks/use-cursor-pagination";
import { InfiniteScroll } from "@/components/ui/infinite-scroll";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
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
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Edit, Trash2, Plus, Loader2, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import { BulkDeleteBar } from "@/components/admin/bulk/bulk-delete-bar";
import { useBulkSelection } from "@/hooks/use-bulk-selection";
import { toast } from "sonner";
import { FacilityDialog } from "./facility-dialog";
import type { Facility } from "@/types/fasilitas";
import { FACILITY_LABELS } from "@/lib/config/halal-readiness";
import {
    FACILITY_SCOPES,
    FACILITY_SCOPE_LABELS,
    type FacilityScope,
} from "@/lib/config/facility-scopes";

export function FacilitiesTable() {
    const [scope, setScope] = useState<FacilityScope>("DESTINATION");
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [selectedFacility, setSelectedFacility] = useState<Facility | null>(
        null,
    );
    const [deleteTarget, setDeleteTarget] = useState<Facility | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [search, setSearch] = useState("");
    const [facilityType, setFacilityType] = useState("");
    const [facilityTypes, setFacilityTypes] = useState<string[]>([]);

    useEffect(() => {
        let cancelled = false;
        fetch(`/api/facilities?scope=${scope}`)
            .then((response) => (response.ok ? response.json() : null))
            .then((json) => {
                if (cancelled || !json?.data) return;
                const types = Array.from(
                    new Set(
                        (json.data as Array<{ facilityType: string | null }>)
                            .map((item) => item.facilityType)
                            .filter((value): value is string => Boolean(value)),
                    ),
                ).sort();
                setFacilityTypes(types);
            })
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, [scope]);

    const params = useMemo(
        () => ({
            scope,
            search: search || undefined,
            facilityType: facilityType || undefined,
        }),
        [scope, search, facilityType],
    );

    const {
        data: facilities,
        isLoading,
        hasMore,
        loadMore,
        refresh,
    } = useCursorPagination<Facility>({
        url: "/api/facilities",
        params,
    });
    const bulk = useBulkSelection(facilities);
    const typeOptions = useMemo(
        () => [
            { value: "", label: "Semua Kategori" },
            ...facilityTypes.map((type) => ({ value: type, label: type })),
        ],
        [facilityTypes],
    );

    function handleAdd() {
        setSelectedFacility(null);
        setIsFormOpen(true);
    }

    function handleEdit(facility: Facility) {
        setSelectedFacility(facility);
        setIsFormOpen(true);
    }

    function handleFormOpenChange(open: boolean) {
        setIsFormOpen(open);
        if (!open) {
            setSelectedFacility(null);
        }
    }

    async function handleDelete() {
        if (!deleteTarget) return;
        setIsDeleting(true);
        try {
            await deleteFacility(deleteTarget.id);
            toast.success("Fasilitas berhasil dihapus");
            setDeleteTarget(null);
            refresh();
        } catch (err: unknown) {
            toast.error(getApiErrorMessage(err));
        } finally {
            setIsDeleting(false);
        }
    }

    function getTypeLabel(type: string | null): string {
        if (!type) return "-";
        return FACILITY_LABELS[type as keyof typeof FACILITY_LABELS] || type;
    }

    return (
        <>
            <Card className="border-none shadow-sm ring-1 ring-border/50">
                <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="font-heading">
                        Fasilitas {FACILITY_SCOPE_LABELS[scope]}
                    </CardTitle>
                    <Button onClick={handleAdd} className="gap-2" size="sm">
                        <Plus className="h-4 w-4" />
                        Tambah Fasilitas
                    </Button>
                </CardHeader>
                <CardContent>
                    <div className="mb-4 flex flex-wrap gap-2 border-b pb-3">
                        {FACILITY_SCOPES.map((item) => (
                            <Button
                                key={item}
                                type="button"
                                size="sm"
                                variant={scope === item ? "default" : "ghost"}
                                onClick={() => {
                                    setScope(item);
                                    setFacilityType("");
                                    setSearch("");
                                }}
                            >
                                {FACILITY_SCOPE_LABELS[item]}
                            </Button>
                        ))}
                    </div>
                    <div className="mb-4 flex flex-wrap items-center gap-2">
                        <div className="relative max-w-sm flex-1">
                            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Cari fasilitas..."
                                className="pl-9"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                        <Combobox
                            value={facilityType}
                            onValueChange={setFacilityType}
                            options={typeOptions}
                            placeholder="Semua Kategori"
                            searchPlaceholder="Cari kategori..."
                            ariaLabel="Filter kategori fasilitas"
                            className="h-10 sm:w-[220px]"
                        />
                    </div>
                    <BulkDeleteBar
                        entity="facility"
                        entityLabel="fasilitas"
                        selectedIds={bulk.selectedIds}
                        onClear={bulk.clear}
                        onDeleted={refresh}
                    />
                    {facilities.length === 0 && !isLoading ? (
                        <div className="flex h-[200px] items-center justify-center rounded-lg border border-dashed">
                            <p className="text-sm text-muted-foreground">
                                {search
                                    ? "Tidak ada fasilitas yang sesuai."
                                    : "Belum ada data fasilitas."}
                            </p>
                        </div>
                    ) : (
                        <div className="rounded-md border">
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
                                                aria-label="Pilih semua fasilitas"
                                            />
                                        </TableHead>
                                        <TableHead>Nama Fasilitas</TableHead>
                                        <TableHead>Tipe</TableHead>
                                        <TableHead className="hidden md:table-cell">
                                            Deskripsi
                                        </TableHead>
                                        <TableHead className="hidden md:table-cell w-[80px] text-center">
                                            Bobot
                                        </TableHead>
                                        <TableHead className="w-[80px] text-right">
                                            Aksi
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {facilities.map((facility) => (
                                        <TableRow key={facility.id}>
                                            <TableCell>
                                                <Checkbox
                                                    checked={bulk.isSelected(
                                                        facility.id,
                                                    )}
                                                    onCheckedChange={() =>
                                                        bulk.toggle(facility.id)
                                                    }
                                                    aria-label={`Pilih ${facility.name}`}
                                                />
                                            </TableCell>
                                            <TableCell className="font-medium max-w-[180px] truncate">
                                                {facility.name}
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant="secondary"
                                                    className="text-[10px]"
                                                >
                                                    {getTypeLabel(
                                                        facility.facilityType,
                                                    )}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="hidden md:table-cell max-w-[200px] truncate text-muted-foreground text-xs">
                                                {facility.description || "-"}
                                            </TableCell>
                                            <TableCell className="hidden md:table-cell text-center text-sm">
                                                {facility.weight ?? "-"}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex justify-end gap-1">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8"
                                                        onClick={() =>
                                                            handleEdit(facility)
                                                        }
                                                    >
                                                        <Edit className="h-4 w-4" />
                                                        <span className="sr-only">
                                                            Edit
                                                        </span>
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-destructive"
                                                        onClick={() =>
                                                            setDeleteTarget(
                                                                facility,
                                                            )
                                                        }
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                        <span className="sr-only">
                                                            Hapus
                                                        </span>
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                            <InfiniteScroll
                                hasMore={hasMore}
                                isLoading={isLoading}
                                next={loadMore}
                            />
                        </div>
                    )}
                </CardContent>
            </Card>

            <FacilityDialog
                open={isFormOpen}
                onOpenChange={handleFormOpenChange}
                facility={selectedFacility}
                scope={scope}
                onSaved={refresh}
            />

            <AlertDialog
                open={Boolean(deleteTarget)}
                onOpenChange={(open) => {
                    if (!open && !isDeleting) {
                        setDeleteTarget(null);
                    }
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="font-heading">
                            Hapus Fasilitas
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Apakah Anda yakin ingin menghapus fasilitas{" "}
                            <span className="font-medium text-foreground">
                                {deleteTarget?.name || "ini"}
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
        </>
    );
}
