"use client";

import { useState } from "react";
import { Loader2, MessageSquare, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StarRatingDisplay } from "@/components/ui/star-rating";

export type FeedbackEntityType = "destination" | "umkm" | "accommodation";

interface FeedbackReview {
    id: string;
    rating: number;
    comment: string | null;
    createdAt: string;
    user: { name: string; image: string | null };
}

interface FeedbackReport {
    id: string;
    reason: string;
    description: string | null;
    status: string;
    createdAt: string;
    reporter: { name: string } | null;
}

interface FeedbackData {
    entity: {
        id: string;
        name: string;
        slug: string;
        rating: number;
        reviewCount: number;
    };
    reviews: FeedbackReview[];
    reports: FeedbackReport[];
    counts: { reviews: number; reports: number };
}

const REPORT_STATUS: Record<string, string> = {
    PENDING: "bg-amber-100 text-amber-800",
    INVESTIGATING: "bg-sky-100 text-sky-800",
    RESOLVED: "bg-emerald-100 text-emerald-800",
    REJECTED: "bg-stone-100 text-stone-700",
};

function formatDate(value: string) {
    return new Date(value).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

export function ManagerFeedbackDialog({
    entityType,
    entityId,
    entityName,
}: {
    entityType: FeedbackEntityType;
    entityId: string;
    entityName: string;
}) {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState<FeedbackData | null>(null);

    async function load() {
        setLoading(true);
        try {
            const response = await fetch(
                `/api/manager/feedback?type=${entityType}&id=${encodeURIComponent(entityId)}`,
            );
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.error ?? "Gagal memuat umpan balik");
            }
            setData(result.data as FeedbackData);
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Gagal memuat umpan balik",
            );
        } finally {
            setLoading(false);
        }
    }

    function handleOpenChange(next: boolean) {
        setOpen(next);
        if (next && !data) void load();
    }

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                <Button type="button" size="sm" variant="outline">
                    <MessageSquare className="mr-1 size-3.5" />
                    Umpan Balik
                </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Umpan Balik</DialogTitle>
                    <DialogDescription>{entityName}</DialogDescription>
                </DialogHeader>

                {loading ? (
                    <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
                        <Loader2 className="mr-2 size-4 animate-spin" />
                        Memuat ulasan dan laporan...
                    </div>
                ) : data ? (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-lg border bg-muted/30 p-3">
                                <p className="text-xs text-muted-foreground">
                                    Rating
                                </p>
                                <div className="mt-1 flex items-center gap-2">
                                    <StarRatingDisplay
                                        value={data.entity.rating}
                                        size="sm"
                                    />
                                    <span className="text-sm font-semibold">
                                        {data.entity.rating.toFixed(1)}
                                    </span>
                                </div>
                            </div>
                            <div className="rounded-lg border bg-muted/30 p-3">
                                <p className="text-xs text-muted-foreground">
                                    Total
                                </p>
                                <p className="mt-1 text-sm font-semibold">
                                    {data.counts.reviews} ulasan ·{" "}
                                    {data.counts.reports} laporan
                                </p>
                            </div>
                        </div>

                        <Tabs defaultValue="reviews">
                            <TabsList className="grid w-full grid-cols-2">
                                <TabsTrigger value="reviews">
                                    Ulasan ({data.counts.reviews})
                                </TabsTrigger>
                                <TabsTrigger value="reports">
                                    Laporan ({data.counts.reports})
                                </TabsTrigger>
                            </TabsList>

                            <TabsContent value="reviews">
                                {data.reviews.length === 0 ? (
                                    <p className="py-10 text-center text-sm text-muted-foreground">
                                        Belum ada ulasan untuk entitas ini.
                                    </p>
                                ) : (
                                    <ScrollArea className="h-[320px] pr-3">
                                        <div className="space-y-3">
                                            {data.reviews.map((review) => (
                                                <div
                                                    key={review.id}
                                                    className="rounded-lg border p-3"
                                                >
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <p className="text-sm font-medium">
                                                            {review.user.name}
                                                        </p>
                                                        <StarRatingDisplay
                                                            value={review.rating}
                                                            size="sm"
                                                        />
                                                    </div>
                                                    {review.comment && (
                                                        <p className="mt-2 text-sm text-muted-foreground">
                                                            {review.comment}
                                                        </p>
                                                    )}
                                                    <p className="mt-2 text-xs text-muted-foreground">
                                                        {formatDate(
                                                            review.createdAt,
                                                        )}
                                                    </p>
                                                </div>
                                            ))}
                                        </div>
                                    </ScrollArea>
                                )}
                            </TabsContent>

                            <TabsContent value="reports">
                                {data.reports.length === 0 ? (
                                    <p className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
                                        <ShieldAlert className="size-6 opacity-50" />
                                        Belum ada laporan untuk entitas ini.
                                    </p>
                                ) : (
                                    <ScrollArea className="h-[320px] pr-3">
                                        <div className="space-y-3">
                                            {data.reports.map((report) => (
                                                <div
                                                    key={report.id}
                                                    className="rounded-lg border p-3"
                                                >
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <p className="text-sm font-medium">
                                                            {report.reason}
                                                        </p>
                                                        <Badge
                                                            variant="outline"
                                                            className={
                                                                REPORT_STATUS[
                                                                    report.status
                                                                ] ??
                                                                "bg-stone-100 text-stone-700"
                                                            }
                                                        >
                                                            {report.status}
                                                        </Badge>
                                                    </div>
                                                    {report.description && (
                                                        <p className="mt-2 text-sm text-muted-foreground">
                                                            {report.description}
                                                        </p>
                                                    )}
                                                    <p className="mt-2 text-xs text-muted-foreground">
                                                        {report.reporter?.name ??
                                                            "Anonim"}{" "}
                                                        ·{" "}
                                                        {formatDate(
                                                            report.createdAt,
                                                        )}
                                                    </p>
                                                </div>
                                            ))}
                                        </div>
                                    </ScrollArea>
                                )}
                            </TabsContent>
                        </Tabs>
                    </div>
                ) : (
                    <p className="py-10 text-center text-sm text-muted-foreground">
                        Data tidak tersedia.
                    </p>
                )}
            </DialogContent>
        </Dialog>
    );
}
