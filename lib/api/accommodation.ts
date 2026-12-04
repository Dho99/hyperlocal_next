import { api } from "@/lib/axios";
import type { Accommodation, AccommodationFormValues } from "@/types/accommodation";

export async function getAccommodations() {
    const response = await api.get<{ data: Accommodation[] }>("/accommodations");
    return response.data.data;
}

export async function getAccommodation(id: string) {
    const response = await api.get<{ data: Accommodation }>(`/accommodations/${id}`);
    return response.data.data;
}

export async function createAccommodation(
    payload: AccommodationFormValues,
    options?: { draft?: boolean },
) {
    const response = await api.post("/accommodations", payload, {
        params: options?.draft ? { draft: true } : undefined,
    });
    return response.data.data;
}

export async function updateAccommodation(
    id: string,
    payload: AccommodationFormValues,
    options?: { draft?: boolean },
) {
    const response = await api.patch(`/accommodations/${id}`, payload, {
        params: options?.draft ? { draft: true } : undefined,
    });
    return response.data.data;
}

export async function deleteAccommodation(id: string) {
    const response = await api.delete(`/accommodations/${id}`);
    return response.data;
}
