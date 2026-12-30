import { describe, expect, it } from "vitest";
import { FIXED_TODAY } from "@/config/business";
import { calculateOrderRisk } from "@/domain/order-risk";

describe("calculateOrderRisk", () => {
  it("marks non-delivered orders with dueDate before FIXED_TODAY as LATE", () => {
    const result = calculateOrderRisk({
      stage: "SUBMITTED",
      dueDate: "2027-01-08",
      referenceDate: FIXED_TODAY,
    });
    expect(result.risk).toBe("LATE");
    expect(result.workingDaysUntilDue).toBe(-1);
  });

  it("marks orders due today as AT_RISK with 0 working days remaining", () => {
    const result = calculateOrderRisk({
      stage: "DOCS_CHECKED",
      dueDate: "2027-01-11",
      referenceDate: FIXED_TODAY,
    });
    expect(result.risk).toBe("AT_RISK");
    expect(result.workingDaysUntilDue).toBe(0);
  });

  it("marks orders due in 1 working day as AT_RISK", () => {
    const result = calculateOrderRisk({
      stage: "RECEIVED",
      dueDate: "2027-01-12",
      referenceDate: FIXED_TODAY,
    });
    expect(result.risk).toBe("AT_RISK");
    expect(result.workingDaysUntilDue).toBe(1);
  });

  it("marks orders due in 2 working days as AT_RISK", () => {
    const result = calculateOrderRisk({
      stage: "RECEIVED",
      dueDate: "2027-01-13",
      referenceDate: FIXED_TODAY,
    });
    expect(result.risk).toBe("AT_RISK");
    expect(result.workingDaysUntilDue).toBe(2);
  });

  it("marks orders due beyond 2 working days as ON_TRACK", () => {
    const result = calculateOrderRisk({
      stage: "SUBMITTED",
      dueDate: "2027-01-14",
      referenceDate: FIXED_TODAY,
    });
    expect(result.risk).toBe("ON_TRACK");
    expect(result.workingDaysUntilDue).toBe(3);
  });

  it("never marks DELIVERED orders as LATE or AT_RISK even if due date is in the past", () => {
    const result = calculateOrderRisk({
      stage: "DELIVERED",
      dueDate: "2026-12-30",
      referenceDate: FIXED_TODAY,
    });
    expect(result.risk).toBe("DELIVERED");
  });

  it("retains calculated due date risk for ON_HOLD orders without pausing deadlines", () => {
    const lateHeld = calculateOrderRisk({
      stage: "ON_HOLD",
      dueDate: "2027-01-06",
      referenceDate: FIXED_TODAY,
    });
    expect(lateHeld.risk).toBe("LATE");
    expect(lateHeld.workingDaysUntilDue).toBe(-3);
  });
});
