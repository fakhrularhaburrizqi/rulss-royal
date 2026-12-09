import { describe, expect, it } from "vitest";

import {
  reservationActionSchema,
  reservationCreateSchema,
  reservationListQuerySchema,
} from "@/lib/validators/reservation.validator";

function futureIso(offsetMs = 60 * 60 * 1000): string {
  return new Date(Date.now() + offsetMs).toISOString();
}

function validPayload() {
  return {
    customerName: "Budi Santoso",
    customerPhone: "081234567890",
    partySize: 4,
    reservationTime: futureIso(),
    notes: "Meja dekat jendela",
  };
}

describe("reservationCreateSchema", () => {
  it("accepts a valid reservation payload", () => {
    const result = reservationCreateSchema.safeParse(validPayload());
    expect(result.success).toBe(true);
  });

  it("normalizes spaces and dashes in the phone number", () => {
    const result = reservationCreateSchema.safeParse({
      ...validPayload(),
      customerPhone: "0812 3456-7890",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.customerPhone).toBe("081234567890");
    }
  });

  it("drops empty notes into undefined", () => {
    const result = reservationCreateSchema.safeParse({ ...validPayload(), notes: "   " });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.notes).toBeUndefined();
    }
  });

  it("rejects a reservation time in the past", () => {
    const result = reservationCreateSchema.safeParse({
      ...validPayload(),
      reservationTime: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain("sudah lewat");
    }
  });

  it("rejects a reservation time that is exactly now", () => {
    const now = new Date();
    const result = reservationCreateSchema.safeParse({
      ...validPayload(),
      reservationTime: now.toISOString(),
    });
    expect(result.success).toBe(false);
  });

  it("rejects party size below 1", () => {
    for (const partySize of [0, -3]) {
      const result = reservationCreateSchema.safeParse({ ...validPayload(), partySize });
      expect(result.success).toBe(false);
    }
  });

  it("rejects non-integer or oversized party size", () => {
    expect(reservationCreateSchema.safeParse({ ...validPayload(), partySize: 2.5 }).success).toBe(
      false
    );
    expect(reservationCreateSchema.safeParse({ ...validPayload(), partySize: 51 }).success).toBe(
      false
    );
  });

  it("rejects names shorter than 2 characters", () => {
    const result = reservationCreateSchema.safeParse({ ...validPayload(), customerName: "B" });
    expect(result.success).toBe(false);
  });

  it("rejects malformed phone numbers", () => {
    for (const customerPhone of ["0812", "not-a-phone", "+62-abc"]) {
      const result = reservationCreateSchema.safeParse({ ...validPayload(), customerPhone });
      expect(result.success).toBe(false);
    }
  });

  it("rejects unknown fields", () => {
    const result = reservationCreateSchema.safeParse({ ...validPayload(), tableId: "x" });
    expect(result.success).toBe(false);
  });

  it("makes outletId optional so the public form can omit it", () => {
    expect(reservationCreateSchema.safeParse(validPayload()).success).toBe(true);
    expect(
      reservationCreateSchema.safeParse({ ...validPayload(), outletId: "outlet-1" }).success
    ).toBe(true);
  });
});

describe("reservationListQuerySchema", () => {
  it("accepts outletId with optional date and status", () => {
    expect(
      reservationListQuerySchema.safeParse({ outletId: "outlet-1", date: "2026-11-13" }).success
    ).toBe(true);
    expect(reservationListQuerySchema.safeParse({ outletId: "outlet-1" }).success).toBe(true);
  });

  it("accepts every documented status filter", () => {
    for (const status of ["ALL", "PENDING", "CONFIRMED", "SEATED", "CLOSED"]) {
      expect(reservationListQuerySchema.safeParse({ outletId: "o", status }).success).toBe(true);
    }
  });

  it("rejects a malformed date or unknown status", () => {
    expect(
      reservationListQuerySchema.safeParse({ outletId: "o", date: "13-11-2026" }).success
    ).toBe(false);
    expect(reservationListQuerySchema.safeParse({ outletId: "o", status: "OPEN" }).success).toBe(
      false
    );
  });

  it("requires outletId", () => {
    expect(reservationListQuerySchema.safeParse({}).success).toBe(false);
  });
});

describe("reservationActionSchema", () => {
  it("accepts every admin action", () => {
    for (const action of ["confirm", "checkin", "complete", "cancel"]) {
      const result = reservationActionSchema.safeParse({
        outletId: "outlet-1",
        reservationId: "resv-1",
        action,
      });
      expect(result.success).toBe(true);
    }
  });

  it("accepts an optional tableId for allocation", () => {
    const result = reservationActionSchema.safeParse({
      outletId: "outlet-1",
      reservationId: "resv-1",
      action: "confirm",
      tableId: "table-1",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an unknown action or missing ids", () => {
    expect(
      reservationActionSchema.safeParse({
        outletId: "outlet-1",
        reservationId: "resv-1",
        action: "seat",
      }).success
    ).toBe(false);
    expect(
      reservationActionSchema.safeParse({ outletId: "", reservationId: "resv-1", action: "confirm" })
        .success
    ).toBe(false);
  });
});
