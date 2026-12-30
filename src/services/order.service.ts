import type { Order, OrderHistory, OrderStage, ServiceType } from "@prisma/client";
import { FIXED_TODAY } from "@/config/business";
import { prisma } from "@/lib/prisma";
import {
  calculateDueDate,
  getWorkingDaysElapsed,
  toDateKey,
  toUtcDateOnly,
} from "@/domain/business-calendar";
import { calculateOrderRisk, type RiskStatus } from "@/domain/order-risk";
import {
  CUSTOMER_HOLD_DELAY_MESSAGE,
  CUSTOMER_STAGE_EXPLANATIONS,
  getNextSequentialStage,
  normalizeEmail,
  SERVICE_LABELS,
  STAGE_LABELS,
  validateAdvanceTransition,
  validateHoldTransition,
  validateReleaseTransition,
  type OrderStage as DomainOrderStage,
  type WorkflowStage,
} from "@/domain/order-rules";

export class OrderServiceError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "OrderServiceError";
  }
}

export interface EnrichedOrderDTO {
  id: string;
  reference: string;
  customerName: string;
  email: string;
  service: ServiceType;
  serviceLabel: string;
  receivedOn: string;
  stage: OrderStage;
  stageLabel: string;
  stageSince: string;
  neededBy: string | null;
  heldFrom: OrderStage | null;
  heldFromLabel: string | null;
  holdReason: string | null;
  hasMissingHoldReason: boolean;
  dueDate: string;
  risk: RiskStatus;
  workingDaysUntilDue: number;
  workingDaysInStage: number;
  nextStage: WorkflowStage | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface OrderHistoryDTO {
  id: string;
  action: string;
  previousStage: OrderStage | null;
  newStage: OrderStage | null;
  description: string;
  reason: string | null;
  performedBy: string;
  createdAt: string;
}

export interface OrderDetailDTO extends EnrichedOrderDTO {
  history: OrderHistoryDTO[];
}

export interface DashboardStatsDTO {
  totalOrders: number;
  openOrders: number;
  lateOrders: number;
  atRiskOrders: number;
  deliveredOrders: number;
  onHoldOrders: number;
  fixedToday: string;
}

export interface CustomerTrackingDTO {
  reference: string;
  service: ServiceType;
  serviceName: string;
  stage: OrderStage;
  stageLabel: string;
  statusExplanation: string;
  estimatedDueDate: string;
  isDelayed: boolean;
  isOnHold: boolean;
  holdMessage: string | null;
  stageIndex: number;
  heldFromStage: OrderStage | null;
}

function serializeOrder(order: Order): EnrichedOrderDTO {
  const dueDate = calculateDueDate(order.receivedOn, order.service);
  const { risk, workingDaysUntilDue } = calculateOrderRisk({
    stage: order.stage,
    dueDate,
    referenceDate: FIXED_TODAY,
  });
  const workingDaysInStage = getWorkingDaysElapsed(order.stageSince, FIXED_TODAY);

  return {
    id: order.id,
    reference: order.reference,
    customerName: order.customerName,
    email: order.email,
    service: order.service,
    serviceLabel: SERVICE_LABELS[order.service],
    receivedOn: toDateKey(order.receivedOn),
    stage: order.stage,
    stageLabel: STAGE_LABELS[order.stage],
    stageSince: toDateKey(order.stageSince),
    neededBy: order.neededBy ? toDateKey(order.neededBy) : null,
    heldFrom: order.heldFrom,
    heldFromLabel: order.heldFrom ? STAGE_LABELS[order.heldFrom] : null,
    holdReason: order.holdReason,
    hasMissingHoldReason:
      order.stage === "ON_HOLD" && (!order.holdReason || order.holdReason.trim().length === 0),
    dueDate: toDateKey(dueDate),
    risk,
    workingDaysUntilDue,
    workingDaysInStage,
    nextStage: getNextSequentialStage(order.stage),
    version: order.version,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}

function serializeHistory(entry: OrderHistory): OrderHistoryDTO {
  return {
    id: entry.id,
    action: entry.action,
    previousStage: entry.previousStage,
    newStage: entry.newStage,
    description: entry.description,
    reason: entry.reason,
    performedBy: entry.performedBy,
    createdAt: entry.createdAt.toISOString(),
  };
}

export async function listOrders(params?: {
  stage?: string;
  risk?: string;
  search?: string;
  sort?: "dueDate_asc" | "dueDate_desc" | "received_asc" | "reference_asc";
  page?: number;
  pageSize?: number;
}) {
  const {
    stage = "ALL",
    risk = "ALL",
    search = "",
    sort = "dueDate_asc",
    page = 1,
    pageSize = 25,
  } = params ?? {};

  const orders = await prisma.order.findMany();
  let enriched = orders.map(serializeOrder);

  if (stage !== "ALL") {
    enriched = enriched.filter((order) => order.stage === stage);
  }

  if (risk !== "ALL") {
    enriched = enriched.filter((order) => order.risk === risk);
  }

  const normalizedSearch = search.trim().toLowerCase();
  if (normalizedSearch.length > 0) {
    enriched = enriched.filter(
      (order) =>
        order.reference.toLowerCase().includes(normalizedSearch) ||
        order.customerName.toLowerCase().includes(normalizedSearch)
    );
  }

  enriched.sort((a, b) => {
    switch (sort) {
      case "dueDate_desc":
        return (
          toUtcDateOnly(b.dueDate).getTime() - toUtcDateOnly(a.dueDate).getTime() ||
          a.reference.localeCompare(b.reference)
        );
      case "received_asc":
        return (
          toUtcDateOnly(a.receivedOn).getTime() - toUtcDateOnly(b.receivedOn).getTime() ||
          a.reference.localeCompare(b.reference)
        );
      case "reference_asc":
        return a.reference.localeCompare(b.reference);
      case "dueDate_asc":
      default:
        return (
          toUtcDateOnly(a.dueDate).getTime() - toUtcDateOnly(b.dueDate).getTime() ||
          a.reference.localeCompare(b.reference)
        );
    }
  });

  const total = enriched.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const items = enriched.slice(start, start + pageSize);

  return {
    items,
    total,
    page: safePage,
    pageSize,
    totalPages,
  };
}

export async function getDashboardStats(): Promise<DashboardStatsDTO> {
  const orders = await prisma.order.findMany();
  const enriched = orders.map(serializeOrder);

  return {
    totalOrders: enriched.length,
    openOrders: enriched.filter((o) => o.stage !== "DELIVERED").length,
    lateOrders: enriched.filter((o) => o.risk === "LATE").length,
    atRiskOrders: enriched.filter((o) => o.risk === "AT_RISK").length,
    deliveredOrders: enriched.filter((o) => o.stage === "DELIVERED").length,
    onHoldOrders: enriched.filter((o) => o.stage === "ON_HOLD").length,
    fixedToday: FIXED_TODAY,
  };
}

export async function getOrderByReference(reference: string): Promise<OrderDetailDTO | null> {
  const normalizedRef = reference.trim().toUpperCase();
  const order = await prisma.order.findUnique({
    where: { reference: normalizedRef },
    include: {
      history: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      },
    },
  });

  if (!order) {
    return null;
  }

  return {
    ...serializeOrder(order),
    history: order.history.map(serializeHistory),
  };
}

export async function getOrderHistoryByReference(reference: string): Promise<OrderHistoryDTO[] | null> {
  const normalizedRef = reference.trim().toUpperCase();
  const order = await prisma.order.findUnique({
    where: { reference: normalizedRef },
    include: {
      history: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      },
    },
  });

  if (!order) {
    return null;
  }

  return order.history.map(serializeHistory);
}

export async function advanceOrderStage(params: {
  reference: string;
  performedBy: string;
  targetStage?: DomainOrderStage;
  expectedVersion?: number;
}): Promise<OrderDetailDTO> {
  const normalizedRef = params.reference.trim().toUpperCase();
  const actor = params.performedBy.trim();

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { reference: normalizedRef },
    });

    if (!order) {
      throw new OrderServiceError(404, "ORDER_NOT_FOUND", `Order ${normalizedRef} was not found.`);
    }

    if (params.expectedVersion !== undefined && order.version !== params.expectedVersion) {
      throw new OrderServiceError(
        409,
        "CONCURRENT_MODIFICATION",
        "Order was updated by another team member. Refresh and try again."
      );
    }

    const validation = validateAdvanceTransition(order.stage, params.targetStage);
    if (!validation.ok) {
      throw new OrderServiceError(validation.status, validation.code, validation.message);
    }

    const updated = await tx.order.updateMany({
      where: {
        id: order.id,
        version: order.version,
        stage: order.stage,
      },
      data: {
        stage: validation.newStage,
        stageSince: toUtcDateOnly(FIXED_TODAY),
        version: { increment: 1 },
      },
    });

    if (updated.count === 0) {
      throw new OrderServiceError(
        409,
        "CONCURRENT_MODIFICATION",
        "Concurrent update detected. Please reload the order and try again."
      );
    }

    await tx.orderHistory.create({
      data: {
        orderId: order.id,
        action: "STAGE_ADVANCED",
        previousStage: validation.previousStage,
        newStage: validation.newStage,
        description: `Advanced stage from ${STAGE_LABELS[validation.previousStage]} to ${STAGE_LABELS[validation.newStage]}.`,
        reason: null,
        performedBy: actor,
      },
    });

    const refreshed = await tx.order.findUniqueOrThrow({
      where: { id: order.id },
      include: {
        history: {
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        },
      },
    });

    return {
      ...serializeOrder(refreshed),
      history: refreshed.history.map(serializeHistory),
    };
  });
}

export async function placeOrderOnHold(params: {
  reference: string;
  performedBy: string;
  reason: string;
  expectedVersion?: number;
}): Promise<OrderDetailDTO> {
  const normalizedRef = params.reference.trim().toUpperCase();
  const actor = params.performedBy.trim();

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { reference: normalizedRef },
    });

    if (!order) {
      throw new OrderServiceError(404, "ORDER_NOT_FOUND", `Order ${normalizedRef} was not found.`);
    }

    if (params.expectedVersion !== undefined && order.version !== params.expectedVersion) {
      throw new OrderServiceError(
        409,
        "CONCURRENT_MODIFICATION",
        "Order was updated by another team member. Refresh and try again."
      );
    }

    const validation = validateHoldTransition(order.stage, params.reason);
    if (!validation.ok) {
      throw new OrderServiceError(validation.status, validation.code, validation.message);
    }

    const updated = await tx.order.updateMany({
      where: {
        id: order.id,
        version: order.version,
        stage: order.stage,
      },
      data: {
        stage: "ON_HOLD",
        heldFrom: validation.heldFrom,
        holdReason: validation.holdReason,
        stageSince: toUtcDateOnly(FIXED_TODAY),
        version: { increment: 1 },
      },
    });

    if (updated.count === 0) {
      throw new OrderServiceError(
        409,
        "CONCURRENT_MODIFICATION",
        "Concurrent update detected. Please reload the order and try again."
      );
    }

    await tx.orderHistory.create({
      data: {
        orderId: order.id,
        action: "PLACED_ON_HOLD",
        previousStage: validation.previousStage,
        newStage: "ON_HOLD",
        description: `Placed order on hold from ${STAGE_LABELS[validation.previousStage]}.`,
        reason: validation.holdReason,
        performedBy: actor,
      },
    });

    const refreshed = await tx.order.findUniqueOrThrow({
      where: { id: order.id },
      include: {
        history: {
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        },
      },
    });

    return {
      ...serializeOrder(refreshed),
      history: refreshed.history.map(serializeHistory),
    };
  });
}

export async function releaseOrderFromHold(params: {
  reference: string;
  performedBy: string;
  note?: string;
  expectedVersion?: number;
}): Promise<OrderDetailDTO> {
  const normalizedRef = params.reference.trim().toUpperCase();
  const actor = params.performedBy.trim();
  const trimmedNote = params.note?.trim() || null;

  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { reference: normalizedRef },
    });

    if (!order) {
      throw new OrderServiceError(404, "ORDER_NOT_FOUND", `Order ${normalizedRef} was not found.`);
    }

    if (params.expectedVersion !== undefined && order.version !== params.expectedVersion) {
      throw new OrderServiceError(
        409,
        "CONCURRENT_MODIFICATION",
        "Order was updated by another team member. Refresh and try again."
      );
    }

    const validation = validateReleaseTransition(order.stage, order.heldFrom);
    if (!validation.ok) {
      throw new OrderServiceError(validation.status, validation.code, validation.message);
    }

    const updated = await tx.order.updateMany({
      where: {
        id: order.id,
        version: order.version,
        stage: order.stage,
      },
      data: {
        stage: validation.newStage,
        heldFrom: null,
        holdReason: null,
        stageSince: toUtcDateOnly(FIXED_TODAY),
        version: { increment: 1 },
      },
    });

    if (updated.count === 0) {
      throw new OrderServiceError(
        409,
        "CONCURRENT_MODIFICATION",
        "Concurrent update detected. Please reload the order and try again."
      );
    }

    await tx.orderHistory.create({
      data: {
        orderId: order.id,
        action: "RELEASED_FROM_HOLD",
        previousStage: "ON_HOLD",
        newStage: validation.newStage,
        description: `Released order from hold back to ${STAGE_LABELS[validation.newStage]}.`,
        reason: trimmedNote,
        performedBy: actor,
      },
    });

    const refreshed = await tx.order.findUniqueOrThrow({
      where: { id: order.id },
      include: {
        history: {
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        },
      },
    });

    return {
      ...serializeOrder(refreshed),
      history: refreshed.history.map(serializeHistory),
    };
  });
}

const STAGE_PROGRESS_INDEX: Record<OrderStage, number> = {
  RECEIVED: 0,
  DOCS_CHECKED: 1,
  SUBMITTED: 2,
  ISSUED: 3,
  DELIVERED: 4,
  ON_HOLD: 0,
};

/**
 * Customer-facing lookup. Requires exact matching reference and normalized email.
 * Never exposes internal identifiers, employee names, history, or internal hold reasons.
 */
export async function trackCustomerOrder(params: {
  reference: string;
  email: string;
}): Promise<CustomerTrackingDTO | null> {
  const normalizedRef = params.reference.trim().toUpperCase();
  const normalizedInputEmail = normalizeEmail(params.email);

  const order = await prisma.order.findUnique({
    where: { reference: normalizedRef },
    select: {
      reference: true,
      email: true,
      service: true,
      receivedOn: true,
      stage: true,
      heldFrom: true,
    },
  });

  if (!order) {
    return null;
  }

  if (normalizeEmail(order.email) !== normalizedInputEmail) {
    return null;
  }

  const dueDate = calculateDueDate(order.receivedOn, order.service);
  const { risk } = calculateOrderRisk({
    stage: order.stage,
    dueDate,
    referenceDate: FIXED_TODAY,
  });

  const effectiveStageForTracker =
    order.stage === "ON_HOLD" && order.heldFrom ? order.heldFrom : order.stage;

  return {
    reference: order.reference,
    service: order.service,
    serviceName: SERVICE_LABELS[order.service],
    stage: order.stage,
    stageLabel: STAGE_LABELS[order.stage],
    statusExplanation: CUSTOMER_STAGE_EXPLANATIONS[order.stage],
    estimatedDueDate: toDateKey(dueDate),
    isDelayed: risk === "LATE",
    isOnHold: order.stage === "ON_HOLD",
    holdMessage: order.stage === "ON_HOLD" ? CUSTOMER_HOLD_DELAY_MESSAGE : null,
    stageIndex: STAGE_PROGRESS_INDEX[effectiveStageForTracker],
    heldFromStage: order.stage === "ON_HOLD" ? order.heldFrom : null,
  };
}
