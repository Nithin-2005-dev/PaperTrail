import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FIXED_TODAY } from "@/config/business";
import {
  buildPriorityRecommendations,
  type PriorityInputOrder,
} from "@/domain/priority-scoring";

describe("priority scoring engine", () => {
  it("ranks late orders highest, excludes delivered orders, and separates on-hold orders", () => {
    const raw = fs.readFileSync(path.resolve(process.cwd(), "orders.json"), "utf-8");
    const orders = JSON.parse(raw) as PriorityInputOrder[];

    const result = buildPriorityRecommendations(orders, FIXED_TODAY, 10);

    // 12 orders total: 1 DELIVERED (PT-1005), 2 ON_HOLD (PT-1004, PT-1009) => 9 eligible
    expect(result.totalOpenEligible).toBe(9);
    expect(result.totalBlocked).toBe(2);
    expect(result.recommended).toHaveLength(9);

    const recommendedRefs = result.recommended.map((item) => item.reference);
    expect(recommendedRefs).not.toContain("PT-1005");
    expect(recommendedRefs).not.toContain("PT-1004");
    expect(recommendedRefs).not.toContain("PT-1009");

    // PT-1001 is late (-2 wd, +100) + waiting 8 wd in SUBMITTED (+25) = 125
    expect(result.recommended[0]?.reference).toBe("PT-1001");
    expect(result.recommended[0]?.score).toBe(125);
    expect(result.recommended[0]?.explanation).toContain("Late");

    // Blocked list contains PT-1009 (flagged missing hold reason) and PT-1004
    const pt1009 = result.blocked.find((b) => b.reference === "PT-1009");
    expect(pt1009?.hasMissingHoldReason).toBe(true);
    expect(pt1009?.risk).toBe("LATE");

    const pt1004 = result.blocked.find((b) => b.reference === "PT-1004");
    expect(pt1004?.hasMissingHoldReason).toBe(false);
  });

  it("ranks at-risk orders above on-track orders and applies tie-breakers", () => {
    const sample: PriorityInputOrder[] = [
      {
        reference: "PT-NORMAL",
        customerName: "Normal Order",
        service: "POLICE_CERT",
        stage: "RECEIVED",
        receivedOn: "2027-01-08",
        stageSince: "2027-01-08",
        neededBy: null,
        heldFrom: null,
        holdReason: null,
      },
      {
        reference: "PT-ATRISK",
        customerName: "At Risk Order",
        service: "FINGERPRINT",
        stage: "RECEIVED",
        receivedOn: "2027-01-07",
        stageSince: "2027-01-07",
        neededBy: null,
        heldFrom: null,
        holdReason: null,
      },
      {
        reference: "PT-LATE",
        customerName: "Late Order",
        service: "FINGERPRINT",
        stage: "DOCS_CHECKED",
        receivedOn: "2027-01-05",
        stageSince: "2027-01-06",
        neededBy: null,
        heldFrom: null,
        holdReason: null,
      },
    ];

    const result = buildPriorityRecommendations(sample, FIXED_TODAY, 10);
    expect(result.recommended.map((r) => r.reference)).toEqual([
      "PT-LATE",
      "PT-ATRISK",
      "PT-NORMAL",
    ]);
  });

  it("enforces the top 10 limit when more than 10 actionable orders exist", () => {
    const manyOrders: PriorityInputOrder[] = Array.from({ length: 15 }, (_, idx) => ({
      reference: `PT-20${String(idx + 1).padStart(2, "0")}`,
      customerName: `Customer ${idx + 1}`,
      service: "POLICE_CERT",
      stage: "RECEIVED",
      receivedOn: "2027-01-08",
      stageSince: "2027-01-08",
      neededBy: null,
      heldFrom: null,
      holdReason: null,
    }));

    const result = buildPriorityRecommendations(manyOrders, FIXED_TODAY, 10);
    expect(result.totalOpenEligible).toBe(15);
    expect(result.recommended).toHaveLength(10);
  });
});
