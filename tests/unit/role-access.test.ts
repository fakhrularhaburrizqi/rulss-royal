import { describe, expect, it } from "vitest";

import {
  canAccessRole,
  canRoleSeePath,
  normalizeRoleKeys,
  primaryRole,
  ROLE_KEYS,
  roleHome,
  toRoleKey,
  type RoleKey,
} from "@/lib/auth/roles";
import {
  assertStaffActionAllowed,
  StaffActionError,
} from "@/lib/validators/staf.validator";

describe("toRoleKey", () => {
  it("normalizes known names case-insensitively", () => {
    expect(toRoleKey("OWNER")).toBe("OWNER");
    expect(toRoleKey("owner")).toBe("OWNER");
    expect(toRoleKey("Owner")).toBe("OWNER");
    expect(toRoleKey("KASIR")).toBe("KASIR");
    expect(toRoleKey("Kasir")).toBe("KASIR");
    expect(toRoleKey("DAPUR")).toBe("DAPUR");
    expect(toRoleKey("Dapur")).toBe("DAPUR");
  });

  it("folds legacy Admin names into OWNER", () => {
    expect(toRoleKey("ADMIN")).toBe("OWNER");
    expect(toRoleKey("Admin")).toBe("OWNER");
    expect(toRoleKey("admin ")).toBe("OWNER");
  });

  it("returns null for unknown or empty names", () => {
    expect(toRoleKey("Manager")).toBeNull();
    expect(toRoleKey("")).toBeNull();
    expect(toRoleKey("   ")).toBeNull();
    expect(toRoleKey(null)).toBeNull();
    expect(toRoleKey(undefined)).toBeNull();
  });
});

describe("normalizeRoleKeys", () => {
  it("drops unknown names and deduplicates", () => {
    expect(normalizeRoleKeys(["Kasir", "kasir", "Manager", ""])).toEqual(["KASIR"]);
  });

  it("orders surviving roles by precedence", () => {
    expect(normalizeRoleKeys(["Dapur", "Owner", "Kasir"])).toEqual([
      "OWNER",
      "KASIR",
      "DAPUR",
    ]);
  });

  it("returns an empty list when nothing matches", () => {
    expect(normalizeRoleKeys(["Nope", null, undefined])).toEqual([]);
  });
});

describe("primaryRole", () => {
  it("prefers OWNER, then KASIR, then DAPUR", () => {
    expect(primaryRole(["DAPUR", "KASIR", "OWNER"])).toBe("OWNER");
    expect(primaryRole(["DAPUR", "KASIR"])).toBe("KASIR");
    expect(primaryRole(["DAPUR"])).toBe("DAPUR");
  });

  it("returns null for an empty list", () => {
    expect(primaryRole([])).toBeNull();
  });
});

describe("roleHome", () => {
  it("maps each role to its workspace", () => {
    expect(roleHome("OWNER")).toBe("/dashboard");
    expect(roleHome("KASIR")).toBe("/dashboard/kasir");
    expect(roleHome("DAPUR")).toBe("/dashboard/kds");
  });

  it("falls back to login without a role", () => {
    expect(roleHome(null)).toBe("/login");
    expect(roleHome(undefined)).toBe("/login");
  });
});

describe("canAccessRole", () => {
  const cases: Array<{
    role: RoleKey | null;
    allowed: string[];
    denied: string[];
  }> = [
    {
      role: "OWNER",
      allowed: [
        "/dashboard",
        "/dashboard/menu",
        "/dashboard/staf",
        "/dashboard/kasir",
        "/dashboard/kds",
        "/dashboard/akses-ditolak",
      ],
      denied: ["/login", "/api/v1/orders"],
    },
    {
      role: "KASIR",
      allowed: [
        "/dashboard/kasir",
        "/dashboard/kasir/ringkas",
        "/dashboard/pesanan",
        "/dashboard/reservasi",
        "/dashboard/meja",
        "/dashboard/akses-ditolak",
      ],
      denied: [
        "/dashboard",
        "/dashboard/menu",
        "/dashboard/kategori",
        "/dashboard/laporan",
        "/dashboard/kds",
        "/dashboard/staf",
      ],
    },
    {
      role: "DAPUR",
      allowed: ["/dashboard/kds", "/dashboard/pesanan", "/dashboard/akses-ditolak"],
      denied: [
        "/dashboard",
        "/dashboard/kasir",
        "/dashboard/meja",
        "/dashboard/reservasi",
        "/dashboard/staf",
      ],
    },
    {
      role: null,
      allowed: ["/dashboard/akses-ditolak"],
      denied: ["/dashboard", "/dashboard/kasir", "/dashboard/kds"],
    },
  ];

  for (const { role, allowed, denied } of cases) {
    for (const path of allowed) {
      it(`${role ?? "no role"} may open ${path}`, () => {
        expect(canAccessRole(role, path)).toBe(true);
      });
    }
    for (const path of denied) {
      it(`${role ?? "no role"} may not open ${path}`, () => {
        expect(canAccessRole(role, path)).toBe(false);
      });
    }
  }

  it("ignores query strings when matching", () => {
    expect(canAccessRole("KASIR", "/dashboard/meja?outlet=abc")).toBe(true);
    expect(canAccessRole("KASIR", "/dashboard?outlet=abc")).toBe(false);
  });

  it("does not treat a sibling prefix as a match", () => {
    expect(canAccessRole("KASIR", "/dashboard/meja-lain")).toBe(false);
    expect(canAccessRole("DAPUR", "/dashboard/kdsx")).toBe(false);
  });
});

describe("canRoleSeePath", () => {
  it("stays permissive when the role is unknown so capability filtering still runs", () => {
    expect(canRoleSeePath(null, "/dashboard")).toBe(true);
    expect(canRoleSeePath(undefined, "/dashboard/staf")).toBe(true);
  });

  it("mirrors canAccessRole for known roles", () => {
    expect(canRoleSeePath("KASIR", "/dashboard/staf")).toBe(false);
    expect(canRoleSeePath("OWNER", "/dashboard/staf")).toBe(true);
    expect(canRoleSeePath("DAPUR", "/dashboard/kasir")).toBe(false);
  });
});

describe("ROLE_KEYS", () => {
  it("lists every role in precedence order", () => {
    expect([...ROLE_KEYS]).toEqual(["OWNER", "KASIR", "DAPUR"]);
  });
});

describe("assertStaffActionAllowed", () => {
  it("allows an owner to manage another account", () => {
    expect(() =>
      assertStaffActionAllowed({
        actorUserId: "owner-1",
        targetUserId: "kasir-1",
        kind: "role",
      })
    ).not.toThrow();
    expect(() =>
      assertStaffActionAllowed({
        actorUserId: "owner-1",
        targetUserId: "kasir-1",
        kind: "active",
      })
    ).not.toThrow();
  });

  it("blocks changing your own role", () => {
    expect(() =>
      assertStaffActionAllowed({
        actorUserId: "owner-1",
        targetUserId: "owner-1",
        kind: "role",
      })
    ).toThrow(StaffActionError);

    try {
      assertStaffActionAllowed({
        actorUserId: "owner-1",
        targetUserId: "owner-1",
        kind: "role",
      });
      expect.unreachable();
    } catch (error) {
      expect((error as StaffActionError).code).toBe("SELF_ROLE_CHANGE");
      expect((error as Error).message).toBe(
        "Anda tidak dapat mengubah peran Anda sendiri."
      );
    }
  });

  it("blocks deactivating your own account", () => {
    try {
      assertStaffActionAllowed({
        actorUserId: "owner-1",
        targetUserId: "owner-1",
        kind: "active",
      });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(StaffActionError);
      expect((error as StaffActionError).code).toBe("SELF_DEACTIVATE");
      expect((error as Error).message).toBe(
        "Anda tidak dapat menonaktifkan akun Anda sendiri."
      );
    }
  });
});
