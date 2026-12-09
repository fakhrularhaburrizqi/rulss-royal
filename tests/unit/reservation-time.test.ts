import { describe, expect, it } from "vitest";

import {
  dateKeyInTimeZone,
  dayRangeInTimeZone,
  isDateKey,
  todayDateKey,
} from "@/lib/reservation/time";
import { buildWhatsAppLink, normalizePhoneForWhatsApp } from "@/lib/utils/whatsapp";

describe("reservation time helpers", () => {
  it("computes the outlet-local day range in UTC", () => {
    const { start, end } = dayRangeInTimeZone("2026-11-13", "Asia/Jakarta");
    expect(start.toISOString()).toBe("2026-11-12T17:00:00.000Z");
    expect(end.toISOString()).toBe("2026-11-13T17:00:00.000Z");
  });

  it("handles the start of a year in Jakarta time", () => {
    const { start, end } = dayRangeInTimeZone("2027-01-01", "Asia/Jakarta");
    expect(start.toISOString()).toBe("2026-12-31T17:00:00.000Z");
    expect(end.toISOString()).toBe("2027-01-01T17:00:00.000Z");
  });

  it("validates date keys", () => {
    expect(isDateKey("2026-11-13")).toBe(true);
    expect(isDateKey("2026-11-31")).toBe(false);
    expect(isDateKey("2026-13-01")).toBe(false);
    expect(isDateKey("13-11-2026")).toBe(false);
    expect(isDateKey("2026-11-1")).toBe(false);
    expect(() => dayRangeInTimeZone("bogus", "Asia/Jakarta")).toThrow();
  });

  it("formats a date back into its date key for the given time zone", () => {
    const instant = new Date("2026-11-12T18:30:00.000Z");
    expect(dateKeyInTimeZone(instant, "Asia/Jakarta")).toBe("2026-11-13");
    expect(dateKeyInTimeZone(instant, "UTC")).toBe("2026-11-12");
    expect(todayDateKey("Asia/Jakarta", instant)).toBe("2026-11-13");
  });
});

describe("whatsapp helpers", () => {
  it("normalizes Indonesian local numbers to the 62 format", () => {
    expect(normalizePhoneForWhatsApp("0812-3456 7890")).toBe("6281234567890");
    expect(normalizePhoneForWhatsApp("+62 812 3456 7890")).toBe("6281234567890");
    expect(normalizePhoneForWhatsApp("006281234567890")).toBe("6281234567890");
    expect(normalizePhoneForWhatsApp("6281234567890")).toBe("6281234567890");
  });

  it("builds a wa.me link with an encoded preset message", () => {
    const link = buildWhatsAppLink("081234567890", "Halo, reservasi RSV-AB12");
    expect(link.startsWith("https://wa.me/6281234567890?text=")).toBe(true);
    expect(link).toContain(encodeURIComponent("Halo, reservasi RSV-AB12"));
    expect(buildWhatsAppLink("081234567890")).toBe("https://wa.me/6281234567890");
  });
});
