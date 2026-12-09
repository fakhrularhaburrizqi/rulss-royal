import React from "react";
import { redirect } from "next/navigation";

import { resolveDashboardContext } from "@/lib/dashboard/context";
import { requireActiveUser } from "@/lib/auth/authorization";
import { listReservations } from "@/lib/services/reservation.service";
import { listTablesForManagement, type DiningTableSummary } from "@/lib/services/dining-table.service";
import { DashboardShell } from "../components/DashboardShell";
import { ReservationAdminPage } from "./ReservationAdminPage";

export default async function ReservationDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  let resolution;
  try {
    resolution = await resolveDashboardContext(searchParams);
  } catch {
    redirect("/login");
  }

  const { user, tenant } = await requireActiveUser();

  if (resolution?.kind !== "selected" || resolution?.capabilities?.canViewReservations !== true) {
    return (
      <DashboardShell
        resolution={resolution}
        tenantName={tenant?.name ?? "-"}
        tenantCode={tenant?.code ?? "-"}
        userName={user?.name ?? "-"}
        currentPath="/dashboard/reservasi"
        wide
      >
        <div className="rounded-lg border border-emerald-900/10 bg-white p-6 text-center">
          <h2 className="text-lg font-semibold text-emerald-950">Reservasi</h2>
          <p className="mt-2 text-sm text-emerald-700">
            {resolution?.kind !== "selected"
              ? "Pilih outlet terlebih dahulu untuk melihat reservasi."
              : "Anda tidak memiliki izin untuk mengelola reservasi di outlet ini."}
          </p>
        </div>
      </DashboardShell>
    );
  }

  const outletId = resolution.outlet?.id ?? "";

  let initialData;
  try {
    initialData = await listReservations({ outletId });
  } catch {
    initialData = undefined;
  }
  const initialDataUpdatedAt = Date.now();

  let tables: DiningTableSummary[];
  try {
    tables = await listTablesForManagement(outletId);
  } catch {
    tables = [];
  }

  return (
    <DashboardShell
      resolution={resolution}
      tenantName={tenant?.name ?? "-"}
      tenantCode={tenant?.code ?? "-"}
      userName={user?.name ?? "-"}
      currentPath="/dashboard/reservasi"
      wide
    >
      <ReservationAdminPage
        authScope={{ tenantId: tenant?.id ?? "", userId: user?.id ?? "" }}
        outletId={outletId}
        outletName={resolution.outlet?.name ?? ""}
        tables={tables}
        initialData={initialData}
        initialDataUpdatedAt={initialDataUpdatedAt}
      />
    </DashboardShell>
  );
}
