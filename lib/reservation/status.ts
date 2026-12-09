export type ReservationStatusValue = "PENDING" | "CONFIRMED" | "SEATED" | "CANCELLED" | "COMPLETED";

export type ReservationAction = "confirm" | "checkin" | "complete" | "cancel";

export const RESERVATION_ACTION_TARGET: Readonly<Record<ReservationAction, ReservationStatusValue>> =
  {
    confirm: "CONFIRMED",
    checkin: "SEATED",
    complete: "COMPLETED",
    cancel: "CANCELLED",
  };

const ALLOWED_TRANSITIONS: Readonly<Record<ReservationStatusValue, readonly ReservationStatusValue[]>> =
  {
    PENDING: ["CONFIRMED", "CANCELLED"],
    CONFIRMED: ["SEATED", "CANCELLED"],
    SEATED: ["COMPLETED"],
    COMPLETED: [],
    CANCELLED: [],
  };

export function canTransitionReservation(
  from: ReservationStatusValue,
  to: ReservationStatusValue
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function isReservationStatus(value: string): value is ReservationStatusValue {
  return value === "PENDING" || value === "CONFIRMED" || value === "SEATED" || value === "CANCELLED" || value === "COMPLETED";
}
