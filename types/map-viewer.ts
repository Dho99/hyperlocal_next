export interface MapFacility {
    id: string;
    name: string;
    type: string;
    latitude: number;
    longitude: number;
}

export interface MapNearbyPoint {
    id: string;
    name: string;
    slug: string;
    latitude: number;
    longitude: number;
    distanceKm: number;
    category?: string | null;
}

export interface MapDestination {
    id: string;
    name: string;
    latitude: number;
    longitude: number;
    facilities: MapFacility[];
    umkms?: MapNearbyPoint[];
    accommodations?: MapNearbyPoint[];
}

export interface DashboardMapDestination {
    id: string;
    name: string;
    slug: string;
    category?: string;
    status?: string;
    latitude: number;
    longitude: number;
    image?: string | null;
}
