import "dotenv/config";

import bcrypt from "bcryptjs";
import type { Prisma } from "@prisma/client";

import { db } from "../lib/db";

const BCRYPT_COST = 12;

const TENANT_CODE = "rulss-royal";
const TENANT_NAME = "Rulss Royal";
const OUTLET_CODE = "main";
const OUTLET_NAME = "Outlet Utama";
const OWNER_ROLE_NAME = "Owner";
const KASIR_ROLE_NAME = "Kasir";
const DAPUR_ROLE_NAME = "Dapur";

const ADMIN_NAME = "Admin Rulss Royal";
const ADMIN_EMAIL = "admin@rulssroyal.com";
const ADMIN_PASSWORD = "admin123";

const KASIR_NAME = "Kasir Rulss Royal";
const KASIR_EMAIL = "kasir@rulssroyal.com";
const KASIR_PASSWORD = "kasir123";

const DAPUR_NAME = "Dapur Rulss Royal";
const DAPUR_EMAIL = "dapur@rulssroyal.com";
const DAPUR_PASSWORD = "dapur123";

const PERMISSION_KEYS = [
  "dashboard.view",
  "orders.view",
  "orders.manage",
  "menu.view",
  "menu.manage",
  "tables.view",
  "tables.manage",
  "users.view",
  "users.manage",
  "reports.view",
  "settings.manage",
] as const;

const KASIR_PERMISSION_KEYS = [
  "dashboard.view",
  "orders.view",
  "orders.manage",
  "menu.view",
  "tables.view",
] as const;

const DAPUR_PERMISSION_KEYS = [
  "dashboard.view",
  "orders.view",
  "orders.manage",
] as const;

function moduleOf(key: string): string {
  return key.split(".")[0] ?? key;
}

type Tx = Prisma.TransactionClient;

async function upsertRoleWithPermissions(
  tx: Tx,
  tenantId: string,
  name: string,
  description: string,
  permissionKeys: readonly string[],
  permissionIdByKey: Map<string, string>
) {
  const role = await tx.role.upsert({
    where: { tenantId_name: { tenantId, name } },
    update: { description },
    create: { tenantId, name, description },
  });

  const data = permissionKeys.map((key) => {
    const permissionId = permissionIdByKey.get(key);
    if (!permissionId) {
      throw new Error(`Permission ${key} belum dibuat`);
    }
    return { roleId: role.id, permissionId };
  });

  await tx.rolePermission.createMany({ data, skipDuplicates: true });

  return role;
}

async function upsertStaff(
  tx: Tx,
  tenantId: string,
  outletId: string,
  staff: { name: string; email: string; passwordHash: string },
  roleId: string
) {
  const user = await tx.user.upsert({
    where: { tenantId_email: { tenantId, email: staff.email } },
    update: { name: staff.name, passwordHash: staff.passwordHash, isActive: true, deletedAt: null },
    create: {
      tenantId,
      name: staff.name,
      email: staff.email,
      passwordHash: staff.passwordHash,
      isActive: true,
    },
  });

  await tx.userRole.createMany({
    data: [{ tenantId, userId: user.id, roleId }],
    skipDuplicates: true,
  });

  await tx.userOutlet.createMany({
    data: [{ tenantId, userId: user.id, outletId }],
    skipDuplicates: true,
  });

  return user;
}

async function main(): Promise<void> {
  const adminHash = await bcrypt.hash(ADMIN_PASSWORD, BCRYPT_COST);
  const kasirHash = await bcrypt.hash(KASIR_PASSWORD, BCRYPT_COST);
  const dapurHash = await bcrypt.hash(DAPUR_PASSWORD, BCRYPT_COST);

  const summary = await db.$transaction(
    async (tx) => {
      const tenant = await tx.tenant.upsert({
        where: { code: TENANT_CODE },
        update: { name: TENANT_NAME, isActive: true },
        create: { code: TENANT_CODE, name: TENANT_NAME, isActive: true },
      });

      const outlet = await tx.outlet.upsert({
        where: { tenantId_code: { tenantId: tenant.id, code: OUTLET_CODE } },
        update: { name: OUTLET_NAME, isActive: true },
        create: { tenantId: tenant.id, code: OUTLET_CODE, name: OUTLET_NAME, isActive: true },
      });

      await tx.outletSetting.upsert({
        where: { outletId: outlet.id },
        update: {},
        create: { outletId: outlet.id },
      });

      const permissionIdByKey = new Map<string, string>();
      for (const key of PERMISSION_KEYS) {
        const permission = await tx.permission.upsert({
          where: { key },
          update: { module: moduleOf(key) },
          create: { key, module: moduleOf(key) },
        });
        permissionIdByKey.set(key, permission.id);
      }

      const ownerRole = await upsertRoleWithPermissions(
        tx,
        tenant.id,
        OWNER_ROLE_NAME,
        "Full access to every module.",
        PERMISSION_KEYS,
        permissionIdByKey
      );

      const kasirRole = await upsertRoleWithPermissions(
        tx,
        tenant.id,
        KASIR_ROLE_NAME,
        "POS, orders, and reservation duties.",
        KASIR_PERMISSION_KEYS,
        permissionIdByKey
      );

      const dapurRole = await upsertRoleWithPermissions(
        tx,
        tenant.id,
        DAPUR_ROLE_NAME,
        "Kitchen display duties.",
        DAPUR_PERMISSION_KEYS,
        permissionIdByKey
      );

      await upsertStaff(
        tx,
        tenant.id,
        outlet.id,
        { name: ADMIN_NAME, email: ADMIN_EMAIL, passwordHash: adminHash },
        ownerRole.id
      );

      await upsertStaff(
        tx,
        tenant.id,
        outlet.id,
        { name: KASIR_NAME, email: KASIR_EMAIL, passwordHash: kasirHash },
        kasirRole.id
      );

      await upsertStaff(
        tx,
        tenant.id,
        outlet.id,
        { name: DAPUR_NAME, email: DAPUR_EMAIL, passwordHash: dapurHash },
        dapurRole.id
      );

      return {
        tenantCode: tenant.code,
        outletCode: outlet.code,
        roles: [ownerRole.name, kasirRole.name, dapurRole.name],
      };
    },
    { maxWait: 5000, timeout: 15000 }
  );

  console.log("Seed selesai. Akun berikut siap digunakan untuk login dashboard.");
  console.log(`- Tenant  : ${summary.tenantCode}`);
  console.log(`- Outlet  : ${summary.outletCode}`);
  console.log(`- Roles   : ${summary.roles.join(", ")}`);
  console.log(`- Owner   : ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  console.log(`- Kasir   : ${KASIR_EMAIL} / ${KASIR_PASSWORD}`);
  console.log(`- Dapur   : ${DAPUR_EMAIL} / ${DAPUR_PASSWORD}`);
}

async function run(): Promise<void> {
  try {
    await main();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Seed gagal: ${message}`);
    process.exitCode = 1;
  } finally {
    await db.$disconnect().catch(() => undefined);
  }
}

void run();
