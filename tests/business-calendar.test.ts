import { describe, expect, it } from "vitest";
import { FIXED_TODAY } from "@/config/business";
import {
  addWorkingDays,
  calculateDueDate,
  getWorkingDaysElapsed,
  getWorkingDaysUntilDue,
  isWorkingDay,
  toDateKey,
} from "@/domain/business-calendar";

describe("business-calendar", () => {
  it("identifies Monday-Friday as working days and weekends as non-working days", () => {
    expect(isWorkingDay("2027-01-08")).toBe(true); // Friday
    expect(isWorkingDay("2027-01-09")).toBe(false); // Saturday
    expect(isWorkingDay("2027-01-10")).toBe(false); // Sunday
    expect(isWorkingDay("2027-01-11")).toBe(true); // Monday
  });

  it("treats Day 1 as the first working day strictly after receivedOn (Friday -> Monday)", () => {
    const day1FromFriday = addWorkingDays("2027-01-08", 1);
    expect(toDateKey(day1FromFriday)).toBe("2027-01-11");
  });

  it("skips weekends when starting on Saturday or Sunday", () => {
    expect(toDateKey(addWorkingDays("2027-01-02", 1))).toBe("2027-01-04"); // Sat -> Mon
    expect(toDateKey(addWorkingDays("2027-01-03", 1))).toBe("2027-01-04"); // Sun -> Mon
  });

  it("calculates correct service target due dates (10, 7, and 3 working days)", () => {
    // FINGERPRINT (3 working days): Fri Jan 8 -> Mon 11, Tue 12, Wed 13
    expect(toDateKey(calculateDueDate("2027-01-08", "FINGERPRINT"))).toBe("2027-01-13");

    // APOSTILLE (7 working days): Thu Dec 31 -> Fri 1, Mon 4, Tue 5, Wed 6, Thu 7, Fri 8, Mon 11
    expect(toDateKey(calculateDueDate("2026-12-31", "APOSTILLE"))).toBe("2027-01-11");

    // POLICE_CERT (10 working days): Sat Jan 2 -> Mon 4..Fri 8 (5), Mon 11..Fri 15 (10)
    expect(toDateKey(calculateDueDate("2027-01-02", "POLICE_CERT"))).toBe("2027-01-15");

    // POLICE_CERT (10 working days) received Thu Dec 24 -> Thu Jan 7 (public holidays ignored)
    expect(toDateKey(calculateDueDate("2026-12-24", "POLICE_CERT"))).toBe("2027-01-07");
  });

  it("computes working days until due relative to FIXED_TODAY (2027-01-11)", () => {
    expect(getWorkingDaysUntilDue("2027-01-11", FIXED_TODAY)).toBe(0);
    expect(getWorkingDaysUntilDue("2027-01-12", FIXED_TODAY)).toBe(1);
    expect(getWorkingDaysUntilDue("2027-01-13", FIXED_TODAY)).toBe(2);
    expect(getWorkingDaysUntilDue("2027-01-15", FIXED_TODAY)).toBe(4);
    expect(getWorkingDaysUntilDue("2027-01-08", FIXED_TODAY)).toBe(-1); // Friday before Monday
    expect(getWorkingDaysUntilDue("2027-01-07", FIXED_TODAY)).toBe(-2); // Thursday before Monday
  });

  it("computes elapsed working days in current stage", () => {
    expect(getWorkingDaysElapsed("2027-01-11", FIXED_TODAY)).toBe(0);
    expect(getWorkingDaysElapsed("2027-01-08", FIXED_TODAY)).toBe(1);
    expect(getWorkingDaysElapsed("2027-01-04", FIXED_TODAY)).toBe(5);
    expect(getWorkingDaysElapsed("2026-12-30", FIXED_TODAY)).toBe(8);
  });
});
