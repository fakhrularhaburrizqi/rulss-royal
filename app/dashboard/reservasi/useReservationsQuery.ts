"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchReservations } from "@/lib/api/reservations";
import {
  reservationKeys,
  type ReservationAuthScope,
  type ReservationListParams,
} from "@/lib/dashboard/reservation-query-keys";
import type { ReservationListResult } from "@/lib/services/reservation.service";

type UseReservationsQueryOptions = {
  authScope: ReservationAuthScope;
  outletId: string;
  params: ReservationListParams;
  initialData?: ReservationListResult;
  initialDataUpdatedAt?: number;
};

export function useReservationsQuery({
  authScope,
  outletId,
  params,
  initialData,
  initialDataUpdatedAt,
}: UseReservationsQueryOptions) {
  const isInitialScope =
    initialData !== undefined &&
    initialData.dateKey === params.date &&
    params.status === "ALL";

  return useQuery({
    queryKey: reservationKeys().list(authScope, outletId, params),
    queryFn: ({ signal }) =>
      fetchReservations(
        { outletId, date: params.date, status: params.status },
        signal
      ),
    initialData: isInitialScope ? initialData : undefined,
    initialDataUpdatedAt: isInitialScope ? initialDataUpdatedAt : undefined,
    staleTime: 1000 * 30,
  });
}
