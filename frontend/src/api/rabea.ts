import { api } from "./client";

/** Daily vehicle state as captured in the takmeel snapshot. */
export type RabeaVehicleState = "جاهزة" | "عطلانة" | "صيانة";
export interface RabeaTakmeelVehicle {
  id: number;
  name: string; // "{type} — {plate}"
  state: RabeaVehicleState;
  fault: string;
}

/** Takmeel snapshot fields used by the rabea dashboard (review + balancing). */
export interface RabeaTakmeelPayload {
  team: string;
  presentCount: number;
  specCounts: Record<string, number>;
  named: { cat: string; members: { id: number; name: string; specialty: string }[] }[];
  vehicles?: RabeaTakmeelVehicle[];
}

/** A center under the logged-in ربيع, with today's real takmeel status. */
export interface RabeaCenter {
  id: number;
  username: string;
  number: number | null;
  call_sign: string | null;
  center_name: string | null;
  manager_name: string;
  submitted: boolean;
  submitted_at: string | null; // "HH:MM"
  status: string | null; // sent | approved
  is_substitute: boolean;
  submitted_by: string | null;
  payload: RabeaTakmeelPayload | null;
  // Establishment roster (المطلوب) for the receiving team, by specialty.
  required: Record<string, number>;
}

export function getRabeaCenters() {
  return api.get<{ items: RabeaCenter[]; total: number }>("/api/rabea/centers");
}

/** Submit a substitute takmeel for one of the rabea's centers (on behalf). */
export function submitSubstituteTakmeel(
  centerId: number,
  input: { team: string; status: string; payload: unknown },
) {
  return api.put<{ ok: boolean }>(`/api/rabea/centers/${centerId}/takmeel`, input);
}

/** Approve all today's submitted takmeel for the rabea's centers (→ عناد). */
export function approveTakmeels() {
  return api.post<{ approved: number }>("/api/rabea/approve");
}

/** Move one specialist from a surplus center to a deficit one (balancing). */
export function transferSpecialist(input: {
  from_center_id: number;
  to_center_id: number;
  specialty: string;
}) {
  return api.post<{ ok: boolean }>("/api/rabea/transfer", input);
}
