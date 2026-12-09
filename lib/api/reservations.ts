import { z } from "zod";

import type { ReservationListResult } from "@/lib/services/reservation.service";

const ReservationSummarySchema = z.object({
  id: z.string(),
  bookingCode: z.string(),
  customerName: z.string(),
  customerPhone: z.string(),
  partySize: z.number(),
  reservationTime: z.string(),
  status: z.string(),
  notes: z.string().nullable(),
  tableId: z.string().nullable(),
  tableCode: z.string().nullable(),
  createdAt: z.string(),
});

const ReservationListResultSchema = z.object({
  data: z.array(ReservationSummarySchema),
  summary: z.object({
    total: z.number(),
    pending: z.number(),
    confirmed: z.number(),
    totalPax: z.number(),
  }),
  dateKey: z.string(),
  timezone: z.string(),
});

export type FetchReservationsParams = {
  outletId: string;
  date?: string;
  status?: string;
};

export async function fetchReservations(
  params: FetchReservationsParams,
  signal?: AbortSignal
): Promise<ReservationListResult> {
  const searchParams = new URLSearchParams();
  searchParams.set("outletId", params.outletId);
  if (params.date) {
    searchParams.set("date", params.date);
  }
  if (params.status) {
    searchParams.set("status", params.status);
  }

  const response = await fetch(`/api/v1/reservations?${searchParams.toString()}`, {
    signal,
    cache: "no-store",
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    const code = (errorData as { code?: string } | null)?.code ?? "INTERNAL_ERROR";
    const message =
      (errorData as { message?: string } | null)?.message ?? "Gagal memuat data reservasi.";
    const error = new Error(message) as Error & { code: string; status: number };
    error.code = code;
    error.status = response.status;
    throw error;
  }

  const raw = await response.json();
  const parsed = ReservationListResultSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error("Respons tidak valid");
  }
  return parsed.data as ReservationListResult;
}
