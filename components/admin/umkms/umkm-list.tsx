"use client";

import { useState, useMemo } from "react";
import { deleteUmkm } from "@/lib/api/umkm";
import { useCursorPagination } from "@/hooks/use-cursor-pagination";
import { InfiniteScroll } from "@/components/ui/infinite-scroll";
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
    Search,
    Eye,
    Store,
    Loader2,
    CheckCircle2,
    Clock,
    XCircle,
    MapPin,
    FileText,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { BulkDeleteBar } from "@/components/admin/bulk/bulk-delete-bar";
import { useBulkSelection } from "@/hooks/use-bulk-selection";
import Image from "next/image";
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
import type { Umkm } from "@/types/umkm";
import type { Category } from "@/types/category";

interface UmkmListProps {
    categories: Category[];
}

export function UmkmList({ categories }: UmkmListProps) {
    const [search, setSearch] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("all");
    const [halalFilter, setHalalFilter] = useState("all");
    const [selectedUmkm, setSelectedUmkm] = useState<Umkm | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const router = useRouter();

    const params = useMemo(
        () => ({
            scope: "admin",
            search: search || undefined,
            categoryId: categoryFilter === "all" ? undefined : categoryFilter,
            halalGrade: halalFilter === "all" ? undefined : halalFilter,
        }),
        [search, categoryFilter, halalFilter],
    );

    const {
        data: filteredUmkms,
        isLoading,
        hasMore,
        loadMore,
        refresh,
    } = useCursorPagination<Umkm>({
        url: "/api/umkms",
        params,
    });
    const bulk = useBulkSelection(filteredUmkms);

    async function handleDelete() {
        if (!selectedUmkm) return;

        setIsDeleting(true);
        try {
            await deleteUmkm(selectedUmkm.id);
            toast.success(`UMKM ${selectedUmkm.name} berhasil dihapus`);
            setSelectedUmkm(null);
            refresh();
        } catch (err: unknown) {
            toast.error(getApiErrorMessage(err));
        } finally {
            setIsDeleting(false);
        }
    }

    const getStatusBadge = (umkm: Umkm) => {
        const cert = umkm.certifications?.[0];
        if (!cert) {
            if (umkm.validationStatus === "APPROVED") {
                return (
                    <Badge
                        variant="success"
                        className="text-[10px] font-bold gap-1"
                    >
                        <CheckCircle2 className="h-3 w-3" />
                        Tervalidasi Halal
                    </Badge>
                );
            }
            return (
                <Badge variant="outline" className="text-[10px]">
                    Belum Bersertifikat
                </Badge>
            );
        }

        switch (cert.status) {
            case "VALID":
                return (
                    <div className="flex flex-wrap items-center gap-1">
                        <Badge
                            variant="success"
                            className="text-[10px] font-bold gap-1"
                        >
                            <CheckCircle2 className="h-3 w-3" />
                            Sudah Ada
                        </Badge>
                        {cert.documentUrl && (
                            <a
                                href={cert.documentUrl}
                                target="_blank"
                                rel="noreferrer"
                                title="Lihat bukti sertifikat"
                                className="text-muted-foreground transition-colors hover:text-primary"
                            >
                                <FileText className="h-3.5 w-3.5" />
                            </a>
                        )}
                    </div>
                );
            case "PENDING":
                return (
                    <Badge
                        variant="secondary"
                        className="text-[10px] font-bold gap-1"
                    >
                        <Clock className="h-3 w-3" />
                        Pending
                    </Badge>
                );
            case "EXPIRED":
            case "REVOKED":
                return (
                    <Badge
                        variant="destructive"
                        className="text-[10px] font-bold gap-1"
                    >
                        <XCircle className="h-3 w-3" />
                        {cert.status === "EXPIRED" ? "Kedaluwarsa" : "Dicabut"}
                    </Badge>
                );
            default:
                return (
                    <Badge variant="outline" className="text-[10px]">
                        {cert.status}
                    </Badge>
                );
        }
    };

    return (
        <div className="space-y-4">
            <Card className="border-none shadow-sm ring-1 ring-border/50">
                <CardContent className="p-4">
                    <div className="grid gap-4 md:grid-cols-4">
                        <div className="md:col-span-2 relative">
                            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Cari nama UMKM..."
                                className="pl-9"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                        <select
                            className="flex h-9 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                            value={categoryFilter}
                            onChange={(e) => setCategoryFilter(e.target.value)}
                        >
                            <option value="all">Semua Kategori</option>
                            {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                        <select
                            className="flex h-9 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                            value={halalFilter}
                            onChange={(e) => setHalalFilter(e.target.value)}
                            aria-label="Filter status kehalalan UMKM"
                        >
                            <option value="all">Semua Status Halal</option>
                            <option value="certified">Bersertifikat Halal</option>
                            <option value="friendly">Tervalidasi Halal</option>
                            <option value="pending">Proses Sertifikasi</option>
                            <option value="uncertified">Belum Bersertifikat</option>
                        </select>
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">
                        Bersertifikat = sertifikat halal berstatus VALID. Tervalidasi
                        = disetujui admin tanpa sertifikat VALID. Proses = sertifikat
                        masih PENDING. Belum bersertifikat = tidak memiliki sertifikat
                        VALID/PENDING dan belum disetujui admin.
                    </p>
                </CardContent>
            </Card>

            <BulkDeleteBar
                entity="umkm"
                entityLabel="UMKM"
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
                                    aria-label="Pilih semua UMKM"
                                />
                            </TableHead>
                            <TableHead className="w-[300px]">UMKM</TableHead>
                            <TableHead>KATEGORI</TableHead>
                            <TableHead>DESTINASI</TableHead>
                            <TableHead>STATUS HALAL</TableHead>
                            <TableHead className="w-[100px] text-right">
                                AKSI
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredUmkms.length === 0 && !isLoading ? (
                            <TableRow>
                                <TableCell
                                    colSpan={6}
                                    className="h-32 text-center text-muted-foreground"
                                >
                                    Tidak ada UMKM ditemukan.
                                </TableCell>
                            </TableRow>
                        ) : (
                            filteredUmkms.map((umkm) => (
                                <TableRow
                                    key={umkm.id}
                                    className="group hover:bg-muted/50 transition-colors"
                                >
                                    <TableCell>
                                        <Checkbox
                                            checked={bulk.isSelected(umkm.id)}
                                            onCheckedChange={() => bulk.toggle(umkm.id)}
                                            aria-label={`Pilih ${umkm.name}`}
                                        />
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-3">
                                            <div className="h-10 w-10 rounded bg-muted flex items-center justify-center overflow-hidden shrink-0 border relative">
                                                {umkm.images?.[0] ? (
                                                    <Image
                                                        src={
                                                            umkm.images[0]
                                                                .imageUrl
                                                        }
                                                        alt={umkm.name}
                                                        fill
                                                        className="object-cover"
                                                    />
                                                ) : (
                                                    <Store className="h-5 w-5 text-muted-foreground/50" />
                                                )}
                                            </div>
                                            <div className="flex flex-col min-w-0">
                                                <span className="font-bold text-sm leading-tight truncate max-w-[180px]">
                                                    {umkm.name}
                                                </span>
                                                <span className="text-[10px] text-muted-foreground truncate max-w-[180px]">
                                                    {umkm.address ||
                                                        "Alamat tidak tersedia"}
                                                </span>
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <Badge
                                            variant="secondary"
                                            className="bg-primary/10 text-primary border-none text-[10px]"
                                        >
                                            {umkm.category?.name || "-"}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        {umkm.destination ? (
                                            <div className="flex items-center gap-1 text-sm min-w-0">
                                                <MapPin className="h-3 w-3 text-muted-foreground shrink-0" />
                                                <span className="truncate max-w-[130px]">{umkm.destination.name}</span>
                                            </div>
                                        ) : (
                                            <span className="text-muted-foreground text-sm">
                                                -
                                            </span>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        {getStatusBadge(umkm)}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        {/* <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity"> */}
                                        <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            onClick={() =>
                                                router.push(`/umkms/${umkm.id}`)
                                            }
                                        >
                                            <Eye className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            onClick={() =>
                                                router.push(
                                                    `/umkms/${umkm.id}/edit`,
                                                )
                                            }
                                        >
                                            <Edit className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                            onClick={() =>
                                                setSelectedUmkm(umkm)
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
                <p>Menampilkan {filteredUmkms.length} entri</p>
            </div>

            <AlertDialog
                open={Boolean(selectedUmkm)}
                onOpenChange={(open) => {
                    if (!open && !isDeleting) {
                        setSelectedUmkm(null);
                    }
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="font-heading">
                            Hapus UMKM
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Apakah Anda yakin ingin menghapus UMKM{" "}
                            <span className="font-medium text-foreground">
                                {selectedUmkm?.name || "ini"}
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
