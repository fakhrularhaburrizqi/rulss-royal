import { z } from "zod";

export const STAFF_ROLE_NAMES = ["Owner", "Kasir", "Dapur"] as const;

export const staffRoleSchema = z.enum(STAFF_ROLE_NAMES);

const idSchema = z.string().trim().min(1, "ID wajib diisi");

export const staffRoleUpdateSchema = z
  .object({
    userId: idSchema,
    role: staffRoleSchema,
  })
  .strict();

export const staffActiveUpdateSchema = z
  .object({
    userId: idSchema,
    isActive: z.boolean(),
  })
  .strict();

export const staffCreateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Nama minimal 2 karakter")
      .max(100, "Nama maksimal 100 karakter"),
    email: z
      .string()
      .transform((val) => val.trim().toLowerCase())
      .pipe(z.string().email("Format email tidak valid")),
    password: z
      .string()
      .min(8, "Kata sandi minimal 8 karakter")
      .max(72, "Kata sandi maksimal 72 karakter"),
    role: staffRoleSchema,
  })
  .strict();

export type StaffCreateInput = z.infer<typeof staffCreateSchema>;

export type StaffActionKind = "role" | "active";

export type StaffActionContext = {
  actorUserId: string;
  targetUserId: string;
  kind: StaffActionKind;
};

export type StaffActionErrorCode = "SELF_ROLE_CHANGE" | "SELF_DEACTIVATE";

const STAFF_ACTION_MESSAGES: Record<StaffActionErrorCode, string> = {
  SELF_ROLE_CHANGE: "Anda tidak dapat mengubah peran Anda sendiri.",
  SELF_DEACTIVATE: "Anda tidak dapat menonaktifkan akun Anda sendiri.",
};

export class StaffActionError extends Error {
  readonly code: StaffActionErrorCode;

  constructor(code: StaffActionErrorCode) {
    super(STAFF_ACTION_MESSAGES[code]);
    this.name = "StaffActionError";
    this.code = code;
    Object.setPrototypeOf(this, StaffActionError.prototype);
  }
}

/**
 * Owners may manage everyone except themselves: demoting your own role or
 * deactivating your own account would lock the tenant out of administration.
 */
export function assertStaffActionAllowed(context: StaffActionContext): void {
  if (context.actorUserId !== context.targetUserId) return;

  if (context.kind === "role") {
    throw new StaffActionError("SELF_ROLE_CHANGE");
  }
  throw new StaffActionError("SELF_DEACTIVATE");
}
