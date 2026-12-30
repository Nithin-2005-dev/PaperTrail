import { AlertTriangle, CheckCircle2, Clock, PauseCircle, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { STAGE_LABELS, type OrderStage } from "@/domain/order-rules";
import type { RiskStatus } from "@/domain/order-risk";

export function RiskBadge({
  risk,
  workingDaysUntilDue,
}: {
  risk: RiskStatus;
  workingDaysUntilDue?: number;
}) {
  if (risk === "DELIVERED") {
    return (
      <Badge variant="green">
        <CheckCircle2 className="h-3 w-3" />
        Delivered
      </Badge>
    );
  }

  if (risk === "LATE") {
    const label =
      workingDaysUntilDue !== undefined
        ? `Late (${Math.abs(workingDaysUntilDue)} wd)`
        : "Late";
    return (
      <Badge variant="red">
        <ShieldAlert className="h-3 w-3" />
        {label}
      </Badge>
    );
  }

  if (risk === "AT_RISK") {
    const label =
      workingDaysUntilDue === 0
        ? "At Risk (Today)"
        : workingDaysUntilDue !== undefined
          ? `At Risk (${workingDaysUntilDue} wd)`
          : "At Risk";
    return (
      <Badge variant="amber">
        <AlertTriangle className="h-3 w-3" />
        {label}
      </Badge>
    );
  }

  return (
    <Badge variant="default">
      <Clock className="h-3 w-3" />
      On Track
    </Badge>
  );
}

export function StageBadge({ stage }: { stage: OrderStage }) {
  switch (stage) {
    case "DELIVERED":
      return <Badge variant="green">{STAGE_LABELS[stage]}</Badge>;
    case "ON_HOLD":
      return (
        <Badge variant="purple">
          <PauseCircle className="h-3 w-3" />
          {STAGE_LABELS[stage]}
        </Badge>
      );
    case "ISSUED":
      return <Badge variant="indigo">{STAGE_LABELS[stage]}</Badge>;
    case "SUBMITTED":
      return <Badge variant="blue">{STAGE_LABELS[stage]}</Badge>;
    case "DOCS_CHECKED":
      return <Badge variant="default">{STAGE_LABELS[stage]}</Badge>;
    case "RECEIVED":
    default:
      return <Badge variant="default">{STAGE_LABELS[stage]}</Badge>;
  }
}
