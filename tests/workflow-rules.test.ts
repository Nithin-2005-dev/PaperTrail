import { describe, expect, it } from "vitest";
import {
  normalizeEmail,
  validateAdvanceTransition,
  validateHoldTransition,
  validateReleaseTransition,
} from "@/domain/order-rules";

describe("workflow rules", () => {
  it("normalizes emails by trimming whitespace and lowercasing", () => {
    expect(normalizeEmail("Mei.Tanaka@Example.com ")).toBe("mei.tanaka@example.com");
  });

  it("allows valid sequential next-stage transitions", () => {
    expect(validateAdvanceTransition("RECEIVED", "DOCS_CHECKED")).toEqual({
      ok: true,
      previousStage: "RECEIVED",
      newStage: "DOCS_CHECKED",
    });
    expect(validateAdvanceTransition("DOCS_CHECKED", "SUBMITTED")).toEqual({
      ok: true,
      previousStage: "DOCS_CHECKED",
      newStage: "SUBMITTED",
    });
    expect(validateAdvanceTransition("SUBMITTED")).toEqual({
      ok: true,
      previousStage: "SUBMITTED",
      newStage: "ISSUED",
    });
    expect(validateAdvanceTransition("ISSUED", "DELIVERED")).toEqual({
      ok: true,
      previousStage: "ISSUED",
      newStage: "DELIVERED",
    });
  });

  it("rejects skipped-stage transitions", () => {
    const res = validateAdvanceTransition("RECEIVED", "SUBMITTED");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(400);
      expect(res.code).toBe("STAGE_SKIP_REJECTED");
    }
  });

  it("rejects backward transitions", () => {
    const res = validateAdvanceTransition("SUBMITTED", "DOCS_CHECKED");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(400);
      expect(res.code).toBe("BACKWARD_TRANSITION_REJECTED");
    }
  });

  it("rejects advancing a delivered order or an order on hold", () => {
    const deliveredRes = validateAdvanceTransition("DELIVERED");
    expect(deliveredRes.ok).toBe(false);
    if (!deliveredRes.ok) expect(deliveredRes.code).toBe("ORDER_DELIVERED");

    const holdRes = validateAdvanceTransition("ON_HOLD");
    expect(holdRes.ok).toBe(false);
    if (!holdRes.ok) expect(holdRes.code).toBe("ORDER_ON_HOLD");
  });

  it("validates hold operation and rejects empty reason or delivered/held orders", () => {
    const valid = validateHoldTransition("DOCS_CHECKED", "  Missing signature on form  ");
    expect(valid).toEqual({
      ok: true,
      previousStage: "DOCS_CHECKED",
      heldFrom: "DOCS_CHECKED",
      newStage: "ON_HOLD",
      holdReason: "Missing signature on form",
    });

    const missingReason = validateHoldTransition("RECEIVED", "   ");
    expect(missingReason.ok).toBe(false);
    if (!missingReason.ok) {
      expect(missingReason.status).toBe(400);
      expect(missingReason.code).toBe("HOLD_REASON_REQUIRED");
    }

    const deliveredHold = validateHoldTransition("DELIVERED", "Issue");
    expect(deliveredHold.ok).toBe(false);
  });

  it("validates hold release and rejects invalid releases", () => {
    const valid = validateReleaseTransition("ON_HOLD", "DOCS_CHECKED");
    expect(valid).toEqual({
      ok: true,
      previousStage: "ON_HOLD",
      newStage: "DOCS_CHECKED",
    });

    const notOnHold = validateReleaseTransition("RECEIVED", null);
    expect(notOnHold.ok).toBe(false);
    if (!notOnHold.ok) expect(notOnHold.code).toBe("NOT_ON_HOLD");

    const missingPrevious = validateReleaseTransition("ON_HOLD", null);
    expect(missingPrevious.ok).toBe(false);
    if (!missingPrevious.ok) expect(missingPrevious.code).toBe("INVALID_HELD_FROM");

    const invalidPrevious = validateReleaseTransition("ON_HOLD", "DELIVERED");
    expect(invalidPrevious.ok).toBe(false);
  });
});
