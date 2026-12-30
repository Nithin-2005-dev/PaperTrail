import { AT_RISK_WINDOW_WORKING_DAYS, FIXED_TODAY } from "@/config/business";
import { getWorkingDaysUntilDue } from "./business-calendar";
import type { OrderStage } from "./order-rules";

export type RiskStatus = "LATE" | "AT_RISK" | "ON_TRACK" | "DELIVERED";

export interface RiskAssessment {
  risk: RiskStatus;
  workingDaysUntilDue: number;
}

/**
 * Classifies order deadline risk relative to FIXED_TODAY (or a custom referenceDate in tests).
 * Delivered orders are never late or at risk.
 * On-hold orders retain their calculated due date and corresponding risk status.
 */
export function calculateOrderRisk(params: {
  stage: OrderStage;
  dueDate: Date | string;
  referenceDate?: Date | string;
}): RiskAssessment {
  const { stage, dueDate, referenceDate = FIXED_TODAY } = params;
  const workingDaysUntilDue = getWorkingDaysUntilDue(dueDate, referenceDate);

  if (stage === "DELIVERED") {
    return {
      risk: "DELIVERED",
      workingDaysUntilDue,
    };
  }

  if (workingDaysUntilDue < 0) {
    return {
      risk: "LATE",
      workingDaysUntilDue,
    };
  }

  if (workingDaysUntilDue <= AT_RISK_WINDOW_WORKING_DAYS) {
    return {
      risk: "AT_RISK",
      workingDaysUntilDue,
    };
  }

  return {
    risk: "ON_TRACK",
    workingDaysUntilDue,
  };
}
