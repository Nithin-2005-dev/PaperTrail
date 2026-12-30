"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ChevronDown, ChevronUp, Info, PauseCircle, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RiskBadge, StageBadge } from "@/components/orders/status-badges";
import { formatDisplayDate } from "@/domain/business-calendar";
import { SERVICE_LABELS, STAGE_LABELS } from "@/domain/order-rules";
import type { PriorityQueueResult } from "@/domain/priority-scoring";

interface PriorityQueuePanelProps {
  data: PriorityQueueResult | null;
  loading: boolean;
}

export function PriorityQueuePanel({ data, loading }: PriorityQueuePanelProps) {
  const [showBlocked, setShowBlocked] = React.useState(false);
  const [showScoringInfo, setShowScoringInfo] = React.useState(false);

  return (
    <Card className="border-indigo-200/80">
      <CardHeader className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            <CardTitle>Today&apos;s Priority Queue</CardTitle>
            {data ? (
              <Badge variant="indigo">Top {data.recommended.length} of {data.totalOpenEligible} actionable</Badge>
            ) : null}
          </div>
          <CardDescription className="mt-1">
            Recommended orders to work on today, ranked by SLA risk, needed-by urgency, and stage wait time.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowScoringInfo((prev) => !prev)}
          >
            <Info className="h-3.5 w-3.5" />
            Scoring Rules
          </Button>
          {data && data.totalBlocked > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowBlocked((prev) => !prev)}
            >
              <PauseCircle className="h-3.5 w-3.5 text-purple-600" />
              Blocked / On Hold ({data.totalBlocked})
              {showBlocked ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </Button>
          ) : null}
        </div>
      </CardHeader>

      {showScoringInfo ? (
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-600">
          <p className="font-medium text-slate-800">Transparent Priority Scoring Formula:</p>
          <p className="mt-1">
            Late order (+100) · At-risk order (+60) · Needed-by within 2 calendar days (+30) or 5 days (+15) · Waiting &gt;5 working days in current stage (+25) or &gt;3 working days (+15). Ties break by earliest due date, then oldest received date. Delivered and On-Hold orders are excluded from actionable slots.
          </p>
        </div>
      ) : null}

      <CardContent className="pt-4">
        {loading ? (
          <div className="grid gap-3 md:grid-cols-2">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-24 animate-pulse rounded-md border border-slate-200 bg-slate-50"
              />
            ))}
          </div>
        ) : !data || data.recommended.length === 0 ? (
          <div className="rounded-md border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">
            No open actionable orders to recommend right now.
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {data.recommended.map((item, idx) => (
              <div
                key={item.reference}
                className="flex flex-col justify-between gap-2 rounded-md border border-slate-200 bg-white p-3.5 transition-colors hover:border-indigo-300"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700">
                      {idx + 1}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/orders/${item.reference}`}
                          className="font-mono text-sm font-semibold text-indigo-600 hover:underline"
                        >
                          {item.reference}
                        </Link>
                        <span className="text-sm font-medium text-slate-900">
                          {item.customerName}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {SERVICE_LABELS[item.service]} · Due {formatDisplayDate(item.dueDate)}
                        {item.neededBy ? ` · Needed by ${formatDisplayDate(item.neededBy)}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Badge variant="indigo" className="font-mono">
                      {item.score} pts
                    </Badge>
                    <RiskBadge
                      risk={item.risk}
                      workingDaysUntilDue={item.workingDaysUntilDue}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs">
                  <p className="text-slate-600">{item.explanation}</p>
                  <StageBadge stage={item.stage} />
                </div>
              </div>
            ))}
          </div>
        )}

        {showBlocked && data && data.blocked.length > 0 ? (
          <div className="mt-5 rounded-md border border-purple-200 bg-purple-50/40 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-sm font-semibold text-slate-900">
                Blocked / On-Hold Orders ({data.blocked.length})
              </h4>
              <span className="text-xs text-slate-500">
                Excluded from actionable queue until released from hold
              </span>
            </div>
            <div className="space-y-2.5">
              {data.blocked.map((blocked) => (
                <div
                  key={blocked.reference}
                  className="flex flex-col justify-between gap-2 rounded-md border border-purple-200 bg-white p-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/orders/${blocked.reference}`}
                        className="font-mono text-sm font-semibold text-indigo-600 hover:underline"
                      >
                        {blocked.reference}
                      </Link>
                      <span className="text-sm font-medium text-slate-900">
                        {blocked.customerName}
                      </span>
                      <span className="text-xs text-slate-500">
                        {SERVICE_LABELS[blocked.service]}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <span>
                        Held from:{" "}
                        <strong>
                          {blocked.heldFrom ? STAGE_LABELS[blocked.heldFrom] : "Unknown"}
                        </strong>
                      </span>
                      <span>·</span>
                      <span>Due {formatDisplayDate(blocked.dueDate)}</span>
                      <span>·</span>
                      {blocked.hasMissingHoldReason ? (
                        <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Data-quality issue: hold reason missing
                        </span>
                      ) : (
                        <span>Reason: {blocked.holdReason}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <RiskBadge
                      risk={blocked.risk}
                      workingDaysUntilDue={blocked.workingDaysUntilDue}
                    />
                    <Link
                      href={`/orders/${blocked.reference}`}
                      className="text-xs font-medium text-indigo-600 hover:underline"
                    >
                      Inspect →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
