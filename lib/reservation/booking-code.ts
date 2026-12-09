import crypto from "node:crypto";

export const BOOKING_CODE_PREFIX = "RSV";
export const BOOKING_CODE_PATTERN = /^RSV-[A-Z0-9]{4}$/;

const BOOKING_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const BOOKING_CODE_SUFFIX_LENGTH = 4;

export function generateBookingCode(): string {
  let suffix = "";
  for (let index = 0; index < BOOKING_CODE_SUFFIX_LENGTH; index += 1) {
    const position = crypto.randomInt(BOOKING_CODE_ALPHABET.length);
    suffix += BOOKING_CODE_ALPHABET[position];
  }
  return `${BOOKING_CODE_PREFIX}-${suffix}`;
}

export function isBookingCodeFormat(value: string): boolean {
  return BOOKING_CODE_PATTERN.test(value);
}
