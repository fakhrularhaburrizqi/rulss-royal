const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const DAY_PART_FORMATTERS = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = DAY_PART_FORMATTERS.get(timeZone);
  if (cached) {
    return cached;
  }
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  DAY_PART_FORMATTERS.set(timeZone, formatter);
  return formatter;
}

function timeZoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = getFormatter(timeZone).formatToParts(instant);
  const values: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = Number(part.value);
    }
  }
  const asUtc = Date.UTC(
    values.year ?? 1970,
    (values.month ?? 1) - 1,
    values.day ?? 1,
    values.hour === 24 ? 0 : (values.hour ?? 0),
    values.minute ?? 0,
    values.second ?? 0
  );
  return asUtc - instant.getTime();
}

export function isDateKey(value: string): boolean {
  if (!DATE_KEY_PATTERN.test(value)) {
    return false;
  }
  const [year, month, day] = value.split("-").map(Number);
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

export function dateKeyInTimeZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function todayDateKey(timeZone: string, now: Date = new Date()): string {
  return dateKeyInTimeZone(now, timeZone);
}

export function dayRangeInTimeZone(
  dateKey: string,
  timeZone: string
): { start: Date; end: Date } {
  if (!isDateKey(dateKey)) {
    throw new Error("Tanggal tidak valid");
  }
  const [year, month, day] = dateKey.split("-").map(Number);
  const midday = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const offset = timeZoneOffsetMs(midday, timeZone);
  const startMs = Date.UTC(year, month - 1, day, 0, 0, 0) - offset;
  const endMs = Date.UTC(year, month - 1, day + 1, 0, 0, 0) - offset;
  return { start: new Date(startMs), end: new Date(endMs) };
}
