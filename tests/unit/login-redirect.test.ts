import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  db: {
    tenant: { findUnique: vi.fn() },
    user: { findUnique: vi.fn() },
  },
}));

const { db } = await import("@/lib/db");
const { resolveLoginRedirect } = await import("@/lib/auth/login-redirect");

const mockedTenantFindUnique = vi.mocked(db.tenant.findUnique);
const mockedUserFindUnique = vi.mocked(db.user.findUnique);

beforeEach(() => {
  vi.clearAllMocks();
});

function makeTenant() {
  return { id: "tenant-1", code: "rulss-royal" };
}

function makeUserWithRoles(roleNames: string[]) {
  return {
    id: "user-1",
    tenantId: "tenant-1",
    email: "kasir@rulssroyal.com",
    userRoles: roleNames.map((name) => ({ role: { name } })),
  };
}

describe("resolveLoginRedirect", () => {
  it("lands an OWNER account on the root dashboard", async () => {
    mockedTenantFindUnique.mockResolvedValue(makeTenant() as never);
    mockedUserFindUnique.mockResolvedValue(
      makeUserWithRoles(["Owner"]) as never
    );

    expect(await resolveLoginRedirect("rulss-royal", "admin@rulssroyal.com")).toBe(
      "/dashboard"
    );
  });

  it("lands a KASIR account on the cashier workspace", async () => {
    mockedTenantFindUnique.mockResolvedValue(makeTenant() as never);
    mockedUserFindUnique.mockResolvedValue(
      makeUserWithRoles(["Kasir"]) as never
    );

    expect(await resolveLoginRedirect("rulss-royal", "kasir@rulssroyal.com")).toBe(
      "/dashboard/kasir"
    );
  });

  it("lands a DAPUR account on the kitchen display", async () => {
    mockedTenantFindUnique.mockResolvedValue(makeTenant() as never);
    mockedUserFindUnique.mockResolvedValue(
      makeUserWithRoles(["Dapur"]) as never
    );

    expect(await resolveLoginRedirect("rulss-royal", "dapur@rulssroyal.com")).toBe(
      "/dashboard/kds"
    );
  });

  it("folds a legacy Admin role into the OWNER landing", async () => {
    mockedTenantFindUnique.mockResolvedValue(makeTenant() as never);
    mockedUserFindUnique.mockResolvedValue(
      makeUserWithRoles(["Admin"]) as never
    );

    expect(await resolveLoginRedirect("rulss-royal", "admin@rulssroyal.com")).toBe(
      "/dashboard"
    );
  });

  it("uses role precedence when an account holds several roles", async () => {
    mockedTenantFindUnique.mockResolvedValue(makeTenant() as never);
    mockedUserFindUnique.mockResolvedValue(
      makeUserWithRoles(["Dapur", "Kasir"]) as never
    );

    expect(await resolveLoginRedirect("rulss-royal", "staff@rulssroyal.com")).toBe(
      "/dashboard/kasir"
    );
  });

  it("falls back to /dashboard when the account has no known role", async () => {
    mockedTenantFindUnique.mockResolvedValue(makeTenant() as never);
    mockedUserFindUnique.mockResolvedValue(
      makeUserWithRoles(["Manager"]) as never
    );

    expect(await resolveLoginRedirect("rulss-royal", "staff@rulssroyal.com")).toBe(
      "/dashboard"
    );
  });

  it("falls back to /dashboard when the tenant is unknown", async () => {
    mockedTenantFindUnique.mockResolvedValue(null as never);

    expect(await resolveLoginRedirect("unknown-tenant", "a@b.com")).toBe(
      "/dashboard"
    );
    expect(mockedUserFindUnique).not.toHaveBeenCalled();
  });

  it("falls back to /dashboard when the user does not exist", async () => {
    mockedTenantFindUnique.mockResolvedValue(makeTenant() as never);
    mockedUserFindUnique.mockResolvedValue(null as never);

    expect(await resolveLoginRedirect("rulss-royal", "missing@rulssroyal.com")).toBe(
      "/dashboard"
    );
  });

  it("falls back to /dashboard when the database lookup fails", async () => {
    mockedTenantFindUnique.mockRejectedValue(new Error("connection lost") as never);

    expect(await resolveLoginRedirect("rulss-royal", "kasir@rulssroyal.com")).toBe(
      "/dashboard"
    );
  });
});
