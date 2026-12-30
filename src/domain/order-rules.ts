import type { ServiceType } from "@/config/business";

export const SERVICE_TYPES = ["POLICE_CERT", "APOSTILLE", "FINGERPRINT"] as const;

export const ORDER_STAGES = [
  "RECEIVED",
  "DOCS_CHECKED",
  "SUBMITTED",
  "ISSUED",
  "DELIVERED",
  "ON_HOLD",
] as const;

export type OrderStage = (typeof ORDER_STAGES)[number];

export const WORKFLOW_STAGES = [
  "RECEIVED",
  "DOCS_CHECKED",
  "SUBMITTED",
  "ISSUED",
  "DELIVERED",
] as const;

export type WorkflowStage = (typeof WORKFLOW_STAGES)[number];

export const NEXT_STAGE_MAP: Partial<Record<OrderStage, WorkflowStage>> = {
  RECEIVED: "DOCS_CHECKED",
  DOCS_CHECKED: "SUBMITTED",
  SUBMITTED: "ISSUED",
  ISSUED: "DELIVERED",
};

export const SERVICE_LABELS: Record<ServiceType, string> = {
  POLICE_CERT: "Police Clearance Certificate",
  APOSTILLE: "Document Apostille",
  FINGERPRINT: "Criminal Record Fingerprinting",
};

export const STAGE_LABELS: Record<OrderStage, string> = {
  RECEIVED: "Received",
  DOCS_CHECKED: "Documents Checked",
  SUBMITTED: "Submitted",
  ISSUED: "Issued",
  DELIVERED: "Delivered",
  ON_HOLD: "On Hold",
};

export const CUSTOMER_STAGE_EXPLANATIONS: Record<OrderStage, string> = {
  RECEIVED: "We have received your order and will begin reviewing your documents.",
  DOCS_CHECKED: "Your documents have been checked and are ready for the next step.",
  SUBMITTED: "Your application has been submitted to the relevant authority.",
  ISSUED: "Your document has been issued and is being prepared for delivery.",
  DELIVERED: "Your document has been delivered.",
  ON_HOLD:
    "Your order is temporarily paused. Our team needs to resolve an issue before proceeding.",
};

export const CUSTOMER_HOLD_DELAY_MESSAGE =
  "Your order is currently paused pending additional verification or resolution.";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isWorkflowStage(stage: OrderStage | null | undefined): stage is WorkflowStage {
  if (!stage) return false;
  return (WORKFLOW_STAGES as readonly string[]).includes(stage);
}

export function getNextSequentialStage(currentStage: OrderStage): WorkflowStage | null {
  return NEXT_STAGE_MAP[currentStage] ?? null;
}

export type TransitionValidationResult<T> =
  | ({ ok: true } & T)
  | { ok: false; status: number; code: string; message: string };

/**
 * Validates sequential stage advancement. Rejects skipping, backward moves, delivered, and on-hold orders.
 */
export function validateAdvanceTransition(
  currentStage: OrderStage,
  requestedTargetStage?: OrderStage
): TransitionValidationResult<{ previousStage: OrderStage; newStage: WorkflowStage }> {
  if (currentStage === "DELIVERED") {
    return {
      ok: false,
      status: 409,
      code: "ORDER_DELIVERED",
      message: "Delivered orders are final and cannot be modified.",
    };
  }

  if (currentStage === "ON_HOLD") {
    return {
      ok: false,
      status: 409,
      code: "ORDER_ON_HOLD",
      message: "Orders on hold must be released back to their previous stage before advancing.",
    };
  }

  const expectedNext = getNextSequentialStage(currentStage);
  if (!expectedNext) {
    return {
      ok: false,
      status: 400,
      code: "NO_NEXT_STAGE",
      message: `Order in stage ${currentStage} cannot be advanced.`,
    };
  }

  if (requestedTargetStage !== undefined && requestedTargetStage !== expectedNext) {
    if (requestedTargetStage === "ON_HOLD") {
      return {
        ok: false,
        status: 400,
        code: "USE_HOLD_ENDPOINT",
        message: "Use the hold action with a mandatory reason to place an order on hold.",
      };
    }

    const currentIdx = WORKFLOW_STAGES.indexOf(currentStage);
    const targetIdx = WORKFLOW_STAGES.indexOf(requestedTargetStage);

    if (targetIdx !== -1 && targetIdx <= currentIdx) {
      return {
        ok: false,
        status: 400,
        code: "BACKWARD_TRANSITION_REJECTED",
        message: `Cannot move order backward or remain in stage (${currentStage} -> ${requestedTargetStage}).`,
      };
    }

    return {
      ok: false,
      status: 400,
      code: "STAGE_SKIP_REJECTED",
      message: `Cannot skip stages (${currentStage} -> ${requestedTargetStage}). Next valid stage is ${expectedNext}.`,
    };
  }

  return {
    ok: true,
    previousStage: currentStage,
    newStage: expectedNext,
  };
}

/**
 * Validates placing an order on hold. Requires a non-empty reason and non-delivered/non-held stage.
 */
export function validateHoldTransition(
  currentStage: OrderStage,
  reason: string
): TransitionValidationResult<{
  previousStage: WorkflowStage;
  heldFrom: WorkflowStage;
  newStage: "ON_HOLD";
  holdReason: string;
}> {
  if (currentStage === "DELIVERED") {
    return {
      ok: false,
      status: 409,
      code: "ORDER_DELIVERED",
      message: "Delivered orders cannot be placed on hold.",
    };
  }

  if (currentStage === "ON_HOLD") {
    return {
      ok: false,
      status: 409,
      code: "ALREADY_ON_HOLD",
      message: "Order is already on hold.",
    };
  }

  const trimmedReason = reason.trim();
  if (trimmedReason.length === 0) {
    return {
      ok: false,
      status: 400,
      code: "HOLD_REASON_REQUIRED",
      message: "A hold reason is required to place an order on hold.",
    };
  }

  return {
    ok: true,
    previousStage: currentStage,
    heldFrom: currentStage,
    newStage: "ON_HOLD",
    holdReason: trimmedReason,
  };
}

/**
 * Validates releasing an order from hold. Requires ON_HOLD stage and a valid non-final heldFrom stage.
 */
export function validateReleaseTransition(
  currentStage: OrderStage,
  heldFrom: OrderStage | null | undefined
): TransitionValidationResult<{ previousStage: "ON_HOLD"; newStage: WorkflowStage }> {
  if (currentStage !== "ON_HOLD") {
    return {
      ok: false,
      status: 409,
      code: "NOT_ON_HOLD",
      message: "Only orders currently on hold can be released.",
    };
  }

  if (!heldFrom || !isWorkflowStage(heldFrom) || heldFrom === "DELIVERED") {
    return {
      ok: false,
      status: 422,
      code: "INVALID_HELD_FROM",
      message: "Cannot release order because no valid previous workflow stage was recorded.",
    };
  }

  return {
    ok: true,
    previousStage: "ON_HOLD",
    newStage: heldFrom,
  };
}
