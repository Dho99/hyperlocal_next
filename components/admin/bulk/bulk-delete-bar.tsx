"use client";

import { useState } from "react";
import { Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
import { bulkDelete, type BulkDeleteEntity } from "@/lib/api/bulk-delete";

interface BulkDeleteBarProps {
    entity: BulkDeleteEntity;
    entityLabel: string;
    selectedIds: string[];
    onClear: () => void;
    onDeleted: () => void | Promise<void>;
    endpoint?: string;
}

export function BulkDeleteBar({
    entity,
    entityLabel,
    selectedIds,
    onClear,
    onDeleted,
    endpoint,
}: BulkDeleteBarProps) {
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);

    if (selectedIds.length === 0) return null;

    const handleDelete = async () => {
        setBusy(true);
        try {
            const result = await bulkDelete(entity, selectedIds, endpoint);
            if (result.failed.length > 0) {
                toast.error(
                    `${result.deleted} ${entityLabel} dihapus, ${result.failed.length} gagal.`,
                    {
                        description: result.failed
                            .slice(0, 3)
                            .map((item) => item.reason)
                            .join(" · "),
                    },
                );
            } else {
                toast.success(`${result.deleted} ${entityLabel} dihapus.`);
            }
            setOpen(false);
            onClear();
            await onDeleted();
        } catch (error: unknown) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : `Gagal menghapus ${entityLabel}`,
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2">
                <p className="text-sm font-medium">
                    {selectedIds.length} {entityLabel} dipilih
                </p>
                <div className="flex items-center gap-2">
                    <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => setOpen(true)}
                    >
                        <Trash2 className="mr-1 size-3.5" />
                        Hapus terpilih
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={onClear}
                    >
                        <X className="mr-1 size-3.5" />
                        Batal
                    </Button>
                </div>
            </div>

            <AlertDialog open={open} onOpenChange={setOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Hapus data terpilih?</AlertDialogTitle>
                        <AlertDialogDescription>
                            {selectedIds.length} {entityLabel} akan dihapus
                            permanen. Tindakan ini tidak dapat dibatalkan.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={busy}>
                            Batal
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={(event) => {
                                event.preventDefault();
                                void handleDelete();
                            }}
                            disabled={busy}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                            {busy && (
                                <Loader2 className="mr-2 size-4 animate-spin" />
                            )}
                            Hapus permanen
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}