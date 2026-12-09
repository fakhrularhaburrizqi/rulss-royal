import { describe, expect, it } from "vitest";

import {
  RESERVATION_ACTION_TARGET,
  canTransitionReservation,
  isReservationStatus,
} from "@/lib/reservation/status";

describe("reservation status transitions", () => {
  it("maps every admin action to its target status", () => {
    expect(RESERVATION_ACTION_TARGET.confirm).toBe("CONFIRMED");
    expect(RESERVATION_ACTION_TARGET.checkin).toBe("SEATED");
    expect(RESERVATION_ACTION_TARGET.complete).toBe("COMPLETED");
    expect(RESERVATION_ACTION_TARGET.cancel).toBe("CANCELLED");
  });

  it("allows the happy path: pending to confirmed to seated to completed", () => {
    expect(canTransitionReservation("PENDING", "CONFIRMED")).toBe(true);
    expect(canTransitionReservation("CONFIRMED", "SEATED")).toBe(true);
    expect(canTransitionReservation("SEATED", "COMPLETED")).toBe(true);
  });

  it("allows cancelling from pending or confirmed", () => {
    expect(canTransitionReservation("PENDING", "CANCELLED")).toBe(true);
    expect(canTransitionReservation("CONFIRMED", "CANCELLED")).toBe(true);
    expect(canTransitionReservation("SEATED", "CANCELLED")).toBe(false);
  });

  it("blocks skipping steps or reopening finished reservations", () => {
    expect(canTransitionReservation("PENDING", "SEATED")).toBe(false);
    expect(canTransitionReservation("PENDING", "COMPLETED")).toBe(false);
    expect(canTransitionReservation("CONFIRMED", "COMPLETED")).toBe(false);
    expect(canTransitionReservation("COMPLETED", "CONFIRMED")).toBe(false);
    expect(canTransitionReservation("CANCELLED", "CONFIRMED")).toBe(false);
    expect(canTransitionReservation("COMPLETED", "COMPLETED")).toBe(false);
    expect(canTransitionReservation("CANCELLED", "CANCELLED")).toBe(false);
  });

  it("recognizes every known status value", () => {
    for (const status of ["PENDING", "CONFIRMED", "SEATED", "CANCELLED", "COMPLETED"]) {
      expect(isReservationStatus(status)).toBe(true);
    }
    expect(isReservationStatus("OPEN")).toBe(false);
    expect(isReservationStatus("")).toBe(false);
  });
});
