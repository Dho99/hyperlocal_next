import type { FacilityScope } from "@/lib/config/facility-scopes";

export interface Facility {
    id: string;
    scope: FacilityScope;
    name: string;
    description: string | null;
    facilityType: string | null;
    weight: number | null;
    maxDistance: number;
    photoToleranceMeters: number;
    createdAt: Date;
    updatedAt: Date;
}

export type CreateFacilityInput = Omit<Facility, "id" | "createdAt" | "updatedAt">;
export type UpdateFacilityInput = Partial<CreateFacilityInput>;
