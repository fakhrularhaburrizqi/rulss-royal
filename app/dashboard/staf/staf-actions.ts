"use server";

import { requireRole } from "@/lib/auth/authorization";
import { normalizeRoleKeys, primaryRole, ROLE_DB_NAME } from "@/lib/auth/roles";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/services/password.service";
import {
  assertStaffActionAllowed,
  staffActiveUpdateSchema,
  staffCreateSchema,
  staffRoleUpdateSchema,
  StaffActionError,
} from "@/lib/validators/staf.validator";

export type StaffActionFailure = {
  ok: false;
  code: string;
  message: string;
};

export type StaffActionSuccess = {
  ok: true;
  data: { userId: string; role: string | null; isActive: boolean };
};

export type StaffActionResult = StaffActionSuccess | StaffActionFailure;

export type CreateStaffActionSuccess = {
  ok: true;
  data: {
    userId: string;
    name: string;
    email: string;
    role: string;
    isActive: boolean;
  };
};

export type CreateStaffActionResult = CreateStaffActionSuccess | StaffActionFailure;

function failure(code: string, message: string): StaffActionFailure {
  return { ok: false, code, message };
}

function isEmailUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; meta?: { target?: unknown } };
  if (candidate.code !== "P2002") return false;
  const target = candidate.meta?.target;
  const targets = Array.isArray(target) ? target : target ? [target] : [];
  return targets.some(
    (entry) => typeof entry === "string" && entry.toLowerCase().includes("email")
  );
}

function mapGuardError(error: unknown): StaffActionFailure | null {
  if (error instanceof StaffActionError) {
    return failure(error.code, error.message);
  }
  if (error instanceof Error) {
    if (error.message === "Unauthorized" || error.message === "Role denied") {
      return failure("FORBIDDEN", "Anda tidak memiliki akses untuk mengelola staf.");
    }
  }
  return null;
}

async function findStaffOfTenant(tenantId: string, userId: string) {
  return db.user.findFirst({
    where: { id: userId, tenantId, deletedAt: null },
    include: { userRoles: { include: { role: true } } },
  });
}

async function readStaffResult(user: {
  id: string;
  isActive: boolean;
  userRoles: Array<{ role: { name: string } }>;
}): Promise<StaffActionSuccess> {
  const roleKey = primaryRole(
    normalizeRoleKeys(user.userRoles.map((ur) => ur.role.name))
  );

  return {
    ok: true,
    data: {
      userId: user.id,
      role: roleKey ? ROLE_DB_NAME[roleKey] : null,
      isActive: user.isActive,
    },
  };
}

export async function updateStaffRoleAction(payload: unknown): Promise<StaffActionResult> {
  const parsed = staffRoleUpdateSchema.safeParse(payload);
  if (!parsed.success) {
    return failure("INVALID_INPUT", parsed.error.issues[0]?.message ?? "Data tidak valid.");
  }

  try {
    const { tenant, user: actor } = await requireRole("OWNER");
    assertStaffActionAllowed({
      actorUserId: actor.id,
      targetUserId: parsed.data.userId,
      kind: "role",
    });

    const target = await findStaffOfTenant(tenant.id, parsed.data.userId);
    if (!target) {
      return failure("NOT_FOUND", "Staf tidak ditemukan.");
    }

    const role = await db.role.findFirst({
      where: { tenantId: tenant.id, name: parsed.data.role },
    });
    if (!role) {
      return failure("ROLE_NOT_FOUND", "Peran tidak ditemukan untuk tenant ini.");
    }

    await db.$transaction([
      db.userRole.deleteMany({ where: { tenantId: tenant.id, userId: target.id } }),
      db.userRole.create({
        data: { tenantId: tenant.id, userId: target.id, roleId: role.id },
      }),
    ]);

    return {
      ok: true,
      data: { userId: target.id, role: parsed.data.role, isActive: target.isActive },
    };
  } catch (error) {
    return mapGuardError(error) ?? failure("INTERNAL_ERROR", "Peran gagal diperbarui. Silakan coba lagi.");
  }
}

export async function setStaffActiveAction(payload: unknown): Promise<StaffActionResult> {
  const parsed = staffActiveUpdateSchema.safeParse(payload);
  if (!parsed.success) {
    return failure("INVALID_INPUT", parsed.error.issues[0]?.message ?? "Data tidak valid.");
  }

  try {
    const { tenant, user: actor } = await requireRole("OWNER");
    assertStaffActionAllowed({
      actorUserId: actor.id,
      targetUserId: parsed.data.userId,
      kind: "active",
    });

    const target = await findStaffOfTenant(tenant.id, parsed.data.userId);
    if (!target) {
      return failure("NOT_FOUND", "Staf tidak ditemukan.");
    }

    const updated = await db.user.update({
      where: { id: target.id },
      data: { isActive: parsed.data.isActive },
      include: { userRoles: { include: { role: true } } },
    });

    return readStaffResult(updated);
  } catch (error) {
    return mapGuardError(error) ?? failure("INTERNAL_ERROR", "Status staf gagal diperbarui. Silakan coba lagi.");
  }
}

export async function createStaffAction(payload: unknown): Promise<CreateStaffActionResult> {
  const parsed = staffCreateSchema.safeParse(payload);
  if (!parsed.success) {
    return failure("INVALID_INPUT", parsed.error.issues[0]?.message ?? "Data tidak valid.");
  }

  try {
    const { tenant } = await requireRole("OWNER");

    const existing = await db.user.findFirst({
      where: { tenantId: tenant.id, email: parsed.data.email },
      select: { id: true },
    });
    if (existing) {
      return failure("EMAIL_TAKEN", "Email sudah terdaftar di tenant ini.");
    }

    const role = await db.role.findFirst({
      where: { tenantId: tenant.id, name: parsed.data.role },
      select: { id: true },
    });
    if (!role) {
      return failure("ROLE_NOT_FOUND", "Peran tidak ditemukan untuk tenant ini.");
    }

    const outlets = await db.outlet.findMany({
      where: { tenantId: tenant.id, isActive: true, deletedAt: null },
      select: { id: true },
    });

    const passwordHash = await hashPassword(parsed.data.password);

    const created = await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          tenantId: tenant.id,
          name: parsed.data.name,
          email: parsed.data.email,
          passwordHash,
          isActive: true,
        },
      });

      await tx.userRole.create({
        data: { tenantId: tenant.id, userId: user.id, roleId: role.id },
      });

      if (outlets.length > 0) {
        await tx.userOutlet.createMany({
          data: outlets.map((outlet) => ({
            tenantId: tenant.id,
            userId: user.id,
            outletId: outlet.id,
          })),
          skipDuplicates: true,
        });
      }

      return user;
    });

    return {
      ok: true,
      data: {
        userId: created.id,
        name: created.name,
        email: created.email,
        role: parsed.data.role,
        isActive: created.isActive,
      },
    };
  } catch (error) {
    if (isEmailUniqueViolation(error)) {
      return failure("EMAIL_TAKEN", "Email sudah terdaftar di tenant ini.");
    }
    return mapGuardError(error) ?? failure("INTERNAL_ERROR", "Staf gagal ditambahkan. Silakan coba lagi.");
  }
}
