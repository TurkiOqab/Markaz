import { api } from "./client";
import type { DailyTakmeel, TakmeelInput } from "../types/models";

/** Today's saved takmeel snapshot (or null if none submitted yet). */
export function getTodayTakmeel<P = unknown>() {
  return api.get<DailyTakmeel<P> | null>("/api/takmeel/today");
}

/** Create or replace today's takmeel snapshot. */
export function upsertTodayTakmeel<P = unknown>(input: TakmeelInput<P>) {
  return api.put<DailyTakmeel<P>>("/api/takmeel/today", input);
}
