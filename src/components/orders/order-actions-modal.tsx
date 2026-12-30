"use client";

import * as React from "react";
import { AlertCircle, ArrowRight, Loader2, PauseCircle, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { STAGE_LABELS } from "@/domain/order-rules";
import type { EnrichedOrderDTO, OrderDetailDTO } from "@/services/order.service";

export type OrderActionType = "advance" | "hold" | "release";

interface OrderActionsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actionType: OrderActionType | null;
  order: EnrichedOrderDTO | null;
  onSuccess: (updated: OrderDetailDTO) => void;
}

export function OrderActionsModal({
  open,
  onOpenChange,
  actionType,
  order,
  onSuccess,
}: OrderActionsModalProps) {
  if (!open || !order || !actionType) return null;

  return (
    <OrderActionsModalContent
      key={`${order.reference}-${actionType}-${order.version}`}
      open={open}
      onOpenChange={onOpenChange}
      actionType={actionType}
      order={order}
      onSuccess={onSuccess}
    />
  );
}

function OrderActionsModalContent({
  open,
  onOpenChange,
  actionType,
  order,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actionType: OrderActionType;
  order: EnrichedOrderDTO;
  onSuccess: (updated: OrderDetailDTO) => void;
}) {
  const [performedBy, setPerformedBy] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [releaseNote, setReleaseNote] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const title =
    actionType === "advance"
      ? `Advance ${order.reference}`
      : actionType === "hold"
        ? `Put ${order.reference} on Hold`
        : `Release ${order.reference} from Hold`;

  const description =
    actionType === "advance" && order.nextStage
      ? `Move order from ${order.stageLabel} to ${STAGE_LABELS[order.nextStage]}.`
      : actionType === "hold"
        ? `Temporarily pause this order from ${order.stageLabel}. Due dates remain unchanged while on hold.`
        : `Restore this order back to ${order.heldFromLabel ?? "its previous stage"}.`;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!order || !actionType) return;

    setError(null);
    const trimmedName = performedBy.trim();
    if (trimmedName.length < 2) {
      setError("Please enter your employee name (at least 2 characters).");
      return;
    }

    if (actionType === "hold" && reason.trim().length < 3) {
      setError("A clear hold reason is required (at least 3 characters).");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = `/api/orders/${encodeURIComponent(order.reference)}/${actionType}`;
      const payload =
        actionType === "advance"
          ? {
              performedBy: trimmedName,
              targetStage: order.nextStage,
              expectedVersion: order.version,
            }
          : actionType === "hold"
            ? {
                performedBy: trimmedName,
                reason: reason.trim(),
                expectedVersion: order.version,
              }
            : {
                performedBy: trimmedName,
                note: releaseNote.trim() || undefined,
                expectedVersion: order.version,
              };

      const res = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as {
        ok: boolean;
        data?: OrderDetailDTO;
        error?: { message?: string };
      };

      if (!res.ok || !json.ok || !json.data) {
        setError(json.error?.message ?? "Failed to update order.");
        return;
      }

      onSuccess(json.data);
      onOpenChange(false);
    } catch {
      setError("Network error while updating the order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} description={description}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
          <div className="flex items-center justify-between">
            <span className="font-medium text-slate-900">{order.customerName}</span>
            <span>{order.serviceLabel}</span>
          </div>
          {actionType === "advance" && order.nextStage ? (
            <div className="mt-2 flex items-center gap-2 font-medium text-indigo-700">
              <span>{order.stageLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
              <span>{STAGE_LABELS[order.nextStage]}</span>
            </div>
          ) : null}
          {actionType === "release" ? (
            <div className="mt-2 flex items-center gap-2 font-medium text-emerald-700">
              <span>On Hold</span>
              <ArrowRight className="h-3.5 w-3.5" />
              <span>{order.heldFromLabel ?? "Unknown Stage"}</span>
            </div>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="employee-name">Employee Name</Label>
          <Input
            id="employee-name"
            name="performedBy"
            value={performedBy}
            onChange={(e) => setPerformedBy(e.target.value)}
            placeholder="e.g., Jordan Vance"
            autoFocus
            required
          />
          <p className="text-xs text-slate-500">
            Recorded in the immutable order audit timeline.
          </p>
        </div>

        {actionType === "hold" ? (
          <div className="space-y-1.5">
            <Label htmlFor="hold-reason">Hold Reason (Required)</Label>
            <Textarea
              id="hold-reason"
              name="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Passport scan blurry; requested new copy from customer"
              required
            />
          </div>
        ) : null}

        {actionType === "release" ? (
          <div className="space-y-1.5">
            <Label htmlFor="release-note">Resolution Note (Optional)</Label>
            <Input
              id="release-note"
              name="note"
              value={releaseNote}
              onChange={(e) => setReleaseNote(e.target.value)}
              placeholder="e.g., Replacement scan verified"
            />
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant={actionType === "hold" ? "warning" : "default"}
            disabled={submitting}
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : actionType === "advance" ? (
              <>
                <ArrowRight className="h-4 w-4" />
                Confirm Advance
              </>
            ) : actionType === "hold" ? (
              <>
                <PauseCircle className="h-4 w-4" />
                Confirm Hold
              </>
            ) : (
              <>
                <PlayCircle className="h-4 w-4" />
                Release Order
              </>
            )}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
