import { format, parseISO, isValid } from "date-fns";
import { FIXED_TODAY, SERVICE_TARGET_WORKING_DAYS, type ServiceType } from "@/config/business";

const ISO_DATE_PREFIX_RE = /^(\d{4})-(\d{2})-(\d{2})/;

/**
 * Parses a Date or YYYY-MM-DD / ISO string into a UTC-midnight Date for date-only arithmetic.
 */
export function toUtcDateOnly(input: Date | string): Date {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) {
      throw new Error("Invalid Date provided");
    }
    return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()));
  }

  const trimmed = input.trim();
  const match = ISO_DATE_PREFIX_RE.exec(trimmed);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const parsed = parseISO(`${match[1]}-${match[2]}-${match[3]}`);
    if (!isValid(parsed)) {
      throw new Error(`Invalid date string: ${input}`);
    }
    return new Date(Date.UTC(year, month - 1, day));
  }

  const fallback = new Date(trimmed);
  if (Number.isNaN(fallback.getTime())) {
    throw new Error(`Invalid date string: ${input}`);
  }
  return new Date(Date.UTC(fallback.getUTCFullYear(), fallback.getUTCMonth(), fallback.getUTCDate()));
}

/**
 * Converts a Date or date string into a canonical YYYY-MM-DD string in UTC.
 */
export function toDateKey(input: Date | string): string {
  const utc = toUtcDateOnly(input);
  const year = utc.getUTCFullYear();
  const month = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const day = String(utc.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Formats a date-only value consistently without local timezone drift.
 */
export function formatDisplayDate(input: Date | string): string {
  const utc = toUtcDateOnly(input);
  const localSafe = new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
  return format(localSafe, "MMM d, yyyy");
}

/**
 * Formats a full timestamp for audit history entries.
 */
export function formatDisplayDateTime(input: Date | string): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid timestamp: ${String(input)}`);
  }
  return format(date, "MMM d, yyyy, HH:mm");
}

/**
 * Returns true for Monday through Friday (working days). Public holidays are ignored.
 */
export function isWorkingDay(input: Date | string): boolean {
  const utc = toUtcDateOnly(input);
  const dayOfWeek = utc.getUTCDay();
  return dayOfWeek !== 0 && dayOfWeek !== 6;
}

/**
 * Advances by N working days. Day 1 is the first working day strictly AFTER startDate.
 */
export function addWorkingDays(startDate: Date | string, workingDays: number): Date {
  if (!Number.isInteger(workingDays) || workingDays < 0) {
    throw new Error(`workingDays must be a non-negative integer, received ${workingDays}`);
  }

  const cursor = toUtcDateOnly(startDate);
  if (workingDays === 0) {
    return cursor;
  }

  let remaining = workingDays;
  while (remaining > 0) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (isWorkingDay(cursor)) {
      remaining -= 1;
    }
  }
  return cursor;
}

/**
 * Calculates the service deadline where Day 1 is the first working day after receivedOn.
 */
export function calculateDueDate(receivedOn: Date | string, service: ServiceType): Date {
  const targetDays = SERVICE_TARGET_WORKING_DAYS[service];
  return addWorkingDays(receivedOn, targetDays);
}

/**
 * Counts working days from referenceDate (defaults to FIXED_TODAY) to dueDate.
 * Returns 0 if due today, positive if due in the future, negative if overdue.
 */
export function getWorkingDaysUntilDue(
  dueDate: Date | string,
  referenceDate: Date | string = FIXED_TODAY
): number {
  const due = toUtcDateOnly(dueDate);
  const ref = toUtcDateOnly(referenceDate);

  if (due.getTime() === ref.getTime()) {
    return 0;
  }

  if (due.getTime() > ref.getTime()) {
    let count = 0;
    const cursor = new Date(ref.getTime());
    while (cursor.getTime() < due.getTime()) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      if (isWorkingDay(cursor)) {
        count += 1;
      }
    }
    return count;
  }

  let overdueCount = 0;
  const cursor = new Date(due.getTime());
  while (cursor.getTime() < ref.getTime()) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (isWorkingDay(cursor)) {
      overdueCount += 1;
    }
  }
  return -overdueCount;
}

/**
 * Counts elapsed working days from startDate to referenceDate (defaults to FIXED_TODAY).
 */
export function getWorkingDaysElapsed(
  startDate: Date | string,
  referenceDate: Date | string = FIXED_TODAY
): number {
  const start = toUtcDateOnly(startDate);
  const ref = toUtcDateOnly(referenceDate);

  if (ref.getTime() <= start.getTime()) {
    return 0;
  }

  let count = 0;
  const cursor = new Date(start.getTime());
  while (cursor.getTime() < ref.getTime()) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (isWorkingDay(cursor)) {
      count += 1;
    }
  }
  return count;
}

/**
 * Returns calendar-day difference (target - referenceDate). Negative if target is in the past.
 */
export function getCalendarDaysUntil(
  targetDate: Date | string,
  referenceDate: Date | string = FIXED_TODAY
): number {
  const target = toUtcDateOnly(targetDate);
  const ref = toUtcDateOnly(referenceDate);
  const msPerDay = 86_400_000;
  return Math.round((target.getTime() - ref.getTime()) / msPerDay);
}
