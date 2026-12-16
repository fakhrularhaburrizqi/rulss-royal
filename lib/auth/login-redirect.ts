import "server-only";

import { db } from "@/lib/db";
import { normalizeRoleKeys, primaryRole, roleHome } from "@/lib/auth/roles";

/**
 * Landing page after a successful login, derived from the account's primary
 * role. Falls back to the owner dashboard when the role cannot be resolved,
 * which the middleware then allows or routes to the 403 page.
 */
export async function resolveLoginRedirect(
  tenantCode: string,
  email: string
): Promise<string> {
  try {
    const tenant = await db.tenant.findUnique({ where: { code: tenantCode } });
    if (!tenant) return "/dashboard";

    const user = await db.user.findUnique({
      where: { tenantId_email: { tenantId: tenant.id, email } },
      include: { userRoles: { include: { role: true } } },
    });
    if (!user) return "/dashboard";

    const role = primaryRole(
      normalizeRoleKeys(user.userRoles.map((ur) => ur.role.name))
    );
    return role ? roleHome(role) : "/dashboard";
  } catch {
    return "/dashboard";
  }
}
