"use client";

import React from "react";
import { Badge } from "@/components/ui/badge";
import { ChangeStatus, RiskLevel } from "@/lib/types";

export function RiskBadge({
  level,
  score,
}: {
  level: RiskLevel;
  score?: number;
}) {
  const variant =
    level === "CRITICAL"
      ? "destructive"
      : level === "HIGH"
        ? "warning"
        : level === "MEDIUM"
          ? "info"
          : "success";

  return (
    <Badge variant={variant} className="font-mono text-[10px]">
      {level} RISK{typeof score === "number" ? ` (${score})` : ""}
    </Badge>
  );
}

export function ChangeStatusBadge({ status }: { status: ChangeStatus }) {
  const variant =
    status === "APPLIED" || status === "APPROVED"
      ? "success"
      : status === "PENDING_APPROVAL" || status === "APPLYING"
        ? "warning"
        : status === "REJECTED" || status === "FAILED"
          ? "destructive"
          : status === "ROLLED_BACK"
            ? "info"
            : "secondary";

  return (
    <Badge variant={variant} className="font-mono text-[10px]">
      {status}
    </Badge>
  );
}
