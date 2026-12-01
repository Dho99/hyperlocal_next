"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { Destination } from "@/types/destination";
import { getDestination } from "@/lib/api/destination";
import { getApiErrorMessage } from "@/lib/api-error";
import { api } from "@/lib/axios";
import { authClient } from "@/lib/auth-client";
import { RichTextRenderer } from "@/components/editor/rich-text-renderer";
import { haversineDistance } from "@/lib/utils/haversine-distance";
import { normalizeImageUrl } from "@/lib/cloudinary/image-url";
import {
    googleMapsUrl,
    type NearbyUmkm,
} from "@/fitur/destinasi/data/destinasi-detail-data";
import { LoadingState } from "@/fitur/destinasi/components/loading-state";
import { ErrorState } from "@/fitur/destinasi/components/error-state";
import { NotFoundState } from "@/fitur/destinasi/components/not-found-state";
import { HeroGallery } from "@/fitur/destinasi/components/hero-gallery";
import { FacilitiesSection } from "@/fitur/destinasi/components/facilities-section";
import { UmkmSection } from "@/fitur/destinasi/components/umkm-section";
import { SurveyDialog } from "@/fitur/destinasi/components/survey-dialog";
import { SurveyComments } from "@/fitur/destinasi/components/survey-comments";
import { AceshLayersSection } from "@/fitur/destinasi/components/acesh-layers-section";
import {
    getSurveyStructure,
    type MySurveyResponse,
    type PublicSurveyEntry,
} from "@/lib/api/survey";
import { HalalBadge } from "@/components/ui/halal-badge";
import { PhotoGallery } from "@/components/ui/photo-gallery";
import { PhotoAttribution } from "@/components/ui/photo-attribution";
import {
    ImageLightbox,
    useImageLightbox,
} from "@/components/ui/image-lightbox";
import { MapSidebar } from "@/fitur/destinasi/components/map-sidebar";
import { DetailFooter } from "@/fitur/destinasi/components/detail-footer";

interface PublicDestinationDetailProps {
    id: string;
}

interface PublicAceshAssessment {
    verifiedScore: number | null;
    baseScore: number | null;
    acesScore: number | null;
    hyperlocalScore: number | null;
    evidenceConfidenceScore: number | null;
    evidenceFactor: number | null;
    officialEvidenceCount: number | null;
    communityEvidenceCount: number | null;
    communityEvidenceScore: number | null;
    evidenceSource: string | null;
    classification: string | null;
    verificationStatus: "PENDING" | "VERIFIED" | null;
    calculatedAt: string | null;
    calculationVersion: string | null;
}

export function PublicDestinationDetail({ id }: PublicDestinationDetailProps) {
    const router = useRouter();
    const [destination, setDestination] = useState<Destination | null>(null);
    const [acesh, setAcesh] = useState<PublicAceshAssessment | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [heroLoaded, setHeroLoaded] = useState(false);
    const [shareCopied, setShareCopied] = useState(false);
    const [surveyEntries, setSurveyEntries] = useState<PublicSurveyEntry[]>([]);
    const [surveySummary, setSurveySummary] = useState<{
        count: number;
        average: number | null;
    }>({ count: 0, average: null });
    const [myResponse, setMyResponse] = useState<MySurveyResponse | null>(null);
    const lightbox = useImageLightbox();
    const { data: session, isPending: sessionPending } =
        authClient.useSession();

    const refreshSurvey = useCallback(async () => {
        try {
            const data = await getSurveyStructure(id);
            setSurveyEntries(data.entries);
            setSurveySummary(data.summary);
            setMyResponse(data.myResponse);
        } catch {
            setSurveyEntries([]);
        }
    }, [id]);

    const refreshDestination = useCallback(async () => {
        try {
            const dest = await getDestination(id);
            setDestination(dest);
        } catch {
            // Keep the current view; the rating refreshes on the next visit.
        }
    }, [id]);

    const handleSurveySubmitted = useCallback(() => {
        void refreshSurvey();
        void refreshDestination();
    }, [refreshDestination, refreshSurvey]);

    useEffect(() => {
        async function fetchData() {
            try {
                setLoading(true);
                setError(null);
                const dest = await getDestination(id);
                setDestination(dest);
            } catch (err: unknown) {
                setError(getApiErrorMessage(err));
            } finally {
                setLoading(false);
            }
            await refreshSurvey();
        }
        void fetchData();

        fetch(`/api/destinations/${id}/acesh`)
            .then((res) => (res.ok ? res.json() : null))
            .then((json) => {
                if (json?.data) {
                    setAcesh(json.data as PublicAceshAssessment);
                }
            })
            .catch(() => {
                // score badge is optional — detail still works without it
            });
    }, [id, refreshSurvey]);

    useEffect(() => {
        api.post(`/destinations/${id}/interactions`, {
            type: "VIEW",
            source: "destination_detail",
        }).catch(() => undefined);
    }, [id]);

    const primaryImage = useMemo(() => {
        if (!destination?.images?.length) return null;
        const primary = destination.images.find(
            (img) => "isPrimary" in img && img.isPrimary === true,
        );
        const raw = primary?.imageUrl ?? destination.images[0].imageUrl;
        return normalizeImageUrl(raw) ?? raw;
    }, [destination]);

    const secondaryImages = useMemo(() => {
        if (!destination?.images?.length) return [];
        const rawPrimary = (() => {
            const p = destination.images.find((img) => "isPrimary" in img && img.isPrimary === true);
            return p?.imageUrl ?? destination.images[0].imageUrl;
        })();
        return destination.images
            .slice(0, 3)
            .filter((img) => img.imageUrl !== rawPrimary)
            .map((img) => ({ ...img, imageUrl: normalizeImageUrl(img.imageUrl) ?? img.imageUrl }));
    }, [destination, primaryImage]);

    const allFacilities = useMemo(() => {
        if (!destination?.destinationHalalFacilities?.length) return [];
        return destination.destinationHalalFacilities
            .map((dhf) => {
                const dbDistKm =
                    dhf.distanceMeters != null ? dhf.distanceMeters / 1000 : null;
                const dist =
                    dbDistKm ??
                    (destination.latitude != null &&
                    destination.longitude != null &&
                    dhf.latitude != null &&
                    dhf.longitude != null
                        ? haversineDistance(
                              Number(destination.latitude),
                              Number(destination.longitude),
                              dhf.latitude,
                              dhf.longitude,
                          )
                        : null);
                return {
                    id: dhf.id,
                    name: dhf.facility?.name ?? "Fasilitas",
                    instanceName: dhf.name ?? null,
                    type: dhf.facility?.facilityType ?? null,
                    distance: dist,
                    maxDistance: dhf.facility?.maxDistance ?? null,
                    travelMinutes: dhf.travelMinutes ?? null,
                    photoValidity: (() => {
                        const evidences = dhf.evidences ?? [];
                        if (evidences.length === 0) return null;
                        const count = (status: string) =>
                            evidences.filter(
                                (e) => e.validityStatus === status,
                            ).length;
                        return {
                            total: evidences.length,
                            valid: count("VALID"),
                            invalidPosition: count("INVALID_POSITION"),
                            invalidTime: count("INVALID_TIME"),
                            noMetadata: count("NO_METADATA"),
                        };
                    })(),
                };
            })
            .sort(
                (a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity),
            );
    }, [destination]);

    const nearbyUmkms: NearbyUmkm[] = useMemo(() => {
        if (!destination?.umkms?.length) return [];
        return destination.umkms
            .map((umkm) => {
                const distance =
                    destination.latitude != null &&
                    destination.longitude != null &&
                    umkm.latitude != null &&
                    umkm.longitude != null
                        ? haversineDistance(
                              Number(destination.latitude),
                              Number(destination.longitude),
                              umkm.latitude,
                              umkm.longitude,
                          )
                        : null;
                return {
                    id: umkm.id,
                    name: umkm.name,
                    slug: umkm.slug,
                    description: umkm.description,
                    address: umkm.address,
                    phone: umkm.phone,
                    latitude: umkm.latitude,
                    longitude: umkm.longitude,
                    rating: umkm.rating ?? null,
                    reviewCount: umkm.reviewCount ?? null,
                    distance,
                    primaryImage: normalizeImageUrl(
                        umkm.images?.find((image) => image.isPrimary)?.imageUrl ??
                            umkm.images?.[0]?.imageUrl ??
                            null,
                    ),
                    validCertification:
                        umkm.certifications?.some(
                            (cert) => cert.status === "VALID",
                        ) ?? false,
                    category: umkm.category ?? null,
                };
            })
            .sort(
                (a, b) =>
                    (a.distance ?? Infinity) - (b.distance ?? Infinity) ||
                    (b.rating ?? 0) - (a.rating ?? 0),
            );
    }, [destination]);

    const mapData = useMemo(() => {
        if (
            !destination ||
            destination.latitude == null ||
            destination.longitude == null
        )
            return null;
        const destinationLat = Number(destination.latitude);
        const destinationLng = Number(destination.longitude);
        const accommodations = (destination.accommodations ?? [])
            .filter(
                (accommodation) =>
                    accommodation.latitude != null &&
                    accommodation.longitude != null,
            )
            .map((accommodation) => ({
                id: accommodation.id,
                name: accommodation.name,
                slug: accommodation.slug,
                latitude: accommodation.latitude!,
                longitude: accommodation.longitude!,
                distanceKm: haversineDistance(
                    destinationLat,
                    destinationLng,
                    accommodation.latitude!,
                    accommodation.longitude!,
                ),
            }))
            .sort((a, b) => a.distanceKm - b.distanceKm);

        return {
            id: destination.id,
            name: destination.name,
            latitude: destinationLat,
            longitude: destinationLng,
            facilities: (destination.destinationHalalFacilities ?? [])
                .filter((f) => f.latitude != null && f.longitude != null)
                .map((f) => ({
                    id: f.id,
                    name: f.facility?.name ?? "",
                    type: f.facility?.facilityType ?? "",
                    latitude: f.latitude!,
                    longitude: f.longitude!,
                })),
            umkms: nearbyUmkms
                .filter(
                    (umkm) =>
                        umkm.latitude != null && umkm.longitude != null,
                )
                .map((umkm) => ({
                    id: umkm.id,
                    name: umkm.name,
                    slug: umkm.slug,
                    latitude: umkm.latitude!,
                    longitude: umkm.longitude!,
                    distanceKm: umkm.distance ?? 0,
                    category: umkm.category?.name ?? null,
                })),
            accommodations,
        };
    }, [destination, nearbyUmkms]);

    const trackInteraction = useCallback(
        (type: "SAVE" | "SHARE" | "ROUTE" | "CLICK") => {
            api.post(`/destinations/${id}/interactions`, {
                type,
                source: "destination_detail",
            }).catch(() => undefined);
        },
        [id],
    );

    const handleShare = useCallback(async () => {
        if (!destination) return;
        const url = window.location.href;
        trackInteraction("SHARE");
        if (navigator.share) {
            try {
                await navigator.share({ title: destination.name, url });
                return;
            } catch {
                return;
            }
        }
        await navigator.clipboard.writeText(url);
        setShareCopied(true);
        window.setTimeout(() => setShareCopied(false), 1800);
    }, [destination, trackInteraction]);

    const handleRoute = useCallback(() => {
        if (!destination?.id) return;
        trackInteraction("ROUTE");
        fetch("/api/track", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                targetId: destination.id,
                targetType: "DESTINASI",
                actionType: "CLICK_ROUTE",
            }),
        }).catch(() => undefined);
        window.open(
            googleMapsUrl(destination),
            "_blank",
            "noopener,noreferrer",
        );
    }, [destination, trackInteraction]);

    const halalScore = useMemo(
        () => destination?.validatedScore ?? destination?.halalScore ?? null,
        [destination],
    );

    if (loading) return <LoadingState />;
    if (error)
        return <ErrorState error={error} onBack={() => router.push("/")} />;
    if (!destination) return <NotFoundState onBack={() => router.push("/")} />;

    return (
        <div className="min-h-screen bg-background">
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-8 space-y-6 sm:space-y-8">
                <button
                    type="button"
                    onClick={() => router.push("/destinasi")}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-foreground transition-colors hover:text-primary"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Kembali
                </button>

                <HeroGallery
                    primaryImage={primaryImage}
                    secondaryImages={secondaryImages}
                    destination={destination}
                    heroLoaded={heroLoaded}
                    onHeroLoad={() => setHeroLoaded(true)}
                    destinationId={id}
                    onImageClick={lightbox.openAt}
                />
                <PhotoAttribution
                    caption={
                        destination.images?.find((image) => image.isPrimary)?.caption
                        ?? destination.images?.[0]?.caption
                    }
                    className="justify-end px-1"
                />

                {acesh && acesh.baseScore != null && (
                    <div className="space-y-3">
                        {halalScore != null && (
                            <div className="flex justify-end">
                                <HalalBadge score={halalScore} inline />
                            </div>
                        )}
                        <AceshLayersSection assessment={acesh} />
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
                    <div className="lg:col-span-2 space-y-8">
                        {destination.description && (
                            <div className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                                <RichTextRenderer
                                    content={destination.description}
                                />
                            </div>
                        )}

                        <FacilitiesSection facilities={allFacilities} />
                        <UmkmSection umkms={nearbyUmkms} />
                        <section className="pt-4 border-t border-border/30">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground">
                                        Penilaian Destinasi
                                    </h2>
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        Beri bintang 1 sampai 5 pada setiap item
                                        model SAFAR ACES-H untuk membantu
                                        traveller lain.
                                        {surveySummary.count > 0 && (
                                            <>
                                                {" "}
                                                <span className="font-medium text-foreground">
                                                    {surveySummary.count} penilaian
                                                </span>
                                                {surveySummary.average != null &&
                                                    ` · rata-rata ${surveySummary.average.toFixed(1)}/100`}
                                            </>
                                        )}
                                    </p>
                                </div>
                                <SurveyDialog
                                    destinationId={id}
                                    session={session}
                                    sessionPending={sessionPending}
                                    initialMyResponse={myResponse}
                                    onSubmitted={handleSurveySubmitted}
                                />
                            </div>
                            <SurveyComments entries={surveyEntries} />
                        </section>
                    </div>

                    <MapSidebar
                        destination={destination}
                        mapData={mapData}
                        shareCopied={shareCopied}
                        onRoute={handleRoute}
                        onShare={handleShare}
                        destinationId={id}
                    />
                </div>

                <PhotoGallery
                    images={(destination.images ?? []).map((img) => ({
                        ...img,
                        imageUrl: normalizeImageUrl(img.imageUrl) ?? img.imageUrl,
                    }))}
                    name={destination.name}
                    heading="Galeri Foto"
                    controller={lightbox}
                    minImages={2}
                />
            </main>

            <ImageLightbox
                images={(destination.images ?? []).map((img) => ({
                    ...img,
                    imageUrl: normalizeImageUrl(img.imageUrl) ?? img.imageUrl,
                }))}
                open={lightbox.open}
                index={lightbox.index}
                onOpenChange={lightbox.setOpen}
                onIndexChange={lightbox.setIndex}
                alt={destination.name}
            />

            <DetailFooter />
        </div>
    );
}
