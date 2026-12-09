import { NextRequest, NextResponse } from "next/server";

import { OrderDomainError, getOrderErrorMessage, toOrderError, type OrderErrorCode } from "@/lib/order/errors";
import { createReservation, listReservations } from "@/lib/services/reservation.service";

const ERROR_STATUS: Partial<Record<OrderErrorCode, number>> = {
  UNAUTHENTICATED: 401,
  OUTLET_ACCESS_DENIED: 403,
  OUTLET_NOT_FOUND: 404,
  RESERVATION_NOT_FOUND: 404,
  INVALID_INPUT: 400,
  RESERVATION_TIME_PAST: 400,
  RESERVATION_TRANSITION_INVALID: 409,
  TABLE_CONFLICT: 409,
  TABLE_CAPACITY_INSUFFICIENT: 409,
  TABLE_NOT_FOUND: 404,
  TABLE_STATE_CONFLICT: 409,
  INTERNAL_ERROR: 500,
};

function errorResponse(error: unknown): NextResponse {
  const mapped = error instanceof OrderDomainError ? error : toOrderError(error);
  const message = mapped.message || getOrderErrorMessage(mapped.code);
  return NextResponse.json(
    { code: mapped.code, message },
    { status: ERROR_STATUS[mapped.code] ?? 500 }
  );
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const body = await request.json().catch(() => null);
  if (body === null || typeof body !== "object") {
    return NextResponse.json(
      { code: "INVALID_INPUT", message: "Body permintaan tidak valid." },
      { status: 400 }
    );
  }

  try {
    const reservation = await createReservation(body);
    return NextResponse.json(reservation, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const raw: Record<string, string> = {};

  const outletId = searchParams.get("outletId") ?? searchParams.get("outlet");
  if (outletId) {
    raw.outletId = outletId;
  }
  const date = searchParams.get("date");
  if (date) {
    raw.date = date;
  }
  const status = searchParams.get("status");
  if (status) {
    raw.status = status;
  }

  try {
    const result = await listReservations(raw);
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export const dynamic = "force-dynamic";
