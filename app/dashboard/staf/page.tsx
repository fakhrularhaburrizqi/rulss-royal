import React from "react";
import { redirect } from "next/navigation";

import { requireActiveUser, requireRole } from "@/lib/auth/authorization";
import { normalizeRoleKeys, primaryRole, ROLE_DB_NAME } from "@/lib/auth/roles";
import { resolveDashboardContext } from "@/lib/dashboard/context";
import { db } from "@/lib/db";
import { DashboardShell } from "../components/DashboardShell";
import { StafManager, type StaffRow } from "./StafManager";

async function assertOwnerAccess(): Promise<void> {
  try {
    await requireRole("OWNER");
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      redirect("/login");
    }
    redirect("/dashboard/akses-ditolak");
  }
}

async function listStaff(tenantId: string, actorUserId: string): Promise<StaffRow[]> {
  const users = await db.user.findMany({
    where: { tenantId, deletedAt: null },
    include: { userRoles: { include: { role: true } } },
    orderBy: { name: "asc" },
  });

  return users.map((user) => {
    const roleKey = primaryRole(
      normalizeRoleKeys(user.userRoles.map((ur) => ur.role.name))
    );

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      isActive: user.isActive,
      role: roleKey ? ROLE_DB_NAME[roleKey] : null,
      isSelf: user.id === actorUserId,
    };
  });
}

export default async function StafPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await assertOwnerAccess();

  let resolution;
  try {
    resolution = await resolveDashboardContext(searchParams);
  } catch {
    redirect("/login");
  }

  const { user, tenant } = await requireActiveUser();

  let rows: StaffRow[] = [];
  try {
    rows = await listStaff(tenant.id, user.id);
  } catch {
    rows = [];
  }

  return (
    <DashboardShell
      resolution={resolution}
      tenantName={tenant?.name ?? "-"}
      tenantCode={tenant?.code ?? "-"}
      userName={user?.name ?? "-"}
      currentPath="/dashboard/staf"
      wide={true}
    >
      <div className="mx-auto w-full max-w-7xl bg-zinc-950 px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 rounded-xl border border-emerald-800/40 bg-emerald-950/60 p-5">
          <h2 className="font-mono text-2xl font-bold text-white">
            Manajemen Staf
          </h2>
          <p className="mt-2 text-sm leading-6 text-emerald-200/80">
            Atur peran dan status akun seluruh tim di tenant ini. Peran menentukan
            halaman mana yang bisa dibuka setelah staf masuk.
          </p>
        </div>

        <StafManager initialRows={rows} />
      </div>
    </DashboardShell>
  );
}
