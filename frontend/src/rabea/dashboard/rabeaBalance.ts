import type { RabeaCenter } from "../../api/rabea";

// Readiness minimums (must match backend app/routes/rabea.py).
export const MIN_DRIVERS = 2;
export const MIN_OTHERS = 3;

export interface CenterBalance {
  center: RabeaCenter;
  drivers: number;
  others: number; // all specialties except سائق + مدرب
  driverDeficit: boolean;
  otherDeficit: boolean;
}

export function centerBalance(c: RabeaCenter): CenterBalance | null {
  if (!c.payload) return null;
  const spec = c.payload.specCounts ?? {};
  const drivers = spec["سائق"] ?? 0;
  const others = Object.entries(spec)
    .filter(([k]) => k !== "سائق" && k !== "مدرب")
    .reduce((sum, [, v]) => sum + v, 0);
  return {
    center: c,
    drivers,
    others,
    driverDeficit: drivers < MIN_DRIVERS,
    otherDeficit: others < MIN_OTHERS,
  };
}

export function allBalances(centers: RabeaCenter[]): CenterBalance[] {
  return centers.map(centerBalance).filter((b): b is CenterBalance => b !== null);
}

/** A surplus center that can give one of `specialty` without dropping below min. */
export function findDonor(
  balances: CenterBalance[],
  specialty: "سائق" | "other",
  excludeId: number,
): CenterBalance | null {
  for (const b of balances) {
    if (b.center.id === excludeId) continue;
    if (specialty === "سائق" && b.drivers - 1 >= MIN_DRIVERS) return b;
    if (specialty === "other" && b.others - 1 >= MIN_OTHERS) return b;
  }
  return null;
}
