"use client";

import React, { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { ReservationList } from "./ReservationList";
import type { ReservationAuthScope } from "@/lib/dashboard/reservation-query-keys";
import type { DiningTableSummary } from "@/lib/services/dining-table.service";
import type { ReservationListResult } from "@/lib/services/reservation.service";

type ReservationAdminPageProps = {
  authScope: ReservationAuthScope;
  outletId: string;
  outletName: string;
  tables: DiningTableSummary[];
  initialData?: ReservationListResult;
  initialDataUpdatedAt?: number;
};

function ReservationQueryScope({
  authScope,
  outletId,
  outletName,
  tables,
  initialData,
  initialDataUpdatedAt,
}: ReservationAdminPageProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            refetchOnWindowFocus: false,
            staleTime: 1000 * 30,
            gcTime: 1000 * 60 * 10,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ReservationList
        authScope={authScope}
        outletId={outletId}
        outletName={outletName}
        tables={tables}
        initialData={initialData}
        initialDataUpdatedAt={initialDataUpdatedAt}
      />
    </QueryClientProvider>
  );
}

export function ReservationAdminPage({
  authScope,
  outletId,
  outletName,
  tables,
  initialData,
  initialDataUpdatedAt,
}: ReservationAdminPageProps) {
  const scopeKey = JSON.stringify([authScope.tenantId, authScope.userId, outletId]);

  return (
    <ReservationQueryScope
      key={scopeKey}
      authScope={authScope}
      outletId={outletId}
      outletName={outletName}
      tables={tables}
      initialData={initialData}
      initialDataUpdatedAt={initialDataUpdatedAt}
    />
  );
}
