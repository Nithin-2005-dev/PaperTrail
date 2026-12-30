"use client";

import * as React from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  PauseCircle,
  SearchCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { formatDisplayDate } from "@/domain/business-calendar";
import { STAGE_LABELS, WORKFLOW_STAGES } from "@/domain/order-rules";
import type { CustomerTrackingDTO } from "@/services/order.service";
import { cn } from "@/lib/utils";

export function TrackOrderClient() {
  const [reference, setReference] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<CustomerTrackingDTO | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setResult(null);

    if (!reference.trim() || !email.trim()) {
      setError("Please enter both your order reference and email address.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference: reference.trim(),
          email: email.trim(),
        }),
      });

      const json = (await res.json()) as {
        ok: boolean;
        data?: CustomerTrackingDTO;
        error?: { message?: string };
      };

      if (!res.ok || !json.ok || !json.data) {
        setError(
          json.error?.message ??
            "We could not find an order matching that reference and email address."
        );
        return;
      }

      setResult(json.data);
    } catch {
      setError("Unable to check order status right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
          <SearchCheck className="h-5 w-5" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Track Your PaperTrail Order
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Enter your order reference and the email address used when placing your order.
        </p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-12 sm:items-end">
            <div className="space-y-1.5 sm:col-span-4">
              <Label htmlFor="track-reference">Order Reference</Label>
              <Input
                id="track-reference"
                name="reference"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g., PT-1003"
                autoComplete="off"
                required
              />
            </div>

            <div className="space-y-1.5 sm:col-span-5">
              <Label htmlFor="track-email">Email Address</Label>
              <Input
                id="track-email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </div>

            <div className="sm:col-span-3">
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Checking...
                  </>
                ) : (
                  "Check Status"
                )}
              </Button>
            </div>
          </form>

          {error ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {result ? (
        <Card>
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-indigo-600">
                  {result.reference}
                </p>
                <CardTitle className="mt-1 text-xl">{result.serviceName}</CardTitle>
                <CardDescription className="mt-1">
                  Current status: <strong className="text-slate-900">{result.stageLabel}</strong>
                </CardDescription>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {result.stage === "DELIVERED" ? (
                  <Badge variant="green">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Delivered
                  </Badge>
                ) : result.isOnHold ? (
                  <Badge variant="purple">
                    <PauseCircle className="h-3.5 w-3.5" />
                    Temporarily Paused
                  </Badge>
                ) : result.isDelayed ? (
                  <Badge variant="amber">
                    <Clock className="h-3.5 w-3.5" />
                    Delayed
                  </Badge>
                ) : (
                  <Badge variant="indigo">In Progress</Badge>
                )}
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-6 pt-5">
            {/* Simple-language explanation */}
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-900">{result.statusExplanation}</p>
              {result.isOnHold && result.holdMessage ? (
                <p className="mt-1.5 text-xs text-purple-800">{result.holdMessage}</p>
              ) : null}
              {result.isDelayed && result.stage !== "DELIVERED" ? (
                <p className="mt-1.5 text-xs text-amber-800">
                  This order has passed its original estimated completion date. Our team is actively prioritizing delayed orders.
                </p>
              ) : null}
            </div>

            {/* 5-Stage Visual Progress Tracker */}
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Order Progress
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                {WORKFLOW_STAGES.map((stage, idx) => {
                  const isCompleted =
                    result.stage === "DELIVERED" || idx < result.stageIndex;
                  const isCurrent =
                    !result.isOnHold && result.stage === stage;
                  const isPausedHere =
                    result.isOnHold &&
                    (result.heldFromStage
                      ? result.heldFromStage === stage
                      : idx === result.stageIndex);

                  return (
                    <div
                      key={stage}
                      className={cn(
                        "flex items-center gap-2 rounded-md border p-3 text-xs",
                        isCurrent && "border-indigo-500 bg-indigo-50 text-indigo-900",
                        isPausedHere && "border-purple-400 bg-purple-50 text-purple-900",
                        isCompleted && !isCurrent && "border-emerald-200 bg-emerald-50/60 text-emerald-900",
                        !isCompleted && !isCurrent && !isPausedHere && "border-slate-200 bg-white text-slate-400"
                      )}
                    >
                      {isCompleted && !isCurrent ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      ) : isPausedHere ? (
                        <PauseCircle className="h-4 w-4 shrink-0 text-purple-600" />
                      ) : (
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                            isCurrent
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-100 text-slate-500"
                          )}
                        >
                          {idx + 1}
                        </span>
                      )}
                      <span className="font-medium">{STAGE_LABELS[stage]}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Estimated Due Date */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-sm">
              <span className="inline-flex items-center gap-2 text-slate-500">
                <Calendar className="h-4 w-4 text-slate-400" />
                {result.stage === "DELIVERED"
                  ? "Target Completion Date"
                  : "Estimated Due Date"}
              </span>
              <span className="font-semibold text-slate-900">
                {formatDisplayDate(result.estimatedDueDate)}
              </span>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
