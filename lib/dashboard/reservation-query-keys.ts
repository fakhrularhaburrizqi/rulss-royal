export type ReservationAuthScope = {
  tenantId: string;
  userId: string;
};

export type ReservationListParams = {
  date: string;
  status: string;
};

export function reservationKeys() {
  return {
    all: ["reservations"] as const,
    lists: () => [...reservationKeys().all, "list"] as const,
    list: (authScope: ReservationAuthScope, outletId: string, params: ReservationListParams) =>
      [...reservationKeys().lists(), { authScope, outletId, ...params }] as const,
  };
}
