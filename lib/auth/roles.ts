export type RoleKey = "OWNER" | "KASIR" | "DAPUR";

export const ROLE_KEYS: readonly RoleKey[] = ["OWNER", "KASIR", "DAPUR"] as const;

/** Canonical database name for each role key (matches prisma/seed.ts). */
export const ROLE_DB_NAME: Record<RoleKey, string> = {
  OWNER: "Owner",
  KASIR: "Kasir",
  DAPUR: "Dapur",
};

const ROLE_HOME_MAP: Record<RoleKey, string> = {
  OWNER: "/dashboard",
  KASIR: "/dashboard/kasir",
  DAPUR: "/dashboard/kds",
};

/**
 * Map a raw database role name (case-insensitive) to the canonical role key.
 * Legacy names such as "Admin" are folded into OWNER.
 */
export function toRoleKey(name: string | null | undefined): RoleKey | null {
  if (!name) return null;
  const normalized = name.trim().toUpperCase();
  if (normalized === "OWNER" || normalized === "ADMIN") return "OWNER";
  if (normalized === "KASIR") return "KASIR";
  if (normalized === "DAPUR") return "DAPUR";
  return null;
}

export function normalizeRoleKeys(names: Array<string | null | undefined>): RoleKey[] {
  const seen = new Set<RoleKey>();
  for (const name of names) {
    const key = toRoleKey(name);
    if (key) seen.add(key);
  }
  return ROLE_KEYS.filter((key) => seen.has(key));
}

/**
 * Primary role when a user holds several: OWNER wins, then KASIR, then DAPUR.
 */
export function primaryRole(keys: readonly RoleKey[]): RoleKey | null {
  for (const key of ROLE_KEYS) {
    if (keys.includes(key)) return key;
  }
  return null;
}

export function roleHome(role: RoleKey | null | undefined): string {
  return role ? ROLE_HOME_MAP[role] : "/login";
}

/**
 * Route allowlist per role. Paths are matched exactly or as a parent prefix
 * ("/dashboard/meja" allows "/dashboard/meja" and "/dashboard/meja/...").
 * The 403 page is reachable by every role.
 */
const ROLE_ALLOWED_PATHS: Record<RoleKey, readonly string[]> = {
  OWNER: ["/dashboard"],
  KASIR: [
    "/dashboard/kasir",
    "/dashboard/pesanan",
    "/dashboard/reservasi",
    "/dashboard/meja",
    "/dashboard/akses-ditolak",
  ],
  DAPUR: ["/dashboard/kds", "/dashboard/pesanan", "/dashboard/akses-ditolak"],
};

function pathMatches(pathname: string, allowed: string): boolean {
  if (allowed === "/dashboard") {
    return pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  }
  return pathname === allowed || pathname.startsWith(allowed + "/");
}

export function canAccessRole(role: RoleKey | null | undefined, pathname: string): boolean {
  const path = pathname.split("?")[0] ?? pathname;
  if (path === "/dashboard/akses-ditolak") return true;
  if (!role) return false;
  return ROLE_ALLOWED_PATHS[role].some((allowed) => pathMatches(path, allowed));
}

/**
 * Nav visibility: an item is shown only when the role may open its href.
 * Items without a role restriction are visible to everyone.
 */
export function canRoleSeePath(role: RoleKey | null | undefined, href: string): boolean {
  if (!role) return true;
  return canAccessRole(role, href);
}
