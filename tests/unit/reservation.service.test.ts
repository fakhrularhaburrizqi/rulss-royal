import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

import { db } from "@/lib/db";
import { requireOrderContext, type OrderContext } from "@/lib/order/context";
import {
  createReservation,
  listReservations,
  updateReservation,
} from "@/lib/services/reservation.service";

vi.mock("@/lib/order/context", () => ({
  requireOrderContext: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    outlet: { findFirst: vi.fn() },
    outletSetting: { findUnique: vi.fn() },
    reservation: {
      create: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    diningTable: { findFirst: vi.fn() },
    activityLog: { create: vi.fn() },
    $transaction: vi.fn(),
  },
}));

const mockedRequireOrderContext = vi.mocked(requireOrderContext);
const mockedOutletFindFirst = db.outlet.findFirst as unknown as Mock;
const mockedOutletSettingFindUnique = db.outletSetting.findUnique as unknown as Mock;
const mockedReservationCreate = db.reservation.create as unknown as Mock;
const mockedReservationFindFirst = db.reservation.findFirst as unknown as Mock;
const mockedReservationFindMany = db.reservation.findMany as unknown as Mock;
const mockedReservationUpdate = db.reservation.update as unknown as Mock;
const mockedDiningTableFindFirst = db.diningTable.findFirst as unknown as Mock;
const mockedActivityLogCreate = db.activityLog.create as unknown as Mock;
const mockedTransaction = db.$transaction as unknown as Mock;

const tx = {
  reservation: { create: vi.fn(), update: vi.fn() },
  activityLog: { create: vi.fn() },
};

const contextResult: OrderContext = {
  actor: { userId: "user-1", tenantId: "tenant-1" },
  outletId: "outlet-1",
};

const outletRecord = {
  id: "outlet-1",
  tenantId: "tenant-1",
  name: "Outlet Utama",
  code: "main",
};

const FUTURE_ISO = new Date(Date.now() + 60 * 60 * 1000).toISOString();

function createInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    customerName: "Budi Santoso",
    customerPhone: "081234567890",
    partySize: 4,
    reservationTime: FUTURE_ISO,
    ...overrides,
  };
}

function actionInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    outletId: "outlet-1",
    reservationId: "resv-1",
    action: "confirm",
    tableId: "table-1",
    ...overrides,
  };
}

function reservationRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "resv-1",
    bookingCode: "RSV-AB12",
    outletId: "outlet-1",
    customerName: "Budi Santoso",
    customerPhone: "081234567890",
    partySize: 4,
    reservationTime: new Date(FUTURE_ISO),
    notes: null,
    status: "PENDING",
    tableId: null,
    createdAt: new Date("2026-11-13T01:00:00.000Z"),
    table: null,
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedRequireOrderContext.mockResolvedValue(contextResult);
  mockedTransaction.mockImplementation(async (fn: (client: typeof tx) => unknown) => fn(tx));
  tx.reservation.create.mockResolvedValue(reservationRow());
  tx.reservation.update.mockResolvedValue(
    reservationRow({ status: "CONFIRMED", tableId: "table-1", table: { code: "T01" } })
  );
  tx.activityLog.create.mockResolvedValue({});
});

describe("createReservation", () => {
  it("rejects a reservation time in the past with RESERVATION_TIME_PAST", async () => {
    await expect(
      createReservation(createInput({ reservationTime: new Date(Date.now() - 60_000).toISOString() }))
    ).rejects.toMatchObject({ code: "RESERVATION_TIME_PAST" });
    expect(mockedReservationCreate).not.toHaveBeenCalled();
  });

  it("rejects a party size below 1 with INVALID_INPUT", async () => {
    await expect(createReservation(createInput({ partySize: 0 }))).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
    expect(mockedReservationCreate).not.toHaveBeenCalled();
  });

  it("maps a malformed phone number to INVALID_INPUT with a field message", async () => {
    await expect(createReservation(createInput({ customerPhone: "abc" }))).rejects.toMatchObject({
      code: "INVALID_INPUT",
      message: expect.stringContaining("Nomor WhatsApp"),
    });
  });

  it("reports OUTLET_NOT_FOUND when no active outlet matches", async () => {
    mockedOutletFindFirst.mockResolvedValue(null);
    await expect(createReservation(createInput({ outletId: "missing" }))).rejects.toMatchObject({
      code: "OUTLET_NOT_FOUND",
    });
  });

  it("creates a PENDING reservation with a booking code and activity log", async () => {
    mockedOutletFindFirst.mockResolvedValue(outletRecord);

    const result = await createReservation(createInput());

    expect(result.status).toBe("PENDING");
    expect(result.bookingCode).toMatch(/^RSV-[A-Z0-9]{4}$/);
    expect(tx.reservation.create).toHaveBeenCalledTimes(1);
    const data = (tx.reservation.create as Mock).mock.calls[0][0].data;
    expect(data.status).toBe("PENDING");
    expect(data.outletId).toBe("outlet-1");
    expect(data.reservationTime).toBeInstanceOf(Date);
    expect(tx.activityLog.create).toHaveBeenCalledTimes(1);
    expect((tx.activityLog.create as Mock).mock.calls[0][0].data.action).toBe(
      "reservation.created"
    );
  });

  it("retries when the generated booking code collides", async () => {
    mockedOutletFindFirst.mockResolvedValue(outletRecord);
    tx.reservation.create
      .mockRejectedValueOnce({ code: "P2002", meta: { target: "bookingCode" } })
      .mockResolvedValueOnce(reservationRow({ bookingCode: "RSV-ZZ99" }));

    const result = await createReservation(createInput());

    expect(result.bookingCode).toBe("RSV-ZZ99");
    expect(tx.reservation.create).toHaveBeenCalledTimes(2);
  });
});

describe("updateReservation - table allocation conflicts", () => {
  it("authorizes with orders.manage", async () => {
    mockedReservationFindFirst.mockResolvedValue(reservationRow());
    mockedDiningTableFindFirst.mockResolvedValue({ id: "table-1", capacity: 8, isActive: true });
    mockedReservationFindMany.mockResolvedValue([]);

    await updateReservation(actionInput());

    expect(mockedRequireOrderContext).toHaveBeenCalledWith("outlet-1", "orders.manage");
  });

  it("throws RESERVATION_NOT_FOUND for an unknown reservation", async () => {
    mockedReservationFindFirst.mockResolvedValue(null);
    await expect(updateReservation(actionInput())).rejects.toMatchObject({
      code: "RESERVATION_NOT_FOUND",
    });
  });

  it("rejects an impossible status transition", async () => {
    mockedReservationFindFirst.mockResolvedValue(reservationRow({ status: "COMPLETED" }));
    await expect(updateReservation(actionInput())).rejects.toMatchObject({
      code: "RESERVATION_TRANSITION_INVALID",
    });
    expect(mockedReservationUpdate).not.toHaveBeenCalled();
  });

  it("rejects a table whose capacity is below the party size", async () => {
    mockedReservationFindFirst.mockResolvedValue(reservationRow({ partySize: 6 }));
    mockedDiningTableFindFirst.mockResolvedValue({ id: "table-1", capacity: 4, isActive: true });

    await expect(updateReservation(actionInput())).rejects.toMatchObject({
      code: "TABLE_CAPACITY_INSUFFICIENT",
    });
    expect(mockedReservationFindMany).not.toHaveBeenCalled();
    expect(mockedTransaction).not.toHaveBeenCalled();
  });

  it("rejects an inactive or foreign table", async () => {
    mockedReservationFindFirst.mockResolvedValue(reservationRow());
    mockedDiningTableFindFirst.mockResolvedValue(null);
    await expect(updateReservation(actionInput())).rejects.toMatchObject({
      code: "TABLE_NOT_FOUND",
    });

    mockedDiningTableFindFirst.mockResolvedValue({ id: "table-1", capacity: 8, isActive: false });
    await expect(updateReservation(actionInput())).rejects.toMatchObject({
      code: "TABLE_STATE_CONFLICT",
    });
  });

  it("blocks allocation when another CONFIRMED reservation occupies the table within 2 hours", async () => {
    mockedReservationFindFirst.mockResolvedValue(reservationRow());
    mockedDiningTableFindFirst.mockResolvedValue({ id: "table-1", capacity: 8, isActive: true });
    mockedReservationFindMany.mockResolvedValue([
      {
        id: "resv-other",
        reservationTime: new Date(Date.now() + 30 * 60 * 1000),
        status: "CONFIRMED",
      },
    ]);

    await expect(updateReservation(actionInput())).rejects.toMatchObject({
      code: "TABLE_CONFLICT",
    });
    expect(mockedTransaction).not.toHaveBeenCalled();
  });

  it("queries the conflict window around the reservation time", async () => {
    const reservationTime = new Date("2026-11-13T18:00:00.000Z");
    mockedReservationFindFirst.mockResolvedValue(
      reservationRow({ status: "PENDING", reservationTime })
    );
    mockedDiningTableFindFirst.mockResolvedValue({ id: "table-1", capacity: 8, isActive: true });
    mockedReservationFindMany.mockResolvedValue([]);

    await updateReservation(actionInput());

    const where = (mockedReservationFindMany as Mock).mock.calls[0][0].where;
    expect(where.tableId).toBe("table-1");
    expect(where.status).toEqual({ in: ["CONFIRMED", "SEATED"] });
    expect(where.reservationTime.gte.toISOString()).toBe("2026-11-13T16:00:00.000Z");
    expect(where.reservationTime.lte.toISOString()).toBe("2026-11-13T20:00:00.000Z");
  });

  it("confirms with the allocated table and writes an activity log on success", async () => {
    mockedReservationFindFirst.mockResolvedValue(reservationRow());
    mockedDiningTableFindFirst.mockResolvedValue({ id: "table-1", capacity: 8, isActive: true });
    mockedReservationFindMany.mockResolvedValue([]);

    const result = await updateReservation(actionInput());

    expect(result.status).toBe("CONFIRMED");
    expect(result.tableCode).toBe("T01");
    expect(tx.reservation.update).toHaveBeenCalledTimes(1);
    const updateData = (tx.reservation.update as Mock).mock.calls[0][0].data;
    expect(updateData).toEqual({ status: "CONFIRMED", tableId: "table-1" });
    expect(tx.activityLog.create).toHaveBeenCalledTimes(1);
  });

  it("clears the table allocation when cancelling", async () => {
    mockedReservationFindFirst.mockResolvedValue(
      reservationRow({ status: "CONFIRMED", tableId: "table-1" })
    );
    tx.reservation.update.mockResolvedValue(
      reservationRow({ status: "CANCELLED", tableId: null })
    );

    const result = await updateReservation(actionInput({ action: "cancel", tableId: undefined }));

    expect(result.status).toBe("CANCELLED");
    expect(result.tableId).toBeNull();
    const updateData = (tx.reservation.update as Mock).mock.calls[0][0].data;
    expect(updateData.tableId).toBeNull();
    expect(mockedReservationFindMany).not.toHaveBeenCalled();
  });
});

describe("listReservations", () => {
  it("rejects an unknown status filter", async () => {
    await expect(
      listReservations({ outletId: "outlet-1", status: "OPEN" })
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    expect(mockedRequireOrderContext).not.toHaveBeenCalled();
  });

  it("computes the day summary and applies the CLOSED filter", async () => {
    mockedOutletSettingFindUnique.mockResolvedValue({ timezone: "Asia/Jakarta" });
    mockedReservationFindMany.mockResolvedValue([
      reservationRow({ id: "r1", bookingCode: "RSV-AAAA", status: "PENDING", partySize: 2 }),
      reservationRow({ id: "r2", bookingCode: "RSV-BBBB", status: "CONFIRMED", partySize: 3 }),
      reservationRow({ id: "r3", bookingCode: "RSV-CCCC", status: "SEATED", partySize: 4 }),
      reservationRow({ id: "r4", bookingCode: "RSV-DDDD", status: "COMPLETED", partySize: 5 }),
      reservationRow({ id: "r5", bookingCode: "RSV-EEEE", status: "CANCELLED", partySize: 6 }),
    ]);

    const result = await listReservations({ outletId: "outlet-1", status: "CLOSED" });

    expect(result.summary).toEqual({ total: 5, pending: 1, confirmed: 1, totalPax: 14 });
    expect(result.data.map((row) => row.id)).toEqual(["r4", "r5"]);
    expect(result.dateKey).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(result.timezone).toBe("Asia/Jakarta");
  });

  it("returns every reservation when the filter is ALL", async () => {
    mockedOutletSettingFindUnique.mockResolvedValue(null);
    mockedReservationFindMany.mockResolvedValue([
      reservationRow({ id: "r1", status: "PENDING" }),
      reservationRow({ id: "r2", status: "CANCELLED" }),
    ]);

    const result = await listReservations({ outletId: "outlet-1" });

    expect(result.data).toHaveLength(2);
    expect(result.timezone).toBe("Asia/Jakarta");
    expect(mockedRequireOrderContext).toHaveBeenCalledWith("outlet-1", "orders.manage");
  });
});
