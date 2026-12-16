import { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { resolveActiveRole } from "@/lib/auth/authorization";
import { canAccessRole } from "@/lib/auth/roles";

function isNextRedirect(error: unknown): boolean {
  return error instanceof Error && error.message === "NEXT_REDIRECT";
}

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const headerList = await headers();
  const pathname = headerList.get("x-pathname");

  /*
   * The middleware is the primary guard and is the only component that sets
   * x-pathname. Without the header the request did not pass through it, so
   * this layer stays silent instead of guessing.
   */
  if (pathname && pathname.startsWith("/dashboard")) {
    let denied = false;

    try {
      const role = await resolveActiveRole();
      denied = !canAccessRole(role, pathname);
    } catch (error) {
      if (isNextRedirect(error)) throw error;
      if (error instanceof Error && error.message === "Unauthorized") {
        redirect("/login");
      }
      /*
       * Inactive users and database failures fall through to the page level,
       * which already reports them. Bouncing to /login here would fight the
       * page guards and could loop.
       */
    }

    if (denied) {
      redirect(`/dashboard/akses-ditolak?dari=${encodeURIComponent(pathname)}`);
    }
  }

  return <>{children}</>;
}
