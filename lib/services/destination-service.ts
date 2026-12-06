import { prisma } from "@/lib/prisma";
import { displayRatingMetrics } from "@/lib/utils/rating-display";
import type { DestinationFormValues } from "@/types/destination";
import type { Destination } from "@/types/destination";
import type { Prisma } from "@/lib/generated/prisma";
import {
    withCursorPagination,
    CursorPaginationParams,
} from "@/lib/pagination/cursorPagination";
import { calculateHalalScoreFromWeights } from "@/lib/utils/calculate-halal-score";
import { haversineDistance } from "@/lib/utils/haversine-distance";
import { makeUniqueSlug, slugifyName } from "@/lib/utils/slug";
import { estimateTravelTime } from "@/lib/services/acesh/travel-time-service";
import { calculateAndSaveAssessment } from "@/lib/services/acesh/assessment-recalculation-service";
import { deleteReportsForTarget } from "@/lib/services/report-service";
import { parseCoordinate } from "@/lib/maps/geo-utils";
import { withDistanceFrom } from "@/lib/maps/nearby";
import { defaultTravelModeForType } from "@/lib/services/acesh/constants";
import {
    evaluatePhotoValidity,
    getPhotoMetadataByUrls,
    PhotoValidationError,
    type PhotoValidationIssue,
} from "@/lib/services/photo-validation-service";
import {
    DEFAULT_PHOTO_TOLERANCE_METERS,
    type PhotoValidityStatusValue,
} from "@/lib/config/photo-validation";
import { getExifValidationEnabled } from "@/lib/services/photo-validation-settings-service";
import {
    filterDestinationsByCoverage,
    isCoordinateVisible,
    isCoveragePointVisible,
    isPointInArea,
    isPointInInactiveCoverage,
    toCoordinate,
} from "@/lib/maps/coverage-geometry";
import {
    getAllCoverageAreas,
    getCoverageIndex,
} from "@/lib/services/coverage-area-service";
import {
    getDestinationOrderBy,
    type DestinationSort,
} from "@/lib/utils/destination-order";

export type { DestinationSort };

export const TRIAGE_NOTE = "PERLU ATENSI KHUSUS: Skor awal di bawah ambang batas minimal ekosistem.";

interface FacilityMetrics {
    distanceMeters: number | null;
    travelMinutes: number | null;
    travelMode: string | null;
}

interface DestinationImageInput {
    imageUrl: string;
    isPrimary?: boolean;
    caption?: string | null;
}

async function computeFacilityMetrics(
    destLat: number | null,
    destLng: number | null,
    facilityLat: number | null,
    facilityLng: number | null,
    facilityType: string | null,
): Promise<FacilityMetrics> {
    const fromLat = parseCoordinate(destLat);
    const fromLng = parseCoordinate(destLng);
    const toLat = parseCoordinate(facilityLat);
    const toLng = parseCoordinate(facilityLng);

    if (fromLat === null || fromLng === null || toLat === null || toLng === null) {
        return { distanceMeters: null, travelMinutes: null, travelMode: null };
    }

    const travelMode = defaultTravelModeForType(facilityType);
    try {
        const result = await estimateTravelTime(
            fromLat,
            fromLng,
            toLat,
            toLng,
            travelMode,
        );
        return {
            distanceMeters: result.distanceMeters,
            travelMinutes: result.travelMinutes,
            travelMode: result.travelMode,
        };
    } catch {
        return { distanceMeters: null, travelMinutes: null, travelMode: null };
    }
}

interface PhotoValidityFields {
    latitude: number | null;
    longitude: number | null;
    capturedAt: Date | null;
    distanceMeters: number | null;
    positionValid: boolean | null;
    timeValid: boolean | null;
    validityStatus: PhotoValidityStatusValue;
    validityNotes: string;
}

async function buildPhotoValidity(
    urls: string[],
    targetLat: number | null,
    targetLng: number | null,
    toleranceMeters: number,
    targetLabel: string,
): Promise<Map<string, PhotoValidityFields>> {
    const map = new Map<string, PhotoValidityFields>();
    if (urls.length === 0) return map;

    const metadataMap = await getPhotoMetadataByUrls(urls);
    for (const url of urls) {
        if (map.has(url)) continue;
        const meta = metadataMap.get(url);
        const validity = evaluatePhotoValidity({
            photoLat: meta?.latitude ?? null,
            photoLng: meta?.longitude ?? null,
            targetLat,
            targetLng,
            toleranceMeters,
            capturedAt: meta?.capturedAt ?? null,
            uploadedAt: meta?.uploadedAt ?? null,
            hasMetadata: Boolean(meta),
            targetLabel,
        });
        map.set(url, {
            latitude: meta?.latitude ?? null,
            longitude: meta?.longitude ?? null,
            capturedAt: meta?.capturedAt ?? null,
            distanceMeters: validity.distanceMeters,
            positionValid: validity.positionValid,
            timeValid: validity.timeValid,
            validityStatus: validity.validityStatus,
            validityNotes: validity.notes,
        });
    }
    return map;
}

const BLOCKING_STATUSES: PhotoValidityStatusValue[] = [
    "INVALID_POSITION",
    "INVALID_TIME",
];

function collectPhotoIssues(
    issues: PhotoValidationIssue[],
    map: Map<string, PhotoValidityFields>,
    label: string,
    toleranceMeters: number,
): void {
    for (const [url, v] of map) {
        if (BLOCKING_STATUSES.includes(v.validityStatus)) {
            issues.push({
                url,
                label,
                status: v.validityStatus,
                distanceMeters: v.distanceMeters,
                toleranceMeters,
                message: `${label}: ${v.validityNotes}`,
            });
        }
    }
}

async function validateDestinationCategory(categoryId: string): Promise<void> {
    const category = await prisma.category.findUnique({
        where: { id: categoryId },
        select: { type: true },
    });
    if (!category) throw new Error("Kategori tidak ditemukan");
    if (category.type !== "DESTINATION") {
        throw new Error(
            "Kategori yang dipilih bukan kategori destinasi. Pilih kategori dengan tipe destinasi.",
        );
    }
}

const DEFAULT_COVERAGE_RADIUS_KM = 5;

const destinationIncludes = {
    category: true,
    destinationHalalFacilities: {
        include: {
            facility: true,
            evidences: true,
        },
    },
    images: {
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
    },
} satisfies Prisma.DestinationInclude;

type DestinationWithIncludes = Prisma.DestinationGetPayload<{
    include: typeof destinationIncludes;
}>;

function serializeDestination(raw: DestinationWithIncludes): Destination {
    const rating = displayRatingMetrics(raw);
    return {
        ...raw,
        ...rating,
        latitude: raw.latitude != null ? Number(raw.latitude) : null,
        longitude: raw.longitude != null ? Number(raw.longitude) : null,
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
        destinationHalalFacilities: raw.destinationHalalFacilities?.map((dhf) => ({
            ...dhf,
            latitude: dhf.latitude != null ? Number(dhf.latitude) : null,
            longitude: dhf.longitude != null ? Number(dhf.longitude) : null,
            facility: dhf.facility
                ? {
                      ...dhf.facility,
                      latitude:
                          dhf.facility.latitude != null
                              ? Number(dhf.facility.latitude)
                              : null,
                      longitude:
                          dhf.facility.longitude != null
                              ? Number(dhf.facility.longitude)
                              : null,
                  }
                : dhf.facility,
        })),
    };
}

type AccommodationCoverageRow = {
    id: string;
    name: string;
    slug: string;
    latitude: number;
    longitude: number;
    validationStatus: string;
};

async function getApprovedAccommodationCoverageRows(): Promise<
    AccommodationCoverageRow[]
> {
    const rows = await prisma.accommodation.findMany({
        where: {
            validationStatus: "APPROVED",
            latitude: { not: null },
            longitude: { not: null },
        },
        select: {
            id: true,
            name: true,
            slug: true,
            latitude: true,
            longitude: true,
            validationStatus: true,
        },
    });
    return rows.map((row) => ({
        ...row,
        latitude: Number(row.latitude),
        longitude: Number(row.longitude),
    }));
}

function withAccommodationCoverage(
    destination: Destination,
    accommodations: AccommodationCoverageRow[],
): Destination {
    if (
        destination.latitude == null ||
        destination.longitude == null ||
        accommodations.length === 0
    ) {
        return { ...destination, accommodations: [] };
    }

    const radiusKm =
        destination.maxReachabilityRadiusKm != null
            ? Number(destination.maxReachabilityRadiusKm)
            : DEFAULT_COVERAGE_RADIUS_KM;
    if (radiusKm <= 0) {
        return { ...destination, accommodations: [] };
    }

    return {
        ...destination,
        accommodations: accommodations
            .map((accommodation) => ({
                ...accommodation,
                distanceKm: haversineDistance(
                    Number(destination.latitude),
                    Number(destination.longitude),
                    accommodation.latitude,
                    accommodation.longitude,
                ),
            }))
            .filter((accommodation) => accommodation.distanceKm <= radiusKm)
            .sort((a, b) => a.distanceKm - b.distanceKm),
    };
}

type UmkmCoverageRow = NonNullable<Destination["umkms"]>[number] & {
    latitude: number;
    longitude: number;
};

async function getUmkmCoverageRows(): Promise<UmkmCoverageRow[]> {
    const rows = await prisma.umkm.findMany({
        where: {
            validationStatus: { not: "DRAFT" },
            latitude: { not: null },
            longitude: { not: null },
        },
        select: {
            id: true,
            name: true,
            slug: true,
            description: true,
            address: true,
            phone: true,
            latitude: true,
            longitude: true,
            rating: true,
            reviewCount: true,
            category: true,
            images: { orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }] },
            certifications: true,
        },
    });
    return rows.map((row) => ({
        ...row,
        ...displayRatingMetrics(row),
        latitude: Number(row.latitude),
        longitude: Number(row.longitude),
    }));
}

function withUmkmCoverage(
    destination: Destination,
    umkms: UmkmCoverageRow[],
): Destination {
    if (
        destination.latitude == null ||
        destination.longitude == null ||
        umkms.length === 0
    ) {
        return { ...destination, umkms: [] };
    }

    const radiusKm =
        destination.maxReachabilityRadiusKm != null
            ? Number(destination.maxReachabilityRadiusKm)
            : DEFAULT_COVERAGE_RADIUS_KM;
    if (radiusKm <= 0) {
        return { ...destination, umkms: [] };
    }

    return {
        ...destination,
        umkms: umkms
            .map((umkm) => ({
                ...umkm,
                distanceKm: haversineDistance(
                    Number(destination.latitude),
                    Number(destination.longitude),
                    umkm.latitude,
                    umkm.longitude,
                ),
            }))
            .filter((umkm) => umkm.distanceKm <= radiusKm)
            .sort((a, b) => a.distanceKm - b.distanceKm)
            .slice(0, 8),
    };
}

async function attachDestinationCoverage(
    destinations: Destination[],
): Promise<Destination[]> {
    if (destinations.length === 0) return destinations;
    const [accommodations, umkms] = await Promise.all([
        getApprovedAccommodationCoverageRows(),
        getUmkmCoverageRows(),
    ]);
    return destinations.map((destination) =>
        withUmkmCoverage(
            withAccommodationCoverage(destination, accommodations),
            umkms,
        ),
    );
}

/**
 * Resolves which destination ids pass the polygon coverage rule.
 * Returns null when no coverage areas are configured (no filtering).
 */
async function resolveVisibleDestinationIds(
    areaId?: string,
): Promise<string[] | null> {
    const areas = await getAllCoverageAreas();
    const index = await getCoverageIndex();
    if (!index.hasAreas) return null;

    const selectedArea = areaId
        ? (areas.find((area) => area.id === areaId) ?? null)
        : null;
    if (areaId && (!selectedArea || !selectedArea.isActive)) return [];

    const candidates = await prisma.destination.findMany({
        select: { id: true, latitude: true, longitude: true },
    });

    return candidates
        .filter((candidate) => {
            const lng = toCoordinate(candidate.longitude);
            const lat = toCoordinate(candidate.latitude);
            if (lng === null || lat === null) return false;
            if (isPointInInactiveCoverage(lng, lat, index)) return false;
            if (selectedArea) return isPointInArea(lng, lat, selectedArea);
            return isCoveragePointVisible(lng, lat, index);
        })
        .map((candidate) => candidate.id);
}

export async function getPaginatedDestinations(
    params: CursorPaginationParams & {
        categoryId?: string;
        search?: string;
        status?: string;
        minScore?: number;
        sort?: DestinationSort;
        areaId?: string;
        scope?: "admin" | "public";
    },
) {
    const orderBy = getDestinationOrderBy(params.sort);

    const isPublic = params.scope === "public";
    const visibleIds = isPublic
        ? await resolveVisibleDestinationIds(params.areaId)
        : null;

    return withCursorPagination(
        async (take, cursor, skip) => {
            const andConditions: Prisma.DestinationWhereInput[] = [];

            if (visibleIds) {
                andConditions.push({ id: { in: visibleIds } });
            }
            if (isPublic) {
                andConditions.push({ status: { not: "DRAFT" } });
            }

            if (params.minScore != null) {
                andConditions.push({
                    OR: [
                        { validatedScore: { gte: params.minScore } },
                        { validatedScore: null, halalScore: { gte: params.minScore } },
                    ],
                });
            }

            const destinations = await prisma.destination.findMany({
                take,
                skip,
                cursor: cursor ? { id: cursor } : undefined,
                where: {
                    ...(params.categoryId && { categoryId: params.categoryId }),
                    ...(params.areaId && !isPublic && { coverageAreaId: params.areaId }),
                    ...(params.status && {
                        status: params.status as
                            | "PENDING"
                            | "APPROVED"
                            | "REJECTED",
                    }),
                    ...(params.search && {
                        name: { contains: params.search, mode: "insensitive" },
                    }),
                    ...(andConditions.length > 1 && { AND: andConditions }),
                    ...(andConditions.length === 1 && andConditions[0] as Prisma.DestinationWhereInput),
                },
                include: destinationIncludes,
                orderBy,
            });

            return destinations.map(serializeDestination);
        },
        params,
        "Destinations fetched successfully",
    );
}

export async function getDestinations(
    scope?: "admin" | "public",
): Promise<Destination[]> {
    const data = await prisma.destination.findMany({
        include: destinationIncludes,
        orderBy: getDestinationOrderBy("newest"),
    });

    const visible =
        scope === "public"
            ? filterDestinationsByCoverage(data, await getCoverageIndex())
            : data;

    return visible.map(serializeDestination);
}

/**
 * Destinations for the map: no pagination, only coverage-visible rows,
 * annotated and sorted by distance from the visitor.
 */
export async function getNearbyDestinations(params: {
    latitude?: number;
    longitude?: number;
    areaId?: string;
}): Promise<Destination[]> {
    const visibleIds = await resolveVisibleDestinationIds(params.areaId);
    if (visibleIds && visibleIds.length === 0) return [];

    const data = await prisma.destination.findMany({
        where: {
            status: { not: "DRAFT" },
            ...(visibleIds ? { id: { in: visibleIds } } : {}),
        },
        include: destinationIncludes,
        orderBy: getDestinationOrderBy("newest"),
    });

    const serialized = data.map(serializeDestination);
    const withCoverage = await attachDestinationCoverage(serialized);
    if (params.latitude == null || params.longitude == null) {
        return withCoverage;
    }

    return withDistanceFrom(withCoverage, {
        latitude: params.latitude,
        longitude: params.longitude,
    });
}

export async function getDestination(
    idOrSlug: string,
    scope?: "admin" | "public",
): Promise<Destination | null> {
    const isUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
            idOrSlug,
        );

    const data = await prisma.destination.findFirst({
        where: isUuid ? { id: idOrSlug } : { slug: idOrSlug },
        include: destinationIncludes,
    });

    if (!data) return null;

    if (scope === "public" && data.status === "DRAFT") {
        return null;
    }

    if (
        scope === "public" &&
        !isCoordinateVisible(data, await getCoverageIndex())
    ) {
        return null;
    }

    const [destination] = await attachDestinationCoverage([
        serializeDestination(data),
    ]);
    return destination;
}

export async function createDestination(
    values: DestinationFormValues,
    options?: { draft?: boolean },
) {
    const draft = options?.draft === true;
    const { facilities, images, ...data } = values;
    delete data.slug;
    await validateDestinationCategory(data.categoryId);
    const existingSlugs = await prisma.destination.findMany({
        select: { slug: true },
    });
    const slug = makeUniqueSlug(
        slugifyName(data.name),
        new Set(existingSlugs.map((item) => item.slug)),
    );
    const isExifValidationEnabled = draft
        ? false
        : await getExifValidationEnabled();

    const destination = await prisma.$transaction(async (tx) => {
        const facilityIds = facilities?.map((f) => f.facilityId) || [];

        const masterFacilities = await tx.halalFacility.findMany({
            where: { id: { in: facilityIds }, scope: "DESTINATION" },
        });
        if (masterFacilities.length !== new Set(facilityIds).size) {
            throw new Error(
                "Fasilitas yang dipilih bukan fasilitas destinasi yang valid",
            );
        }

        const photoIssues: PhotoValidationIssue[] = [];

        const galleryUrls =
            images?.map((i: DestinationImageInput) => i.imageUrl) ?? [];
        const galleryValidity = isExifValidationEnabled
            ? await buildPhotoValidity(
                  galleryUrls,
                  data.latitude ?? null,
                  data.longitude ?? null,
                  DEFAULT_PHOTO_TOLERANCE_METERS,
                  "destinasi",
              )
            : new Map<string, PhotoValidityFields>();
        collectPhotoIssues(
            photoIssues,
            galleryValidity,
            "Galeri destinasi",
            DEFAULT_PHOTO_TOLERANCE_METERS,
        );

        const evidenceValidity = new Map<string, PhotoValidityFields>();
        for (const f of facilities ?? []) {
            const mf = masterFacilities.find((m) => m.id === f.facilityId);
            const tolerance =
                mf?.photoToleranceMeters ?? DEFAULT_PHOTO_TOLERANCE_METERS;
            const label = mf?.name ?? f.name ?? "fasilitas";
            const map = isExifValidationEnabled
                ? await buildPhotoValidity(
                      f.evidenceUrls ?? [],
                      f.latitude ?? data.latitude ?? null,
                      f.longitude ?? data.longitude ?? null,
                      tolerance,
                      label,
                  )
                : new Map<string, PhotoValidityFields>();
            for (const [url, v] of map) {
                evidenceValidity.set(url, v);
            }
            collectPhotoIssues(photoIssues, map, label, tolerance);
        }

        if (photoIssues.length > 0) {
            throw new PhotoValidationError(photoIssues);
        }

        if (data.latitude != null && data.longitude != null) {
            for (const f of facilities ?? []) {
                if (f.latitude == null || f.longitude == null) continue;
                const mf = masterFacilities.find((m) => m.id === f.facilityId);
                if (!mf) continue;
                const dist = haversineDistance(
                    data.latitude,
                    data.longitude,
                    f.latitude,
                    f.longitude,
                );
                if (dist > mf.maxDistance) {
                    throw new Error(
                        `Fasilitas "${mf.name}" berjarak ${Math.round(dist * 100) / 100} km — melebihi batas maksimal ${mf.maxDistance} km dari destinasi`,
                    );
                }
            }
        }

        const facilityWeights = masterFacilities.map((mf) => ({
            facilityType: mf.facilityType,
            weight: mf.weight ?? 0,
        }));
        const halalScore = calculateHalalScoreFromWeights(facilityWeights);

        const facilityMetrics = new Map<string, FacilityMetrics>();
        for (const f of facilities ?? []) {
            const mf = masterFacilities.find((m) => m.id === f.facilityId);
            facilityMetrics.set(
                f.facilityId,
                await computeFacilityMetrics(
                    data.latitude ?? null,
                    data.longitude ?? null,
                    f.latitude ?? null,
                    f.longitude ?? null,
                    mf?.facilityType ?? null,
                ),
            );
        }

        const destination = await tx.destination.create({
            data: {
                ...data,
                slug,
                description: data.description ?? undefined,
                status: draft ? "DRAFT" : "PENDING",
                halalScore,
                images: {
                    create:
                        images?.map((image: DestinationImageInput, idx: number) => ({
                            imageUrl: image.imageUrl,
                            isPrimary: idx === 0 ? true : ((image.isPrimary as boolean | undefined) ?? false),
                            caption: (image.caption as string | null | undefined) ?? null,
                            ...galleryValidity.get(image.imageUrl),
                        })) || [],
                },
                destinationHalalFacilities: {
                    create:
                        facilities?.map((f) => {
                            const metrics = facilityMetrics.get(f.facilityId);
                            return {
                                facilityId: f.facilityId,
                                name: f.name,
                                latitude: f.latitude,
                                longitude: f.longitude,
                                distanceMeters: metrics?.distanceMeters ?? null,
                                travelMinutes: metrics?.travelMinutes ?? null,
                                travelMode: metrics?.travelMode ?? null,
                                evidences: {
                                    create:
                                        f.evidenceUrls?.map((url) => ({
                                            imageUrl: url,
                                            ...evidenceValidity.get(url),
                                        })) || [],
                                },
                            };
                        }) || [],
                },
            },
            include: destinationIncludes,
        });

        if (!draft) {
            await tx.halalValidation.create({
                data: {
                    destinationId: destination.id,
                    status: "PENDING",
                    ...(halalScore < 50 && { notes: TRIAGE_NOTE }),
                },
            });
        }

        return destination;
    });

    if (!draft) {
        await calculateAndSaveAssessment(destination.id);
    }

    return serializeDestination(destination);
}

export async function updateDestination(
    id: string,
    values: DestinationFormValues,
    options?: { draft?: boolean },
) {
    const draft = options?.draft === true;
    const { facilities, images, ...data } = values;
    delete data.slug;
    await validateDestinationCategory(data.categoryId);
    const isExifValidationEnabled = draft
        ? false
        : await getExifValidationEnabled();

    const destination = await prisma.$transaction(async (tx) => {
        const facilityIds = facilities?.map((f) => f.facilityId) || [];

        const masterFacilities = await tx.halalFacility.findMany({
            where: { id: { in: facilityIds }, scope: "DESTINATION" },
        });
        if (masterFacilities.length !== new Set(facilityIds).size) {
            throw new Error(
                "Fasilitas yang dipilih bukan fasilitas destinasi yang valid",
            );
        }

        const photoIssues: PhotoValidationIssue[] = [];

        const galleryUrls =
            images?.map((i: DestinationImageInput) => i.imageUrl) ?? [];
        const galleryValidity = isExifValidationEnabled
            ? await buildPhotoValidity(
                  galleryUrls,
                  data.latitude ?? null,
                  data.longitude ?? null,
                  DEFAULT_PHOTO_TOLERANCE_METERS,
                  "destinasi",
              )
            : new Map<string, PhotoValidityFields>();
        collectPhotoIssues(
            photoIssues,
            galleryValidity,
            "Galeri destinasi",
            DEFAULT_PHOTO_TOLERANCE_METERS,
        );

        const evidenceValidity = new Map<string, PhotoValidityFields>();
        for (const f of facilities ?? []) {
            const mf = masterFacilities.find((m) => m.id === f.facilityId);
            const tolerance =
                mf?.photoToleranceMeters ?? DEFAULT_PHOTO_TOLERANCE_METERS;
            const label = mf?.name ?? f.name ?? "fasilitas";
            const map = isExifValidationEnabled
                ? await buildPhotoValidity(
                      f.evidenceUrls ?? [],
                      f.latitude ?? data.latitude ?? null,
                      f.longitude ?? data.longitude ?? null,
                      tolerance,
                      label,
                  )
                : new Map<string, PhotoValidityFields>();
            for (const [url, v] of map) {
                evidenceValidity.set(url, v);
            }
            collectPhotoIssues(photoIssues, map, label, tolerance);
        }

        if (photoIssues.length > 0) {
            throw new PhotoValidationError(photoIssues);
        }

        if (data.latitude != null && data.longitude != null) {
            for (const f of facilities ?? []) {
                if (f.latitude == null || f.longitude == null) continue;
                const mf = masterFacilities.find((m) => m.id === f.facilityId);
                if (!mf) continue;
                const dist = haversineDistance(
                    data.latitude,
                    data.longitude,
                    f.latitude,
                    f.longitude,
                );
                if (dist > mf.maxDistance) {
                    throw new Error(
                        `Fasilitas "${mf.name}" berjarak ${Math.round(dist * 100) / 100} km — melebihi batas maksimal ${mf.maxDistance} km dari destinasi`,
                    );
                }
            }
        }

        const facilityWeights = masterFacilities.map((mf) => ({
            facilityType: mf.facilityType,
            weight: mf.weight ?? 0,
        }));
        const halalScore = calculateHalalScoreFromWeights(facilityWeights);

        const facilityMetrics = new Map<string, FacilityMetrics>();
        for (const f of facilities ?? []) {
            const mf = masterFacilities.find((m) => m.id === f.facilityId);
            facilityMetrics.set(
                f.facilityId,
                await computeFacilityMetrics(
                    data.latitude ?? null,
                    data.longitude ?? null,
                    f.latitude ?? null,
                    f.longitude ?? null,
                    mf?.facilityType ?? null,
                ),
            );
        }

        await tx.destinationHalalFacility.deleteMany({
            where: { destinationId: id },
        });

        const destination = await tx.destination.update({
            where: { id },
            data: {
                ...data,
                description: data.description ?? undefined,
                status: draft ? "DRAFT" : "PENDING",
                halalScore,
                destinationHalalFacilities: {
                    create:
                        facilities?.map((f) => {
                            const metrics = facilityMetrics.get(f.facilityId);
                            return {
                                facilityId: f.facilityId,
                                name: f.name,
                                latitude: f.latitude,
                                longitude: f.longitude,
                                distanceMeters: metrics?.distanceMeters ?? null,
                                travelMinutes: metrics?.travelMinutes ?? null,
                                travelMode: metrics?.travelMode ?? null,
                                evidences: {
                                    create:
                                        f.evidenceUrls?.map((url) => ({
                                            imageUrl: url,
                                            ...evidenceValidity.get(url),
                                        })) || [],
                                },
                            };
                        }) || [],
                },
                images: {
                    deleteMany: {},
                    create:
                        images?.map((image: DestinationImageInput, idx: number) => ({
                            imageUrl: image.imageUrl,
                            isPrimary: idx === 0 ? true : ((image.isPrimary as boolean | undefined) ?? false),
                            caption: (image.caption as string | null | undefined) ?? null,
                            ...galleryValidity.get(image.imageUrl),
                        })) || [],
                },
            },
            include: destinationIncludes,
        });

        if (!draft) {
            const existingValidation = await tx.halalValidation.findFirst({
                where: { destinationId: id, status: "PENDING" },
            });

            if (!existingValidation) {
                await tx.halalValidation.create({
                    data: {
                        destinationId: id,
                        status: "PENDING",
                    },
                });
            }
        }

        return destination;
    });

    if (!draft) {
        await calculateAndSaveAssessment(id);
    }

    return serializeDestination(destination);
}

export async function deleteDestination(id: string) {
    const destination = await prisma.destination.findUnique({
        where: { id },
        select: { slug: true },
    });

    return await prisma.$transaction(async (tx) => {
        await deleteReportsForTarget(tx, "DESTINATION", [
            id,
            destination?.slug ?? "",
        ]);
        return tx.destination.delete({
            where: { id },
        });
    });
}
