import { describe, expect, it } from "vitest";

import {
  TABLE_CONFLICT_WINDOW_MS,
  findTableConflict,
  hasTableConflict,
  isWithinConflictWindow,
} from "@/lib/reservation/conflict";

const BASE = new Date("2026-11-13T12:00:00.000Z");

function minutesFromBase(minutes: number): Date {
  return new Date(BASE.getTime() + minutes * 60 * 1000);
}

describe("table conflict protection", () => {
  it("uses a two hour window", () => {
    expect(TABLE_CONFLICT_WINDOW_MS).toBe(2 * 60 * 60 * 1000);
  });

  it("flags a CONFIRMED reservation on the same table less than 2 hours apart", () => {
    const existing = [
      { id: "r1", reservationTime: minutesFromBase(60), status: "CONFIRMED" },
    ];
    expect(hasTableConflict(existing, { id: "r2", reservationTime: BASE })).toBe(true);
    expect(hasTableConflict(existing, { id: "r2", reservationTime: minutesFromBase(119) })).toBe(
      true
    );
  });

  it("flags a SEATED reservation inside the window", () => {
    const existing = [{ id: "r1", reservationTime: minutesFromBase(-30), status: "SEATED" }];
    expect(hasTableConflict(existing, { id: "r2", reservationTime: BASE })).toBe(true);
  });

  it("allows a slot exactly 2 hours away", () => {
    const existing = [{ id: "r1", reservationTime: minutesFromBase(120), status: "CONFIRMED" }];
    expect(hasTableConflict(existing, { id: "r2", reservationTime: BASE })).toBe(false);
    expect(isWithinConflictWindow(BASE, minutesFromBase(120))).toBe(false);
  });

  it("allows a slot more than 2 hours away", () => {
    const existing = [{ id: "r1", reservationTime: minutesFromBase(180), status: "CONFIRMED" }];
    expect(hasTableConflict(existing, { id: "r2", reservationTime: BASE })).toBe(false);
  });

  it("ignores PENDING, CANCELLED, and COMPLETED reservations", () => {
    for (const status of ["PENDING", "CANCELLED", "COMPLETED"]) {
      const existing = [{ id: "r1", reservationTime: BASE, status }];
      expect(hasTableConflict(existing, { id: "r2", reservationTime: BASE })).toBe(false);
    }
  });

  it("excludes the reservation being updated", () => {
    const existing = [{ id: "r1", reservationTime: BASE, status: "CONFIRMED" }];
    expect(hasTableConflict(existing, { id: "r1", reservationTime: BASE })).toBe(false);
    expect(findTableConflict(existing, { id: "r1", reservationTime: BASE })).toBeNull();
  });

  it("returns the conflicting record so callers can report it", () => {
    const existing = [
      { id: "r1", reservationTime: minutesFromBase(240), status: "CONFIRMED" },
      { id: "r2", reservationTime: minutesFromBase(45), status: "SEATED" },
    ];
    const conflict = findTableConflict(existing, { id: "r3", reservationTime: BASE });
    expect(conflict?.id).toBe("r2");
  });

  it("does not flag conflicts across more than one candidate window", () => {
    const existing = [
      { id: "r1", reservationTime: minutesFromBase(-150), status: "CONFIRMED" },
    ];
    expect(hasTableConflict(existing, { id: "r2", reservationTime: BASE })).toBe(false);
  });

  it("accepts ISO string times as well as Date objects", () => {
    const existing = [
      { id: "r1", reservationTime: minutesFromBase(30).toISOString(), status: "CONFIRMED" },
    ];
    expect(hasTableConflict(existing, { id: "r2", reservationTime: BASE.toISOString() })).toBe(true);
  });

  it("never treats invalid dates as conflicts", () => {
    const existing = [{ id: "r1", reservationTime: "not-a-date", status: "CONFIRMED" }];
    expect(hasTableConflict(existing, { id: "r2", reservationTime: BASE })).toBe(false);
  });
});
