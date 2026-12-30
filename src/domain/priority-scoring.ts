import { FIXED_TODAY, PRIORITY_QUEUE_LIMIT, type ServiceType } from "@/config/business";
import {
  calculateDueDate,
  getCalendarDaysUntil,
  getWorkingDaysElapsed,
  toDateKey,
  toUtcDateOnly,
} from "./business-calendar";
import { calculateOrderRisk, type RiskStatus } from "./order-risk";
import { STAGE_LABELS, type OrderStage } from "./order-rules";

export interface PriorityInputOrder {
  reference: string;
  customerName: string;
  service: ServiceType;
  stage: OrderStage;
  receivedOn: Date | string;
  stageSince: Date | string;
  neededBy: Date | string | null;
  heldFrom: OrderStage | null;
  holdReason: string | null;
}

export interface ScoredPriorityOrder {
  reference: string;
  customerName: string;
  service: ServiceType;
  stage: OrderStage;
  dueDate: string;
  receivedOn: string;
  neededBy: string | null;
  risk: RiskStatus;
  workingDaysUntilDue: number;
  workingDaysInStage: number;
  score: number;
  reasons: string[];
  explanation: string;
}

export interface BlockedOrderItem {
  reference: string;
  customerName: string;
  service: ServiceType;
  stage: OrderStage;
  heldFrom: OrderStage | null;
  holdReason: string | null;
  hasMissingHoldReason: boolean;
  dueDate: string;
  receivedOn: string;
  neededBy: string | null;
  risk: RiskStatus;
  workingDaysUntilDue: number;
  workingDaysInStage: number;
}

export interface PriorityQueueResult {
  recommended: ScoredPriorityOrder[];
  blocked: BlockedOrderItem[];
  totalOpenEligible: number;
  totalBlocked: number;
  generatedForDate: string;
}

/**
 * Pure, explainable priority recommendation algorithm.
 * Selects up to top 10 actionable (non-DELIVERED, non-ON_HOLD) orders and separates blocked ON_HOLD orders.
 */
export function buildPriorityRecommendations(
  orders: PriorityInputOrder[],
  referenceDate: string = FIXED_TODAY,
  limit: number = PRIORITY_QUEUE_LIMIT
): PriorityQueueResult {
  const scored: ScoredPriorityOrder[] = [];
  const blocked: BlockedOrderItem[] = [];

  for (const order of orders) {
    if (order.stage === "DELIVERED") {
      continue;
    }

    const dueDate = calculateDueDate(order.receivedOn, order.service);
    const { risk, workingDaysUntilDue } = calculateOrderRisk({
      stage: order.stage,
      dueDate,
      referenceDate,
    });
    const workingDaysInStage = getWorkingDaysElapsed(order.stageSince, referenceDate);

    if (order.stage === "ON_HOLD") {
      blocked.push({
        reference: order.reference,
        customerName: order.customerName,
        service: order.service,
        stage: order.stage,
        heldFrom: order.heldFrom,
        holdReason: order.holdReason,
        hasMissingHoldReason: !order.holdReason || order.holdReason.trim().length === 0,
        dueDate: toDateKey(dueDate),
        receivedOn: toDateKey(order.receivedOn),
        neededBy: order.neededBy ? toDateKey(order.neededBy) : null,
        risk,
        workingDaysUntilDue,
        workingDaysInStage,
      });
      continue;
    }

    let score = 0;
    const reasons: string[] = [];

    if (risk === "LATE") {
      score += 100;
      const overdueDays = Math.abs(workingDaysUntilDue);
      reasons.push(
        `Late by ${overdueDays} working ${overdueDays === 1 ? "day" : "days"} (+100)`
      );
    } else if (risk === "AT_RISK") {
      score += 60;
      if (workingDaysUntilDue === 0) {
        reasons.push("Due today (+60)");
      } else {
        reasons.push(
          `Due in ${workingDaysUntilDue} working ${workingDaysUntilDue === 1 ? "day" : "days"} (+60)`
        );
      }
    }

    if (order.neededBy) {
      const calDaysUntilNeeded = getCalendarDaysUntil(order.neededBy, referenceDate);
      if (calDaysUntilNeeded <= 2) {
        score += 30;
        reasons.push(
          calDaysUntilNeeded < 0
            ? "Customer needed-by date has passed (+30)"
            : calDaysUntilNeeded === 0
              ? "Customer needs order today (+30)"
              : `Customer needed-by date in ${calDaysUntilNeeded} calendar ${calDaysUntilNeeded === 1 ? "day" : "days"} (+30)`
        );
      } else if (calDaysUntilNeeded <= 5) {
        score += 15;
        reasons.push(
          `Customer needed-by date in ${calDaysUntilNeeded} calendar days (+15)`
        );
      }
    }

    if (workingDaysInStage > 5) {
      score += 25;
      reasons.push(
        `Waiting ${workingDaysInStage} working days in ${STAGE_LABELS[order.stage]} (+25)`
      );
    } else if (workingDaysInStage > 3) {
      score += 15;
      reasons.push(
        `Waiting ${workingDaysInStage} working days in ${STAGE_LABELS[order.stage]} (+15)`
      );
    }

    if (reasons.length === 0) {
      reasons.push("Standard SLA order on track (0)");
    }

    scored.push({
      reference: order.reference,
      customerName: order.customerName,
      service: order.service,
      stage: order.stage,
      dueDate: toDateKey(dueDate),
      receivedOn: toDateKey(order.receivedOn),
      neededBy: order.neededBy ? toDateKey(order.neededBy) : null,
      risk,
      workingDaysUntilDue,
      workingDaysInStage,
      score,
      reasons,
      explanation: reasons.join("; "),
    });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const dueDiff =
      toUtcDateOnly(a.dueDate).getTime() - toUtcDateOnly(b.dueDate).getTime();
    if (dueDiff !== 0) return dueDiff;
    const receivedDiff =
      toUtcDateOnly(a.receivedOn).getTime() - toUtcDateOnly(b.receivedOn).getTime();
    if (receivedDiff !== 0) return receivedDiff;
    return a.reference.localeCompare(b.reference);
  });

  blocked.sort((a, b) => {
    const dueDiff =
      toUtcDateOnly(a.dueDate).getTime() - toUtcDateOnly(b.dueDate).getTime();
    if (dueDiff !== 0) return dueDiff;
    return a.reference.localeCompare(b.reference);
  });

  return {
    recommended: scored.slice(0, limit),
    blocked,
    totalOpenEligible: scored.length,
    totalBlocked: blocked.length,
    generatedForDate: referenceDate,
  };
}
