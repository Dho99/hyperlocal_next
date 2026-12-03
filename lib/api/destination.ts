import { api } from "@/lib/axios";
import type { Destination, DestinationFormValues } from "@/types/destination";

export async function getDestinations() {
  const response = await api.get<{ data: Destination[] }>("/destinations");
  return response.data.data;
}

/** Load lightweight destination options for relation pickers. */
export async function getDestinationOptions() {
  const response = await api.get<{
    data: Pick<Destination, "id" | "name" | "slug">[];
  }>("/destinations/options");
  return response.data.data;
}

export async function getDestination(id: string) {
  const response = await api.get<{ data: Destination }>(`/destinations/${id}`);
  return response.data.data;
}

export async function createDestination(
  payload: DestinationFormValues,
  options?: { draft?: boolean },
) {
  const response = await api.post("/destinations", payload, {
    params: options?.draft ? { draft: true } : undefined,
  });
  return response.data.data;
}

export async function updateDestination(
  id: string,
  payload: DestinationFormValues,
  options?: { draft?: boolean },
) {
  const response = await api.patch(`/destinations/${id}`, payload, {
    params: options?.draft ? { draft: true } : undefined,
  });
  return response.data.data;
}

export async function deleteDestination(id: string) {
  const response = await api.delete(`/destinations/${id}`);
  return response.data;
}
