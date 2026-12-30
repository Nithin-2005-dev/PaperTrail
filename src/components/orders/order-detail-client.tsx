"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Mail,
  PauseCircle,
  PlayCircle,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  OrderActionsModal,
  type OrderActionType,
} from "@/components/orders/order-actions-modal";
import { RiskBadge, StageBadge } from "@/components/orders/status-badges";
import { SERVICE_TARGET_WORKING_DAYS } from "@/config/business";
import { formatDisplayDate, formatDisplayDateTime } from "@/domain/business-calendar";
import { STAGE_LABELS, WORKFLOW_STAGES } from "@/domain/order-rules";
import type { OrderDetailDTO } from "@/services/order.service";
import { cn } from "@/lib/utils";

const ACTION_LABELS: Record<string, string> = {
  IMPORTED: "Imported",
  STAGE_ADVANCED: "Stage Advanced",
  PLACED_ON_HOLD: "Placed on Hold",
  RELEASED_FROM_HOLD: "Released from Hold",
};

export function OrderDetailClient({ initialOrder }: { initialOrder: OrderDetailDTO }) {
  const [order, setOrder] = React.useState<OrderDetailDTO>(initialOrder);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [modalAction, setModalAction] = React.useState<OrderActionType | null>(null);

  function openModal(action: OrderActionType) {
    setModalAction(action);
    setModalOpen(true);
  }

  const effectiveStage =
    order.stage === "ON_HOLD" && order.heldFrom ? order.heldFrom : order.stage;
  const activeStageIndex = WORKFLOW_STAGES.indexOf(
    effectiveStage === "ON_HOLD" ? "RECEIVED" : effectiveStage
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Operations Dashboard
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-2xl font-semibold tracking-tight text-slate-900">
              {order.reference}
            </h1>
            <StageBadge stage={order.stage} />
            <RiskBadge risk={order.risk} workingDaysUntilDue={order.workingDaysUntilDue} />
          </div>
          <p className="text-sm text-slate-500">
            {order.serviceLabel} · SLA target: {SERVICE_TARGET_WORKING_DAYS[order.service]} working days
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {order.nextStage ? (
            <Button type="button" onClick={() => openModal("advance")}>
              Advance to {STAGE_LABELS[order.nextStage]}
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : null}

          {order.stage === "ON_HOLD" ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => openModal("release")}
              disabled={!order.heldFrom}
            >
              <PlayCircle className="h-4 w-4 text-emerald-600" />
              Release from Hold
            </Button>
          ) : order.stage !== "DELIVERED" ? (
            <Button type="button" variant="outline" onClick={() => openModal("hold")}>
              <PauseCircle className="h-4 w-4 text-purple-600" />
              Put on Hold
            </Button>
          ) : null}
        </div>
      </div>

      {/* Data-quality / Hold warning banner */}
      {order.hasMissingHoldReason ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Data-Quality Issue: Missing Hold Reason</p>
            <p className="mt-0.5 text-xs text-amber-800">
              This order was imported in the ON_HOLD stage without a recorded holdReason. Per data-integrity rules, no reason was fabricated. You may release the order back to{" "}
              <strong>{order.heldFromLabel ?? "its previous stage"}</strong> once verified.
            </p>
          </div>
        </div>
      ) : order.stage === "ON_HOLD" ? (
        <div className="flex items-start gap-3 rounded-lg border border-purple-200 bg-purple-50 p-4 text-sm text-purple-900">
          <PauseCircle className="mt-0.5 h-5 w-5 shrink-0 text-purple-600" />
          <div>
            <p className="font-semibold">
              Order Currently On Hold (Held from {order.heldFromLabel ?? "Unknown Stage"})
            </p>
            <p className="mt-0.5 text-xs text-purple-800">
              Internal reason: {order.holdReason}. Note: SLA deadlines continue running while an order is on hold.
            </p>
          </div>
        </div>
      ) : null}

      {/* Visual 5-Stage Progress Bar */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Workflow Progress</CardTitle>
          <CardDescription>
            Sequential fulfillment pipeline (orders advance one stage at a time).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
            {WORKFLOW_STAGES.map((stage, idx) => {
              const isCompleted =
                order.stage === "DELIVERED" ||
                (order.stage !== "ON_HOLD" && idx < activeStageIndex) ||
                (order.stage === "ON_HOLD" && idx < activeStageIndex);
              const isCurrent =
                order.stage !== "ON_HOLD" && order.stage === stage;
              const isHeldHere =
                order.stage === "ON_HOLD" && order.heldFrom === stage;

              return (
                <div
                  key={stage}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md border p-3 text-xs",
                    isCurrent && "border-indigo-500 bg-indigo-50/70 text-indigo-900",
                    isHeldHere && "border-purple-400 bg-purple-50 text-purple-900",
                    isCompleted && !isCurrent && "border-emerald-200 bg-emerald-50/50 text-emerald-900",
                    !isCompleted && !isCurrent && !isHeldHere && "border-slate-200 bg-slate-50/50 text-slate-500"
                  )}
                >
                  {isCompleted && !isCurrent ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : isHeldHere ? (
                    <PauseCircle className="h-4 w-4 shrink-0 text-purple-600" />
                  ) : (
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                        isCurrent
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-200 text-slate-600"
                      )}
                    >
                      {idx + 1}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{STAGE_LABELS[stage]}</p>
                    <p className="text-[11px] opacity-80">
                      {isHeldHere
                        ? "Paused here"
                        : isCurrent
                          ? "Current stage"
                          : isCompleted
                            ? "Completed"
                            : "Pending"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Details + History */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Order Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="space-y-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-slate-500">
                <User className="h-4 w-4" />
                <span className="text-xs font-medium uppercase tracking-wide">Customer</span>
              </div>
              <p className="font-medium text-slate-900">{order.customerName}</p>
              <p className="flex items-center gap-1.5 text-xs text-slate-600">
                <Mail className="h-3.5 w-3.5 text-slate-400" />
                {order.email}
              </p>
            </div>

            <dl className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Received Date</dt>
                <dd className="font-medium text-slate-900">
                  {formatDisplayDate(order.receivedOn)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Calculated Due Date</dt>
                <dd className="font-semibold text-slate-900">
                  {formatDisplayDate(order.dueDate)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Customer Needed By</dt>
                <dd className="font-medium text-slate-900">
                  {order.neededBy ? formatDisplayDate(order.neededBy) : "Not specified"}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">In Current Stage Since</dt>
                <dd className="font-medium text-slate-900">
                  {formatDisplayDate(order.stageSince)} ({order.workingDaysInStage} wd)
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Held From</dt>
                <dd className="font-medium text-slate-900">
                  {order.heldFromLabel ?? "—"}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-slate-500">Hold Reason</dt>
                <dd className="text-right font-medium text-slate-900">
                  {order.holdReason
                    ? order.holdReason
                    : order.hasMissingHoldReason
                      ? "Missing (Data-quality issue)"
                      : "—"}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Audit History Timeline</CardTitle>
                <CardDescription>
                  Immutable record of every import and operational state change.
                </CardDescription>
              </div>
              <Badge variant="default">{order.history.length} events</Badge>
            </div>
          </CardHeader>
          <CardContent className="pt-5">
            {order.history.length === 0 ? (
              <p className="text-sm text-slate-500">No history events recorded.</p>
            ) : (
              <ol className="relative space-y-5 border-l border-slate-200 pl-6">
                {order.history.map((event) => (
                  <li key={event.id} className="relative">
                    <span className="absolute -left-[29px] top-1 flex h-3 w-3 rounded-full border-2 border-white bg-indigo-600 ring-2 ring-indigo-100" />
                    <div className="rounded-md border border-slate-200 bg-slate-50/50 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant={
                              event.action === "PLACED_ON_HOLD"
                                ? "purple"
                                : event.action === "RELEASED_FROM_HOLD"
                                  ? "green"
                                  : event.action === "IMPORTED"
                                    ? "default"
                                    : "indigo"
                            }
                          >
                            {ACTION_LABELS[event.action] ?? event.action}
                          </Badge>
                          {event.previousStage || event.newStage ? (
                            <span className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                              <span>
                                {event.previousStage ? STAGE_LABELS[event.previousStage] : "Initial"}
                              </span>
                              <ArrowRight className="h-3 w-3 text-slate-400" />
                              <span>
                                {event.newStage ? STAGE_LABELS[event.newStage] : "—"}
                              </span>
                            </span>
                          ) : null}
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <Clock className="h-3 w-3" />
                          {formatDisplayDateTime(event.createdAt)}
                        </span>
                      </div>

                      <p className="mt-2 text-sm text-slate-800">{event.description}</p>

                      {event.reason ? (
                        <p className="mt-1.5 rounded border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700">
                          <strong>Reason / Note:</strong> {event.reason}
                        </p>
                      ) : null}

                      <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                        <Calendar className="h-3 w-3" />
                        <span>Performed by:</span>
                        <strong className="font-medium text-slate-700">
                          {event.performedBy}
                        </strong>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      <OrderActionsModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        actionType={modalAction}
        order={order}
        onSuccess={(updated) => setOrder(updated)}
      />
    </div>
  );
}
