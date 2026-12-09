import { describe, expect, it } from "vitest";

import {
  BOOKING_CODE_PATTERN,
  generateBookingCode,
  isBookingCodeFormat,
} from "@/lib/reservation/booking-code";

describe("booking code", () => {
  it("generates codes in the RSV-XXXX format", () => {
    for (let index = 0; index < 50; index += 1) {
      const code = generateBookingCode();
      expect(code).toMatch(BOOKING_CODE_PATTERN);
      expect(isBookingCodeFormat(code)).toBe(true);
    }
  });

  it("uses exactly four alphanumeric characters after the prefix", () => {
    const code = generateBookingCode();
    expect(code.startsWith("RSV-")).toBe(true);
    expect(code.slice(4)).toHaveLength(4);
    expect(code.slice(4)).toMatch(/^[A-Z0-9]{4}$/);
  });

  it("does not repeat the same code on every call", () => {
    const codes = new Set(Array.from({ length: 20 }, () => generateBookingCode()));
    expect(codes.size).toBeGreaterThan(1);
  });

  it("rejects malformed codes", () => {
    expect(isBookingCodeFormat("RSV-ABC")).toBe(false);
    expect(isBookingCodeFormat("RSV-abc1")).toBe(false);
    expect(isBookingCodeFormat("BOOK-1234")).toBe(false);
    expect(isBookingCodeFormat("")).toBe(false);
  });
});
