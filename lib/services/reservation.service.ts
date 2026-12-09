import "server-only";

import { type ReservationStatus } from "@prisma/client";

import { db } from "@/lib/db";
import { requireOrderContext } from "@/lib/order/context";
import { DEFAULT_TIMEZONE } from "@/lib/order/constants";
import {
  OrderDomainError,
  isBookingCodeUniqueViolation,
  toOrderError,
} from "@/lib/order/errors";
import { generateBookingCode } from "@/lib/reservation/booking-code";
import { TABLE_CONFLICT_WINDOW_MS, findTableConflict } from "@/lib/reservation/conflict";
import {
  RESERVATION_ACTION_TARGET,
  canTransitionReservation,
  isReservationStatus,
  type ReservationAction,
  type ReservationStatusValue,
} from "@/lib/reservation/status";
import { dayRangeInTimeZone, isDateKey, todayDateKey } from "@/lib/reservation/time";
import {
  reservationActionSchema,
  reservationCreateSchema,
  reservationListQuerySchema,
  type ReservationStatusFilter,
} from "@/lib/validators/reservation.validator";

export type ReservationSummary = {
  id: string;
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  partySize: number;
  reservationTime: string;
  status: ReservationStatusValue;
  notes: string | null;
  tableId: string | null;
  tableCode: string | null;
  createdAt: string;
};

export type ReservationDaySummary = {
  total: number;
  pending: number;
  confirmed: number;
  totalPax: number;
};

export type ReservationListResult = {
  data: ReservationSummary[];
  summary: ReservationDaySummary;
  dateKey: string;
  timezone: string;
};

export type PublicOutletInfo = {
  id: string;
  name: string;
  code: string;
};

type ReservationRecord = {
  id: string;
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  partySize: number;
  reservationTime: Date;
  status: ReservationStatus;
  notes: string | null;
  tableId: string | null;
  createdAt: Date;
  table: { code: string } | null;
};

const TRANSACTION_OPTIONS = { maxWait: 5000, timeout: 15000 } as const;
const MAX_BOOKING_CODE_ATTEMPTS = 5;
const RESERVATION_CREATED_ACTION = "reservation.created";
const RESERVATION_ENTITY = "Reservation";

const SUMMARY_SELECT = {
  id: true,
  bookingCode: true,
  customerName: true,
  customerPhone: true,
  partySize: true,
  reservationTime: true,
  status: true,
  notes: true,
  tableId: true,
  createdAt: true,
  table: { select: { code: true } },
} as const;

function toSummary(row: ReservationRecord): ReservationSummary {
  return {
    id: row.id,
    bookingCode: row.bookingCode,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    partySize: row.partySize,
    reservationTime: row.reservationTime.toISOString(),
    status: row.status,
    notes: row.notes,
    tableId: row.tableId,
    tableCode: row.table?.code ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

function matchesStatusFilter(status: ReservationStatus, filter: ReservationStatusFilter): boolean {
  if (filter === "ALL") {
    return true;
  }
  if (filter === "CLOSED") {
    return status === "COMPLETED" || status === "CANCELLED";
  }
  return status === filter;
}

function computeDaySummary(rows: readonly { status: ReservationStatus; partySize: number }[]): ReservationDaySummary {
  let pending = 0;
  let confirmed = 0;
  let totalPax = 0;
  for (const row of rows) {
    if (row.status === "PENDING") {
      pending += 1;
    }
    if (row.status === "CONFIRMED") {
      confirmed += 1;
    }
    if (row.status !== "CANCELLED") {
      totalPax += row.partySize;
    }
  }
  return { total: rows.length, pending, confirmed, totalPax };
}

function firstIssueMessage(error: { issues: { path: PropertyKey[]; message: string }[] }): string {
  const issue = error.issues[0];
  if (!issue) {
    return "Data yang dikirim tidak valid.";
  }
  return issue.message;
}

async function findActiveOutlet(ref?: string): Promise<{
  id: string;
  tenantId: string;
  name: string;
  code: string;
} | null> {
  const where = ref
    ? {
        isActive: true,
        deletedAt: null,
        OR: [{ id: ref }, { code: { equals: ref, mode: "insensitive" as const } }],
      }
    : { isActive: true, deletedAt: null };

  const outlet = await db.outlet.findFirst({
    where,
    select: { id: true, tenantId: true, name: true, code: true },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return outlet;
}

export async function getPublicOutletInfo(ref?: string): Promise<PublicOutletInfo | null> {
  try {
    const outlet = await findActiveOutlet(ref);
    if (!outlet) {
      return null;
    }
    return { id: outlet.id, name: outlet.name, code: outlet.code };
  } catch (error) {
    throw toOrderError(error);
  }
}

export async function createReservation(input: unknown): Promise<ReservationSummary> {
  const parsed = reservationCreateSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const code = issue?.path[0] === "reservationTime" ? "RESERVATION_TIME_PAST" : "INVALID_INPUT";
    throw new OrderDomainError(code, firstIssueMessage(parsed.error));
  }

  const outlet = await findActiveOutlet(parsed.data.outletId);
  if (!outlet) {
    throw new OrderDomainError("OUTLET_NOT_FOUND");
  }

  const reservationTime = new Date(parsed.data.reservationTime);
  if (reservationTime.getTime() <= Date.now()) {
    throw new OrderDomainError("RESERVATION_TIME_PAST");
  }

  let lastViolation = false;
  for (let attempt = 0; attempt < MAX_BOOKING_CODE_ATTEMPTS; attempt += 1) {
    const bookingCode = generateBookingCode();
    try {
      const created = await db.$transaction(async (tx) => {
        const row = await tx.reservation.create({
          data: {
            bookingCode,
            outletId: outlet.id,
            customerName: parsed.data.customerName,
            customerPhone: parsed.data.customerPhone,
            partySize: parsed.data.partySize,
            reservationTime,
            notes: parsed.data.notes ?? null,
            status: "PENDING",
          },
          include: { table: { select: { code: true } } },
        });
        await tx.activityLog.create({
          data: {
            tenantId: outlet.tenantId,
            outletId: outlet.id,
            action: RESERVATION_CREATED_ACTION,
            entity: RESERVATION_ENTITY,
            entityId: row.id,
            after: {
              bookingCode: row.bookingCode,
              status: row.status,
              reservationTime: row.reservationTime.toISOString(),
            },
          },
        });
        return row;
      }, TRANSACTION_OPTIONS);

      return toSummary(created);
    } catch (error) {
      if (isBookingCodeUniqueViolation(error)) {
        lastViolation = true;
        continue;
      }
      throw toOrderError(error);
    }
  }

  if (lastViolation) {
    throw new OrderDomainError("INTERNAL_ERROR", "Gagal membuat kode reservasi. Silakan coba lagi.");
  }
  throw new OrderDomainError("INTERNAL_ERROR");
}

export async function listReservations(input: unknown): Promise<ReservationListResult> {
  const parsed = reservationListQuerySchema.safeParse(input);
  if (!parsed.success) {
    throw new OrderDomainError("INVALID_INPUT", firstIssueMessage(parsed.error));
  }

  const context = await requireOrderContext(parsed.data.outletId, "orders.manage");

  try {
    const setting = await db.outletSetting.findUnique({
      where: { outletId: context.outletId },
      select: { timezone: true },
    });
    const timezone = setting?.timezone ?? DEFAULT_TIMEZONE;
    const dateKey = parsed.data.date ?? todayDateKey(timezone);
    if (!isDateKey(dateKey)) {
      throw new OrderDomainError("INVALID_INPUT", "Format tanggal harus YYYY-MM-DD.");
    }

    const { start, end } = dayRangeInTimeZone(dateKey, timezone);
    const rows = await db.reservation.findMany({
      where: {
        outletId: context.outletId,
        reservationTime: { gte: start, lt: end },
      },
      select: SUMMARY_SELECT,
      orderBy: [{ reservationTime: "asc" }, { createdAt: "asc" }],
    });

    const filter = parsed.data.status ?? "ALL";
    const data = rows
      .filter((row) => matchesStatusFilter(row.status, filter))
      .map((row) => toSummary(row));

    return {
      data,
      summary: computeDaySummary(rows),
      dateKey,
      timezone,
    };
  } catch (error) {
    if (error instanceof OrderDomainError) {
      throw error;
    }
    throw toOrderError(error);
  }
}

async function assertTableAssignable(
  outletId: string,
  reservationId: string,
  tableId: string,
  partySize: number,
  reservationTime: Date
): Promise<void> {
  const table = await db.diningTable.findFirst({
    where: { id: tableId, outletId },
    select: { id: true, capacity: true, isActive: true },
  });
  if (!table) {
    throw new OrderDomainError("TABLE_NOT_FOUND");
  }
  if (!table.isActive) {
    throw new OrderDomainError("TABLE_STATE_CONFLICT");
  }
  if (table.capacity < partySize) {
    throw new OrderDomainError("TABLE_CAPACITY_INSUFFICIENT");
  }

  const windowStart = new Date(reservationTime.getTime() - TABLE_CONFLICT_WINDOW_MS);
  const windowEnd = new Date(reservationTime.getTime() + TABLE_CONFLICT_WINDOW_MS);
  const candidates = await db.reservation.findMany({
    where: {
      outletId,
      tableId,
      id: { not: reservationId },
      status: { in: ["CONFIRMED", "SEATED"] },
      reservationTime: { gte: windowStart, lte: windowEnd },
    },
    select: { id: true, reservationTime: true, status: true },
  });

  const conflict = findTableConflict(candidates, { id: reservationId, reservationTime });
  if (conflict) {
    throw new OrderDomainError("TABLE_CONFLICT");
  }
}

function actionLogName(action: ReservationAction): string {
  switch (action) {
    case "confirm":
      return "reservation.confirmed";
    case "checkin":
      return "reservation.checked_in";
    case "complete":
      return "reservation.completed";
    case "cancel":
      return "reservation.cancelled";
  }
}

export async function updateReservation(input: unknown): Promise<ReservationSummary> {
  const parsed = reservationActionSchema.safeParse(input);
  if (!parsed.success) {
    throw new OrderDomainError("INVALID_INPUT", firstIssueMessage(parsed.error));
  }

  const context = await requireOrderContext(parsed.data.outletId, "orders.manage");

  try {
    const row = await db.reservation.findFirst({
      where: { id: parsed.data.reservationId, outletId: context.outletId },
      include: { table: { select: { code: true } } },
    });
    if (!row) {
      throw new OrderDomainError("RESERVATION_NOT_FOUND");
    }
    if (!isReservationStatus(row.status)) {
      throw new OrderDomainError("RESERVATION_TRANSITION_INVALID");
    }

    const target = RESERVATION_ACTION_TARGET[parsed.data.action];
    if (row.status === target || !canTransitionReservation(row.status, target)) {
      throw new OrderDomainError("RESERVATION_TRANSITION_INVALID");
    }

    const nextTableId = target === "CANCELLED" ? null : (parsed.data.tableId ?? row.tableId);
    if ((target === "CONFIRMED" || target === "SEATED") && nextTableId) {
      await assertTableAssignable(
        context.outletId,
        row.id,
        nextTableId,
        row.partySize,
        row.reservationTime
      );
    }

    const updated = await db.$transaction(async (tx) => {
      const result = await tx.reservation.update({
        where: { id: row.id },
        data: { status: target, tableId: nextTableId },
        include: { table: { select: { code: true } } },
      });
      await tx.activityLog.create({
        data: {
          tenantId: context.actor.tenantId,
          outletId: context.outletId,
          userId: context.actor.userId,
          action: actionLogName(parsed.data.action),
          entity: RESERVATION_ENTITY,
          entityId: row.id,
          before: { status: row.status, tableId: row.tableId },
          after: { status: result.status, tableId: result.tableId },
        },
      });
      return result;
    }, TRANSACTION_OPTIONS);

    return toSummary(updated);
  } catch (error) {
    if (error instanceof OrderDomainError) {
      throw error;
    }
    throw toOrderError(error);
  }
}
