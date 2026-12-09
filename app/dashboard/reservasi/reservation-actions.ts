"use server";

import { getOrderErrorMessage, toOrderError, type OrderErrorCode } from "@/lib/order/errors";
import { updateReservation, type ReservationSummary } from "@/lib/services/reservation.service";
import { reservationActionSchema } from "@/lib/validators/reservation.validator";

export type ReservationActionFailure = {
  ok: false;
  code: OrderErrorCode;
  message: string;
};

export type ReservationActionSuccess = {
  ok: true;
  data: ReservationSummary;
};

export type ReservationActionResult = ReservationActionSuccess | ReservationActionFailure;

function failure(code: OrderErrorCode, message?: string): ReservationActionFailure {
  return { ok: false, code, message: message ?? getOrderErrorMessage(code) };
}

export async function updateReservationAction(payload: unknown): Promise<ReservationActionResult> {
  const parsed = reservationActionSchema.safeParse(payload);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return failure("INVALID_INPUT", issue?.message);
  }

  try {
    const summary = await updateReservation(parsed.data);
    return { ok: true, data: summary };
  } catch (error) {
    const mapped = toOrderError(error);
    return failure(mapped.code, mapped.message);
  }
}
