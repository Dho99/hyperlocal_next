"use client";

import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import {
    MapContainer,
    Marker,
    Popup,
    Circle,
    GeoJSON,
    useMap,
} from "react-leaflet";
import { ThemeTileLayer } from "@/components/maps/theme-tile-layer";
import L from "leaflet";
import { toast } from "sonner";
import { fixLeafletIcons } from "@/lib/maps/leaflet-fix";
import { DEFAULT_CENTER, DEFAULT_ZOOM } from "@/lib/maps/geo-utils";
import {
    getGeoJsonBounds,
    toCoverageFeatureCollection,
    type BoundsLiteral,
} from "@/lib/maps/coverage-bounds";
import { useActiveCoverageAreas } from "@/hooks/use-active-coverage-areas";
import {
    createPinSvg,
    MAP_ENTITY_COLORS,
} from "@/lib/config/map-categories";
import { haversineDistance } from "@/lib/utils/haversine-distance";
import type {
    Destination,
    DestinationHalalFacility,
} from "@/types/destination";
import PetaSidebar from "./peta-sidebar";
import UserLocationMarker from "./user-location-marker";
import FacilityRoutePolyline, {
    type OsrmRouteInfo,
} from "./facility-route-polyline";
import type { UserLocation } from "./peta-types";
import {
    ChevronLeft,
    ChevronRight,
    Clock,
    Navigation,
    Route,
} from "lucide-react";

fixLeafletIcons();

function MapController({
    center,
    zoom,
    enabled = true,
}: {
    center: [number, number];
    zoom: number;
    enabled?: boolean;
}) {
    const map = useMap();
    useEffect(() => {
        if (enabled) map.setView(center, zoom);
    }, [map, center, zoom, enabled]);
    return null;
}

function MapBoundsController({
    bounds,
    destinations,
    fitMarkers,
}: {
    bounds: BoundsLiteral | null;
    destinations: Destination[];
    fitMarkers: boolean;
}) {
    const map = useMap();
    const pointsKey = useMemo(
        () =>
            destinations
                .filter((d) => d.latitude != null && d.longitude != null)
                .map((d) => `${d.latitude},${d.longitude}`)
                .join("|"),
        [destinations],
    );

    useEffect(() => {
        if (bounds) {
            const target = L.latLngBounds(
                [bounds.south, bounds.west],
                [bounds.north, bounds.east],
            );
            if (target.isValid()) {
                map.fitBounds(target, { padding: [50, 50], maxZoom: 14 });
            }
            return;
        }

        if (!fitMarkers || !pointsKey) return;
        const points = pointsKey
            .split("|")
            .map((pair) => pair.split(",").map(Number) as [number, number]);
        const target = L.latLngBounds(points);
        if (target.isValid()) {
            map.fitBounds(target, { padding: [50, 50], maxZoom: 14 });
        }
    }, [map, bounds, pointsKey, fitMarkers]);

    return null;
}

function MapResizer({ isOpen }: { isOpen: boolean }) {
    const map = useMap();
    useEffect(() => {
        const timer = setTimeout(() => map.invalidateSize(), 300);
        return () => clearTimeout(timer);
    }, [map, isOpen]);
    return null;
}

function RadiusBoundsController({
    latitude,
    longitude,
    radiusKm,
}: {
    latitude: number;
    longitude: number;
    radiusKm: number;
}) {
    const map = useMap();

    useEffect(() => {
        const bounds = L.latLng(latitude, longitude).toBounds(
            Math.max(radiusKm, 1) * 2000,
        );
        if (bounds.isValid()) {
            map.fitBounds(bounds, { padding: [24, 24], maxZoom: 14 });
        }
    }, [map, latitude, longitude, radiusKm]);

    return null;
}

export default function PetaMapClient() {
    const [destinations, setDestinations] = useState<Destination[]>([]);
    const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
    const [radius, setRadius] = useState(5);
    const [searchQuery, setSearchQuery] = useState("");
    const [activeCategory, setActiveCategory] = useState<string | null>(null);
    const [selectedDestination, setSelectedDestination] =
        useState<Destination | null>(null);
    const [selectedFacilityId, setSelectedFacilityId] = useState<string | null>(
        null,
    );
    const [routeInfo, setRouteInfo] = useState<OsrmRouteInfo | null>(null);
    const [locationDenied, setLocationDenied] = useState(false);
    const [locating, setLocating] = useState(false);
    const [loading, setLoading] = useState(false);
    const [selectedAreaId, setSelectedAreaId] = useState<string | null>(null);
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const requestedLocation = useRef(false);

    const { areas: coverageAreas, bounds: activeAreaBounds } =
        useActiveCoverageAreas();

    useEffect(() => {
        fixLeafletIcons();
    }, []);

    const selectedArea = useMemo(
        () => coverageAreas.find((area) => area.id === selectedAreaId) ?? null,
        [coverageAreas, selectedAreaId],
    );

    const selectedAreaBounds = useMemo(
        () =>
            selectedArea ? getGeoJsonBounds(selectedArea.geoJsonData) : null,
        [selectedArea],
    );

    const coverageFeatures = useMemo(
        () => toCoverageFeatureCollection(coverageAreas),
        [coverageAreas],
    );

    const activeAreaId = selectedArea?.id ?? null;

    const handleLocateMe = useCallback(() => {
        if (!navigator.geolocation) {
            toast.error("Geolokasi tidak didukung browser ini");
            setLocationDenied(true);
            setLocating(false);
            return;
        }

        setLocating(true);
        setLocationDenied(false);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setUserLocation({
                    lat: pos.coords.latitude,
                    lng: pos.coords.longitude,
                });
                setLocationDenied(false);
                setLocating(false);
                toast.success("Lokasi ditemukan");
            },
            () => {
                setUserLocation(null);
                setDestinations([]);
                setLoading(false);
                setLocationDenied(true);
                setLocating(false);
                toast.error(
                    "Akses lokasi diperlukan untuk menampilkan destinasi di sekitar",
                );
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
        );
    }, []);

    useEffect(() => {
        if (requestedLocation.current) return;
        requestedLocation.current = true;
        handleLocateMe();
    }, [handleLocateMe]);

    useEffect(() => {
        let cancelled = false;
        async function fetchMapDestinations() {
            setLoading(true);
            try {
                const params = new URLSearchParams();
                if (activeAreaId) params.set("areaId", activeAreaId);

                const query = params.toString();
                const res = await fetch(
                    `/api/destinations/nearby${query ? `?${query}` : ""}`,
                );
                const json = await res.json();
                if (!res.ok) {
                    throw new Error(
                        json.error ?? "Gagal memuat destinasi",
                    );
                }

                if (!cancelled) {
                    const data = Array.isArray(json.data) ? json.data : [];
                    setDestinations(data as Destination[]);
                }
            } catch {
                if (!cancelled) {
                    setDestinations([]);
                    toast.error("Gagal memuat destinasi");
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        void fetchMapDestinations();
        return () => {
            cancelled = true;
        };
    }, [activeAreaId]);

    const filteredDestinations = useMemo(() => {
        let result = destinations.filter(
            (d) => d.latitude != null && d.longitude != null,
        );

        if (userLocation) {
            result = result.filter(
                (d) =>
                    haversineDistance(
                        userLocation.lat,
                        userLocation.lng,
                        Number(d.latitude),
                        Number(d.longitude),
                    ) <= radius,
            );
        }

        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            result = result.filter((d) => d.name.toLowerCase().includes(q));
        }

        if (activeCategory) {
            result = result.filter((d) => d.category?.name === activeCategory);
        }

        if (userLocation) {
            result = [...result].sort(
                (a, b) =>
                    haversineDistance(
                        userLocation.lat,
                        userLocation.lng,
                        Number(a.latitude),
                        Number(a.longitude),
                    ) -
                    haversineDistance(
                        userLocation.lat,
                        userLocation.lng,
                        Number(b.latitude),
                        Number(b.longitude),
                    ),
            );
        }

        return result;
    }, [destinations, userLocation, radius, searchQuery, activeCategory]);

    const nearbyUmkms = useMemo(() => {
        const map = new Map<
            string,
            { id: string; name: string; slug: string; latitude: number; longitude: number }
        >();
        for (const destination of filteredDestinations) {
            for (const umkm of destination.umkms ?? []) {
                if (umkm.latitude == null || umkm.longitude == null) continue;
                map.set(umkm.id, {
                    id: umkm.id,
                    name: umkm.name,
                    slug: umkm.slug,
                    latitude: Number(umkm.latitude),
                    longitude: Number(umkm.longitude),
                });
            }
        }
        return [...map.values()];
    }, [filteredDestinations]);

    const nearbyAccommodations = useMemo(() => {
        const map = new Map<
            string,
            { id: string; name: string; slug: string; latitude: number; longitude: number }
        >();
        for (const destination of filteredDestinations) {
            for (const accommodation of destination.accommodations ?? []) {
                if (
                    accommodation.latitude == null ||
                    accommodation.longitude == null
                ) {
                    continue;
                }
                map.set(accommodation.id, {
                    id: accommodation.id,
                    name: accommodation.name,
                    slug: accommodation.slug,
                    latitude: Number(accommodation.latitude),
                    longitude: Number(accommodation.longitude),
                });
            }
        }
        return [...map.values()];
    }, [filteredDestinations]);

    const mapCenter: [number, number] = userLocation
        ? [userLocation.lat, userLocation.lng]
        : DEFAULT_CENTER;

    const handleAreaChange = useCallback((areaId: string | null) => {
        setSelectedAreaId(areaId);
        setSelectedDestination(null);
        setSelectedFacilityId(null);
        setRouteInfo(null);
    }, []);

    const selectedFacilities: DestinationHalalFacility[] = useMemo(
        () => selectedDestination?.destinationHalalFacilities ?? [],
        [selectedDestination],
    );
    const selectedFacility = useMemo(
        () =>
            selectedFacilities.find(
                (facility) => facility.id === selectedFacilityId,
            ) ?? null,
        [selectedFacilities, selectedFacilityId],
    );
    const handleRouteInfo = useCallback((info: OsrmRouteInfo | null) => {
        setRouteInfo(info);
    }, []);

    if (loading) {
        return (
            <div className="flex h-[calc(100dvh-4rem)] items-center justify-center bg-muted">
                <p className="text-sm text-muted-foreground">Memuat peta...</p>
            </div>
        );
    }

    return (
        <div className="flex h-[calc(100dvh-4rem)] overflow-hidden w-full relative">
            <PetaSidebar
                destinations={filteredDestinations}
                userLocation={userLocation}
                radius={radius}
                searchQuery={searchQuery}
                activeCategory={activeCategory}
                selectedDestination={selectedDestination}
                selectedFacilityId={selectedFacilityId}
                locationDenied={locationDenied}
                locating={locating}
                coverageAreas={coverageAreas}
                selectedAreaId={activeAreaId}
                isSidebarOpen={isSidebarOpen}
                onRadiusChange={setRadius}
                onSearchChange={setSearchQuery}
                onCategoryChange={setActiveCategory}
                onDestinationSelect={(d) => {
                    setSelectedDestination(d);
                    setSelectedFacilityId(null);
                    setRouteInfo(null);
                    if (d && d.latitude != null && d.longitude != null) {
                        setRadius((prev) => prev);
                    }
                }}
                onFacilitySelect={(facilityId) => {
                    setSelectedFacilityId(facilityId);
                    setRouteInfo(null);
                }}
                onLocateMe={handleLocateMe}
                onAreaChange={handleAreaChange}
            />

            <button
                type="button"
                onClick={() => setIsSidebarOpen((prev) => !prev)}
                className="absolute top-1/2 -translate-y-1/2 z-20 -ml-4 rounded-full bg-card border border-border shadow-md p-1.5 hover:bg-muted transition-all duration-300"
                style={{ left: isSidebarOpen ? "420px" : "40px" }}
            >
                {isSidebarOpen ? (
                    <ChevronLeft className="size-8 text-muted-foreground" />
                ) : (
                    <ChevronRight className="size-8 text-muted-foreground" />
                )}
            </button>

            <main className="relative flex-1 w-full transition-all duration-300">
                {selectedDestination && selectedFacility && (
                    <div className="absolute left-1/2 top-4 z-[500] w-[min(92%,430px)] -translate-x-1/2 rounded-2xl border border-white/60 bg-card/95 p-4 shadow-xl backdrop-blur-md">
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                                    <Route className="size-4" />
                                    {routeInfo ? "Rute OSRM" : "Memuat rute"}
                                </div>
                                <p className="font-semibold text-foreground">
                                    {selectedFacility.name ??
                                        selectedFacility.facility?.name ??
                                        "Fasilitas"}
                                </p>
                            </div>
                            {routeInfo && (
                                <div className="flex shrink-0 gap-3 text-sm">
                                    <span className="flex items-center gap-1 font-medium">
                                        <Navigation className="size-4 text-emerald-600" />
                                        {routeInfo.distanceMeters >= 1000
                                            ? `${(routeInfo.distanceMeters / 1000).toFixed(1)} km`
                                            : `${routeInfo.distanceMeters} m`}
                                    </span>
                                    <span className="flex items-center gap-1 font-medium">
                                        <Clock className="size-4 text-emerald-600" />
                                        {routeInfo.durationMinutes} mnt
                                    </span>
                                </div>
                            )}
                        </div>
                        <a
                            href={`https://www.google.com/maps/dir/?api=1&origin=${selectedDestination.latitude},${selectedDestination.longitude}&destination=${selectedFacility.latitude},${selectedFacility.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
                        >
                            <Navigation className="size-4" />
                            Mulai Navigasi
                        </a>
                    </div>
                )}
                <MapContainer
                    center={mapCenter}
                    zoom={DEFAULT_ZOOM}
                    scrollWheelZoom={true}
                    className="h-full w-full"
                >
                    <ThemeTileLayer />

                    <MapController
                        center={mapCenter}
                        zoom={DEFAULT_ZOOM}
                        enabled={!userLocation}
                    />

                    <MapBoundsController
                        bounds={
                            userLocation
                                ? null
                                : (selectedAreaBounds ?? activeAreaBounds)
                        }
                        destinations={filteredDestinations}
                        fitMarkers={!userLocation}
                    />
                    {userLocation && (
                        <RadiusBoundsController
                            latitude={userLocation.lat}
                            longitude={userLocation.lng}
                            radiusKm={radius}
                        />
                    )}
                    <MapResizer isOpen={isSidebarOpen} />

                    {coverageFeatures && (
                        <GeoJSON
                            key={`${activeAreaId ?? "all"}-${coverageFeatures.features.length}`}
                            data={
                                coverageFeatures as unknown as GeoJSON.GeoJsonObject
                            }
                            style={(feature) => {
                                const properties = feature?.properties as
                                    | { id?: string; colorHex?: string }
                                    | undefined;
                                const isSelected =
                                    properties?.id === activeAreaId;
                                const color =
                                    properties?.colorHex || "#047857";
                                return {
                                    color,
                                    weight: isSelected ? 3 : 1.5,
                                    fillColor: color,
                                    fillOpacity: isSelected ? 0.25 : 0.1,
                                };
                            }}
                        />
                    )}

                    {userLocation && (
                        <>
                            <UserLocationMarker location={userLocation} />
                            <Circle
                                center={[userLocation.lat, userLocation.lng]}
                                radius={radius * 1000}
                                pathOptions={{
                                    color: "#047857",
                                    fillColor: "#d1fae5",
                                    fillOpacity: 0.15,
                                    weight: 2,
                                    dashArray: "4, 4",
                                }}
                            />
                        </>
                    )}

                    {filteredDestinations.map((d) => {
                        if (d.latitude == null || d.longitude == null)
                            return null;
                        const icon = L.divIcon({
                            className: "",
                            html: createPinSvg(
                                MAP_ENTITY_COLORS.DESTINATION,
                            ),
                            iconSize: [28, 42],
                            iconAnchor: [14, 42],
                            popupAnchor: [0, -44],
                        });
                        const isSelected = selectedDestination?.id === d.id;
                        return (
                            <Marker
                                key={d.id}
                                position={[d.latitude, d.longitude]}
                                icon={
                                    isSelected
                                        ? L.divIcon({
                                              className: "",
                                              html: createPinSvg(
                                                  MAP_ENTITY_COLORS.DESTINATION_SELECTED,
                                              ),
                                              iconSize: [36, 54],
                                              iconAnchor: [18, 54],
                                              popupAnchor: [0, -56],
                                          })
                                        : icon
                                }
                                eventHandlers={{
                                    click: () => {
                                        setSelectedDestination(d);
                                        setSelectedFacilityId(null);
                                        setRouteInfo(null);
                                    },
                                }}
                            >
                                <Popup>
                                    <div className="p-1">
                                        <p className="m-0 text-sm font-bold text-foreground">
                                            {d.name}
                                        </p>
                                        <p className="m-0 mt-0.5 text-xs text-muted-foreground">
                                            Destinasi
                                            {d.category?.name
                                                ? ` · ${d.category.name}`
                                                : ""}
                                        </p>
                                    </div>
                                </Popup>
                            </Marker>
                        );
                    })}

                    {nearbyUmkms.map((umkm) => (
                        <Marker
                            key={`map-umkm-${umkm.id}`}
                            position={[umkm.latitude, umkm.longitude]}
                            icon={L.divIcon({
                                className: "",
                                html: createPinSvg(
                                    MAP_ENTITY_COLORS.UMKM,
                                ),
                                iconSize: [22, 34],
                                iconAnchor: [11, 34],
                                popupAnchor: [0, -36],
                            })}
                        >
                            <Popup>
                                <div className="p-1">
                                    <p className="m-0 text-sm font-bold text-foreground">
                                        {umkm.name}
                                    </p>
                                    <p className="m-0 mt-0.5 text-xs text-muted-foreground">
                                        UMKM
                                    </p>
                                    <a
                                        href={`/umkm/${umkm.slug}`}
                                        className="mt-1 inline-block text-xs font-semibold text-emerald-700"
                                    >
                                        Lihat UMKM
                                    </a>
                                </div>
                            </Popup>
                        </Marker>
                    ))}

                    {nearbyAccommodations.map((accommodation) => (
                        <Marker
                            key={`map-accommodation-${accommodation.id}`}
                            position={[
                                accommodation.latitude,
                                accommodation.longitude,
                            ]}
                            icon={L.divIcon({
                                className: "",
                                html: createPinSvg(
                                    MAP_ENTITY_COLORS.ACCOMMODATION,
                                ),
                                iconSize: [22, 34],
                                iconAnchor: [11, 34],
                                popupAnchor: [0, -36],
                            })}
                        >
                            <Popup>
                                <div className="p-1">
                                    <p className="m-0 text-sm font-bold text-foreground">
                                        {accommodation.name}
                                    </p>
                                    <p className="m-0 mt-0.5 text-xs text-muted-foreground">
                                        Penginapan
                                    </p>
                                    <a
                                        href={`/penginapan/${accommodation.slug}`}
                                        className="mt-1 inline-block text-xs font-semibold text-violet-700"
                                    >
                                        Lihat Penginapan
                                    </a>
                                </div>
                            </Popup>
                        </Marker>
                    ))}

                    {selectedDestination &&
                        selectedDestination.latitude != null &&
                        selectedDestination.longitude != null &&
                        (() => {
                            const destLat = selectedDestination.latitude;
                            const destLng = selectedDestination.longitude;
                            return selectedFacilities.map((dhf) => {
                                if (
                                    dhf.latitude == null ||
                                    dhf.longitude == null
                                )
                                    return null;
                                const facilityIcon = L.divIcon({
                                    className: "",
                                    html: `<div style="
                                        width:22px;height:22px;border-radius:50%;
                                        background:#3B82F6;border:2px solid white;
                                        box-shadow:0 2px 6px rgba(0,0,0,0.25);
                                    "></div>`,
                                    iconSize: [22, 22],
                                    iconAnchor: [11, 11],
                                });
                                return (
                                    <Marker
                                        key={dhf.id}
                                        position={[dhf.latitude, dhf.longitude]}
                                        icon={facilityIcon}
                                        eventHandlers={{
                                            click: () => {
                                                setSelectedFacilityId(dhf.id);
                                                setRouteInfo(null);
                                            },
                                        }}
                                    >
                                        <Popup>
                                            <div className="p-1">
                                                <p className="m-0 text-sm font-bold text-foreground">
                                                    {dhf.facility?.name ??
                                                        "Fasilitas"}
                                                </p>
                                                {dhf.facility?.facilityType && (
                                                    <p className="m-0 mt-0.5 text-xs text-muted-foreground capitalize">
                                                        {dhf.facility.facilityType.replace(
                                                            /_/g,
                                                            " ",
                                                        )}
                                                    </p>
                                                )}
                                            </div>
                                        </Popup>
                                        {selectedFacilityId === dhf.id && (
                                            <FacilityRoutePolyline
                                                from={[destLat, destLng]}
                                                to={[
                                                    dhf.latitude,
                                                    dhf.longitude,
                                                ]}
                                                travelMode={dhf.travelMode}
                                                onRouteInfo={handleRouteInfo}
                                            />
                                        )}
                                    </Marker>
                                );
                            });
                        })()}
                </MapContainer>

                <div className="absolute bottom-4 left-4 z-[500] rounded-xl border border-border/70 bg-card/95 px-3 py-2 text-[11px] shadow-lg backdrop-blur-md">
                    <p className="font-semibold text-foreground">Titik peta</p>
                    <div className="mt-1 space-y-1 text-muted-foreground">
                        <p>
                            <span
                                className="mr-1 inline-block size-2 rounded-full"
                                style={{
                                    backgroundColor: MAP_ENTITY_COLORS.UMKM,
                                }}
                            />
                            UMKM {nearbyUmkms.length}
                        </p>
                        <p>
                            <span
                                className="mr-1 inline-block size-2 rounded-full"
                                style={{
                                    backgroundColor:
                                        MAP_ENTITY_COLORS.ACCOMMODATION,
                                }}
                            />
                            Penginapan {nearbyAccommodations.length}
                        </p>
                        <p>
                            <span
                                className="mr-1 inline-block size-2 rounded-full"
                                style={{
                                    backgroundColor:
                                        MAP_ENTITY_COLORS.DESTINATION,
                                }}
                            />
                            Destinasi {filteredDestinations.length}
                        </p>
                    </div>
                </div>

                {coverageAreas.length > 0 && (
                    <div className="absolute right-4 top-4 z-[500] max-w-[230px] rounded-xl border border-border/70 bg-card/95 p-3 text-xs shadow-lg backdrop-blur-md">
                        <p className="font-semibold text-foreground">
                            Area cakupan data
                        </p>
                        <div className="mt-2 space-y-1.5">
                            {coverageAreas.map((area) => (
                                <div
                                    key={area.id}
                                    className="flex items-center gap-2"
                                >
                                    <span
                                        className="size-2.5 shrink-0 rounded-sm border"
                                        style={{
                                            backgroundColor:
                                                area.colorHex || "#047857",
                                            borderColor:
                                                area.colorHex || "#047857",
                                        }}
                                    />
                                    <span className="text-muted-foreground">
                                        {area.name}
                                    </span>
                                </div>
                            ))}
                        </div>
                        <p className="mt-2 border-t border-border/60 pt-2 text-[10px] leading-4 text-muted-foreground">
                            Warna menunjukkan batas wilayah data, bukan status
                            bahaya.
                        </p>
                    </div>
                )}
            </main>
        </div>
    );
}
