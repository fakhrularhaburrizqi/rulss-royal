export const TABLE_CONFLICT_WINDOW_MS = 2 * 60 * 60 * 1000;

export type OccupyingReservationStatus = "CONFIRMED" | "SEATED";

export type OccupancyRecord = {
  id: string;
  reservationTime: Date | string;
  status: string;
};

function toMillis(value: Date | string): number {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

export function isOccupyingStatus(status: string): status is OccupyingReservationStatus {
  return status === "CONFIRMED" || status === "SEATED";
}

export function isWithinConflictWindow(
  candidateTime: Date | string,
  existingTime: Date | string,
  windowMs: number = TABLE_CONFLICT_WINDOW_MS
): boolean {
  const candidate = toMillis(candidateTime);
  const existing = toMillis(existingTime);
  if (Number.isNaN(candidate) || Number.isNaN(existing)) {
    return false;
  }
  return Math.abs(candidate - existing) < windowMs;
}

export function findTableConflict<T extends OccupancyRecord>(
  existing: readonly T[],
  candidate: { id?: string; reservationTime: Date | string },
  windowMs: number = TABLE_CONFLICT_WINDOW_MS
): T | null {
  for (const record of existing) {
    if (candidate.id !== undefined && record.id === candidate.id) {
      continue;
    }
    if (!isOccupyingStatus(record.status)) {
      continue;
    }
    if (isWithinConflictWindow(candidate.reservationTime, record.reservationTime, windowMs)) {
      return record;
    }
  }
  return null;
}

export function hasTableConflict(
  existing: readonly OccupancyRecord[],
  candidate: { id?: string; reservationTime: Date | string },
  windowMs: number = TABLE_CONFLICT_WINDOW_MS
): boolean {
  return findTableConflict(existing, candidate, windowMs) !== null;
}
