"use client";

import { useEffect, useMemo } from "react";
import {
    MapContainer,
    Marker,
    Popup,
    useMap,
} from "react-leaflet";
import { ThemeTileLayer } from "@/components/maps/theme-tile-layer";
import L from "leaflet";
import { fixLeafletIcons } from "@/lib/maps/leaflet-fix";
import {
    DEFAULT_ZOOM,
} from "@/lib/maps/geo-utils";
import type { MapDestination } from "@/types/map-viewer";

fixLeafletIcons();

const DESTINATION_ICON = L.divIcon({
    className: "",
    html: `<div style="
        width: 40px; height: 40px;
        background: #F59E0B;
        border: 3px solid white;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 18px;
        font-weight: bold;
        color: white;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    ">★</div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -22],
});

const FACILITY_ICON = L.divIcon({
    className: "",
    html: `<div style="
        width: 28px; height: 28px;
        background: #3B82F6;
        border: 2px solid white;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 12px;
        color: white;
        box-shadow: 0 2px 6px rgba(0,0,0,0.25);
    ">F</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -16],
});

const UMKM_ICON = L.divIcon({
    className: "",
    html: `<div style="
        width: 28px; height: 28px;
        background: #047857;
        border: 2px solid white;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 12px;
        color: white;
        box-shadow: 0 2px 6px rgba(0,0,0,0.25);
    ">U</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -16],
});

const ACCOMMODATION_ICON = L.divIcon({
    className: "",
    html: `<div style="
        width: 28px; height: 28px;
        background: #7C3AED;
        border: 2px solid white;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 12px;
        color: white;
        box-shadow: 0 2px 6px rgba(0,0,0,0.25);
    ">H</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -16],
});

function FitBoundsControl({
    destination,
}: {
    destination: MapDestination;
}) {
    const map = useMap();

    useEffect(() => {
        const points: [number, number][] = [
            [destination.latitude, destination.longitude],
            ...destination.facilities.map(
                (f) => [f.latitude, f.longitude] as [number, number],
            ),
            ...(destination.umkms ?? []).map(
                (u) => [u.latitude, u.longitude] as [number, number],
            ),
            ...(destination.accommodations ?? []).map(
                (a) => [a.latitude, a.longitude] as [number, number],
            ),
        ];

        if (points.length > 0) {
            const bounds = L.latLngBounds(points);
            map.fitBounds(bounds, { padding: [50, 50] });
        }
    }, [map, destination]);

    return null;
}

interface DestinationContextMapClientProps {
    destination: MapDestination;
    className?: string;
}

export default function DestinationContextMapClient({
    destination,
    className,
}: DestinationContextMapClientProps) {
    const mapCenter: [number, number] = useMemo(
        () => [destination.latitude, destination.longitude],
        [destination.latitude, destination.longitude],
    );

    return (
        <div
            className={
                className ||
                "h-[400px] w-full rounded-xl overflow-hidden border shadow-sm"
            }
        >
            <MapContainer
                center={mapCenter}
                zoom={DEFAULT_ZOOM}
                scrollWheelZoom={false}
                className="h-full w-full"
            >
                <ThemeTileLayer />

                <FitBoundsControl destination={destination} />

                <Marker
                    position={[destination.latitude, destination.longitude]}
                    icon={DESTINATION_ICON}
                >
                    <Popup>
                        <div className="p-1">
                            <p className="font-bold text-sm m-0">
                                {destination.name}
                            </p>
                            <p className="text-xs text-muted-foreground m-0 mt-1">
                                Destinasi Wisata
                            </p>
                            <p className="text-[10px] text-muted-foreground m-0 mt-1 font-mono">
                                {destination.latitude.toFixed(6)},{" "}
                                {destination.longitude.toFixed(6)}
                            </p>
                        </div>
                    </Popup>
                </Marker>

                {destination.facilities.map((facility) => (
                    <Marker
                        key={facility.id}
                        position={[facility.latitude, facility.longitude]}
                        icon={FACILITY_ICON}
                    >
                        <Popup>
                            <div className="p-1">
                                <p className="font-bold text-sm m-0">
                                    {facility.name}
                                </p>
                                <p className="text-xs text-muted-foreground m-0 mt-1 capitalize">
                                    {facility.type.replace(/_/g, " ").toLowerCase()}
                                </p>
                                <p className="text-[10px] text-muted-foreground m-0 mt-1">
                                    Tersambung dengan {destination.name}
                                </p>
                                <p className="text-[10px] text-muted-foreground m-0 mt-1 font-mono">
                                    {facility.latitude.toFixed(6)},{" "}
                                    {facility.longitude.toFixed(6)}
                                </p>
                            </div>
                        </Popup>
                    </Marker>
                ))}

                {(destination.umkms ?? []).map((umkm) => (
                    <Marker
                        key={`umkm-${umkm.id}`}
                        position={[umkm.latitude, umkm.longitude]}
                        icon={UMKM_ICON}
                    >
                        <Popup>
                            <div className="p-1">
                                <p className="font-bold text-sm m-0">
                                    {umkm.name}
                                </p>
                                <p className="text-xs text-muted-foreground m-0 mt-1">
                                    UMKM · {umkm.distanceKm.toFixed(1)} km
                                </p>
                                <p className="text-[10px] text-muted-foreground m-0 mt-1">
                                    Tersambung dengan {destination.name}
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

                {(destination.accommodations ?? []).map((accommodation) => (
                    <Marker
                        key={`accommodation-${accommodation.id}`}
                        position={[
                            accommodation.latitude,
                            accommodation.longitude,
                        ]}
                        icon={ACCOMMODATION_ICON}
                    >
                        <Popup>
                            <div className="p-1">
                                <p className="font-bold text-sm m-0">
                                    {accommodation.name}
                                </p>
                                <p className="text-xs text-muted-foreground m-0 mt-1">
                                    Penginapan ·{" "}
                                    {accommodation.distanceKm.toFixed(1)} km
                                </p>
                                <p className="text-[10px] text-muted-foreground m-0 mt-1">
                                    Tersambung dengan {destination.name}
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
            </MapContainer>
        </div>
    );
}
