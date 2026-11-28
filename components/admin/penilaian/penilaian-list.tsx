"use client";

import { useCallback, useEffect, useState } from "react";
import {
    Eye,
    EyeOff,
    Loader2,
    MessageSquare,
    MessageSquareOff,
    Search,
    Star,
    Trash2,
    Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { getApiErrorMessage } from "@/lib/api-error";
import {
    deleteSurvey,
    getAdminSurveys,
    moderateSurvey,
    type AdminSurveyItem,
    type SurveyModerationAction,
} from "@/lib/api/survey";
import {
    CLASSIFICATION_LABELS,
    GROUP_LABELS_ID,
    SATISFACTION_LABELS,
} from "@/lib/config/acesh-labels";

interface DestinationRatingSummary {
    destinationId: string;
    destination: {
        id: string;
        name: string;
        slug: string;
        city: string | null;
        province: string | null;
    };
    rating: number | null;
    reviewCount: number | null;
    responseCount: number;
    averageScore: number | null;
    acesh: {
        baseScore: number | null;
        verifiedScore: number | null;
        classification: string | null;
        verificationStatus: string | null;
    } | null;
}

function scoreBadgeClass(score: number | null): string {
    if (score == null) return "bg-muted text-muted-foreground";
    if (score >= 85) return "bg-emerald-100 text-emerald-800";
    if (score >= 70) return "bg-green-100 text-green-800";
    if (score >= 55) return "bg-yellow-100 text-yellow-800";
    if (score >= 40) return "bg-orange-100 text-orange-800";
    return "bg-red-100 text-red-800";
}

function displayAceshScore(item: DestinationRatingSummary): number | null {
    if (!item.acesh) return null;
    return item.acesh.verificationStatus === "VERIFIED" &&
        item.acesh.verifiedScore != null
        ? item.acesh.verifiedScore
        : item.acesh.baseScore;
}

export function PenilaianList() {
    const [search, setSearch] = useState("");
    const [query, setQuery] = useState("");
    const [items, setItems] = useState<DestinationRatingSummary[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selected, setSelected] = useState<DestinationRatingSummary | null>(
        null,
    );
    const [details, setDetails] = useState<AdminSurveyItem[]>([]);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [moderating, setModerating] = useState<string | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<AdminSurveyItem | null>(
        null,
    );
    const [isDeleting, setIsDeleting] = useState(false);

    const load = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams();
            if (query) params.set("search", query);
            const response = await fetch(`/api/admin/penilaian?${params}`);
            const json = await response.json();
            if (!response.ok) {
                throw new Error(json.error ?? "Gagal memuat penilaian");
            }
            setItems((json.data ?? []) as DestinationRatingSummary[]);
        } catch (cause: unknown) {
            setError(getApiErrorMessage(cause));
        } finally {
            setIsLoading(false);
        }
    }, [query]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void load();
    }, [load]);

    async function openDetails(item: DestinationRatingSummary) {
        setSelected(item);
        setDetails([]);
        setDetailsLoading(true);
        try {
            const result = await getAdminSurveys({
                destinationId: item.destinationId,
                limit: 100,
            });
            setDetails(result.data);
        } catch (cause: unknown) {
            setError(getApiErrorMessage(cause));
        } finally {
            setDetailsLoading(false);
        }
    }

    async function refreshDetails() {
        if (!selected) return;
        const result = await getAdminSurveys({
            destinationId: selected.destinationId,
            limit: 100,
        });
        setDetails(result.data);
        void load();
    }

    async function handleModeration(
        detail: AdminSurveyItem,
        action: SurveyModerationAction,
    ) {
        setModerating(`${detail.id}:${action}`);
        try {
            await moderateSurvey(detail.id, action);
            toast.success(
                action === "HIDE_SCORE"
                    ? "Skor dikeluarkan dari agregat"
                    : action === "SHOW_SCORE"
                      ? "Skor dimasukkan kembali ke agregat"
                      : action === "HIDE_COMMENT"
                        ? "Komentar disembunyikan"
                        : "Komentar ditampilkan kembali",
            );
            await refreshDetails();
        } catch (cause: unknown) {
            toast.error(getApiErrorMessage(cause));
        } finally {
            setModerating(null);
        }
    }

    async function handleDelete() {
        if (!deleteTarget) return;
        setIsDeleting(true);
        try {
            await deleteSurvey(deleteTarget.id);
            toast.success("Penilaian berhasil dihapus");
            setDeleteTarget(null);
            await refreshDetails();
        } catch (cause: unknown) {
            toast.error(getApiErrorMessage(cause));
        } finally {
            setIsDeleting(false);
        }
    }

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full max-w-sm">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") setQuery(search.trim());
                        }}
                        placeholder="Cari destinasi..."
                        className="pl-9"
                    />
                </div>
                <Button
                    variant="outline"
                    onClick={() => setQuery(search.trim())}
                >
                    Cari
                </Button>
                {query && (
                    <Button
                        variant="ghost"
                        onClick={() => {
                            setSearch("");
                            setQuery("");
                        }}
                    >
                        Reset
                    </Button>
                )}
            </div>

            {error && (
                <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                    {error}
                </p>
            )}

            <div className="overflow-hidden rounded-xl border bg-card">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Destinasi</TableHead>
                            <TableHead>Lokasi</TableHead>
                            <TableHead>Rating</TableHead>
                            <TableHead>Rata-rata</TableHead>
                            <TableHead>ACES-H</TableHead>
                            <TableHead>Klasifikasi</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Aksi</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading ? (
                            <TableRow>
                                <TableCell colSpan={8} className="py-10 text-center">
                                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
                                </TableCell>
                            </TableRow>
                        ) : items.length === 0 ? (
                            <TableRow>
                                <TableCell
                                    colSpan={8}
                                    className="py-10 text-center text-sm text-muted-foreground"
                                >
                                    Belum ada destinasi dengan penilaian.
                                </TableCell>
                            </TableRow>
                        ) : (
                            items.map((item) => {
                                const aceshScore = displayAceshScore(item);
                                return (
                                    <TableRow key={item.destinationId}>
                                        <TableCell className="font-medium">
                                            <button
                                                type="button"
                                                onClick={() => void openDetails(item)}
                                                className="max-w-[220px] truncate text-left hover:text-primary hover:underline"
                                            >
                                                {item.destination.name}
                                            </button>
                                        </TableCell>
                                        <TableCell className="text-xs text-muted-foreground">
                                            {[item.destination.city, item.destination.province]
                                                .filter(Boolean)
                                                .join(", ") || "-"}
                                        </TableCell>
                                        <TableCell>
                                            <span className="inline-flex items-center gap-1 text-sm">
                                                <Users className="h-3.5 w-3.5 text-muted-foreground" />
                                                {item.responseCount}
                                            </span>
                                        </TableCell>
                                        <TableCell>
                                            <Badge className={scoreBadgeClass(item.averageScore)}>
                                                <Star className="mr-1 h-3 w-3" />
                                                {item.averageScore != null
                                                    ? item.averageScore.toFixed(1)
                                                    : "-"}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>
                                            {aceshScore != null ? (
                                                <span className="font-semibold">
                                                    {aceshScore.toFixed(1)}
                                                </span>
                                            ) : (
                                                <span className="text-xs text-muted-foreground">
                                                    Belum dinilai
                                                </span>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            {item.acesh?.classification ? (
                                                <Badge variant="outline">
                                                    {CLASSIFICATION_LABELS[
                                                        item.acesh.classification
                                                    ] ?? item.acesh.classification}
                                                </Badge>
                                            ) : (
                                                "-"
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <Badge
                                                variant={
                                                    item.acesh?.verificationStatus === "VERIFIED"
                                                        ? "success"
                                                        : "outline"
                                                }
                                            >
                                                {item.acesh?.verificationStatus ?? "Belum dinilai"}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => void openDetails(item)}
                                            >
                                                Lihat rating
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
            </div>

            <Dialog
                open={Boolean(selected)}
                onOpenChange={(open) => {
                    if (!open) setSelected(null);
                }}
            >
                <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-3xl">
                    <DialogHeader>
                        <DialogTitle className="font-heading">
                            Rating {selected?.destination.name}
                        </DialogTitle>
                        <DialogDescription>
                            {selected?.responseCount ?? 0} penilaian · rata-rata{" "}
                            {selected?.averageScore?.toFixed(1) ?? "-"} / 100
                            {selected?.acesh?.classification
                                ? ` · ACES-H ${CLASSIFICATION_LABELS[selected.acesh.classification] ?? selected.acesh.classification}`
                                : ""}
                        </DialogDescription>
                    </DialogHeader>

                    {detailsLoading ? (
                        <div className="flex items-center justify-center py-8">
                            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                        </div>
                    ) : details.length === 0 ? (
                        <p className="py-6 text-center text-sm text-muted-foreground">
                            Belum ada rating untuk destinasi ini.
                        </p>
                    ) : (
                        <div className="space-y-3">
                            {details.map((detail) => (
                                <div
                                    key={detail.id}
                                    className="rounded-lg border bg-card p-3"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <p className="text-sm font-semibold">
                                                {detail.user?.name ?? "Pengunjung"}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {new Date(detail.createdAt).toLocaleDateString(
                                                    "id-ID",
                                                    {
                                                        day: "2-digit",
                                                        month: "short",
                                                        year: "numeric",
                                                    },
                                                )}
                                            </p>
                                        </div>
                                        <Badge className={scoreBadgeClass(detail.overallScore)}>
                                            <Star className="mr-1 h-3 w-3" />
                                            {detail.overallScore?.toFixed(1) ?? "-"}
                                        </Badge>
                                    </div>
                                    <div className="mt-2 flex flex-wrap gap-1">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            disabled={Boolean(moderating)}
                                            onClick={() =>
                                                void handleModeration(
                                                    detail,
                                                    detail.scoreHiddenAt
                                                        ? "SHOW_SCORE"
                                                        : "HIDE_SCORE",
                                                )
                                            }
                                        >
                                            {moderating ===
                                            `${detail.id}:HIDE_SCORE` ? (
                                                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                                            ) : detail.scoreHiddenAt ? (
                                                <Eye className="mr-1 h-3.5 w-3.5" />
                                            ) : (
                                                <EyeOff className="mr-1 h-3.5 w-3.5" />
                                            )}
                                            {detail.scoreHiddenAt
                                                ? "Tampilkan skor"
                                                : "Sembunyikan skor"}
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            disabled={Boolean(moderating)}
                                            onClick={() =>
                                                void handleModeration(
                                                    detail,
                                                    detail.commentHiddenAt
                                                        ? "SHOW_COMMENT"
                                                        : "HIDE_COMMENT",
                                                )
                                            }
                                        >
                                            {moderating ===
                                            `${detail.id}:HIDE_COMMENT` ? (
                                                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                                            ) : detail.commentHiddenAt ? (
                                                <MessageSquare className="mr-1 h-3.5 w-3.5" />
                                            ) : (
                                                <MessageSquareOff className="mr-1 h-3.5 w-3.5" />
                                            )}
                                            {detail.commentHiddenAt
                                                ? "Tampilkan komentar"
                                                : "Sembunyikan komentar"}
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className="text-destructive hover:text-destructive"
                                            onClick={() => setDeleteTarget(detail)}
                                        >
                                            <Trash2 className="mr-1 h-3.5 w-3.5" />
                                            Hapus
                                        </Button>
                                    </div>
                                    {detail.comment && (
                                        <p className="mt-2 text-sm text-muted-foreground">
                                            &ldquo;{detail.comment}&rdquo;
                                        </p>
                                    )}
                                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                        {Object.entries(
                                            (detail.scoreBreakdown ?? []).reduce<
                                                Record<string, typeof detail.scoreBreakdown>
                                            >((groups, score) => {
                                                (groups[score.group] ??= []).push(score);
                                                return groups;
                                            }, {}),
                                        ).map(([group, scores]) => (
                                            <div
                                                key={group}
                                                className="rounded-md border bg-muted/20 p-2"
                                            >
                                                <p className="mb-1 text-[10px] font-semibold uppercase text-muted-foreground">
                                                    {GROUP_LABELS_ID[
                                                        group as keyof typeof GROUP_LABELS_ID
                                                    ] ?? group}
                                                </p>
                                                <div className="space-y-0.5">
                                                    {(scores ?? []).slice(0, 4).map((score) => (
                                                        <p
                                                            key={score.id}
                                                            className="flex justify-between gap-2 text-[11px]"
                                                        >
                                                            <span className="truncate">
                                                                {score.code}
                                                            </span>
                                                            <span>
                                                                {score.value + 1}/5 ·{" "}
                                                                {
                                                                    SATISFACTION_LABELS[
                                                                        score.value + 1
                                                                    ]
                                                                }
                                                            </span>
                                                        </p>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            <AlertDialog
                open={Boolean(deleteTarget)}
                onOpenChange={(open) => {
                    if (!open) setDeleteTarget(null);
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Hapus penilaian?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Penilaian dari{" "}
                            {deleteTarget?.user?.name ?? "pengunjung"} akan
                            dihapus permanen dan tidak dihitung lagi.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isDeleting}>
                            Batal
                        </AlertDialogCancel>
                        <AlertDialogAction
                            disabled={isDeleting}
                            onClick={(event) => {
                                event.preventDefault();
                                void handleDelete();
                            }}
                            className="bg-destructive text-white hover:bg-destructive/90"
                        >
                            {isDeleting && (
                                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                            )}
                            Hapus
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
