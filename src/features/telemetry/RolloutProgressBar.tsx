"use client";

import React, { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  RefreshCw,
} from "lucide-react";
import type { RolloutStatus, ServiceRolloutView } from "@/lib/types";

function getOverallStatus(rollouts: ServiceRolloutView[]): RolloutStatus {
  if (rollouts.some((r) => r.status === "STALLED")) {
    return "STALLED";
  }
  if (rollouts.some((r) => r.status === "IN_PROGRESS")) {
    return "IN_PROGRESS";
  }
  if (rollouts.every((r) => r.status === "COMPLETED")) {
    return "COMPLETED";
  }
  if (rollouts.every((r) => r.status === "SUPERSEDED")) {
    return "SUPERSEDED";
  }
  return "IN_PROGRESS";
}

function getStatusBadgeVariant(
  status: RolloutStatus
): "success" | "warning" | "destructive" | "secondary" {
  if (status === "COMPLETED") {
    return "success";
  }
  if (status === "STALLED") {
    return "destructive";
  }
  if (status === "IN_PROGRESS") {
    return "warning";
  }
  return "secondary";
}

export function RolloutProgressBar({
  rollouts,
  isLoading,
  onRefresh,
}: {
  rollouts: ServiceRolloutView[];
  isLoading?: boolean;
  onRefresh?: () => void;
}) {
  const [expandedServices, setExpandedServices] = useState<Record<string, boolean>>({});

  if (isLoading) {
    return (
      <Card className="rounded-3xl">
        <CardContent className="p-6 text-xs text-zinc-500">
          Loading live fleet convergence status...
        </CardContent>
      </Card>
    );
  }

  if (!rollouts || rollouts.length === 0) {
    return (
      <Card className="rounded-3xl">
        <CardHeader className="p-6 pb-3 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <Activity className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
              <span>Live Fleet Convergence & Rollout Progress</span>
            </CardTitle>
            <CardDescription className="text-xs mt-1">
              Tracking reporting instances against applied configuration versions.
            </CardDescription>
          </div>
          {onRefresh && (
            <Button type="button" variant="outline" size="sm" onClick={onRefresh} className="gap-1.5">
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </Button>
          )}
        </CardHeader>
        <CardContent className="p-6 pt-0">
          <div className="p-6 text-center text-xs text-zinc-500 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl">
            No active service rollouts recorded for this change request yet.
          </div>
        </CardContent>
      </Card>
    );
  }

  const totalInstances = rollouts.reduce((acc, r) => acc + r.total_instances, 0);
  const updatedInstances = rollouts.reduce((acc, r) => acc + r.updated_instances, 0);
  const overallPercent =
    totalInstances > 0 ? Math.round((updatedInstances / totalInstances) * 100) : 0;
  const overallStatus = getOverallStatus(rollouts);

  const toggleExpanded = (rolloutId: string) => {
    setExpandedServices((prev) => ({
      ...prev,
      [rolloutId]: !prev[rolloutId],
    }));
  };

  return (
    <Card className="rounded-3xl overflow-hidden">
      <CardHeader className="p-6 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Activity className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
              <span>Live Fleet Convergence</span>
            </CardTitle>
            <Badge variant={getStatusBadgeVariant(overallStatus)}>{overallStatus}</Badge>
            {(overallStatus === "IN_PROGRESS" || overallStatus === "STALLED") && (
              <Badge variant="outline" className="gap-1.5 text-[10px]">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>5s auto-refresh</span>
              </Badge>
            )}
          </div>
          <CardDescription className="text-xs font-mono">
            {updatedInstances} / {totalInstances} instances updated ({overallPercent}%)
          </CardDescription>
        </div>

        {onRefresh && (
          <Button type="button" variant="outline" size="sm" onClick={onRefresh} className="gap-1.5 self-start sm:self-auto">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </Button>
        )}
      </CardHeader>

      <CardContent className="p-6 pt-0 space-y-5">
        <div className="w-full h-2.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ${
              overallStatus === "STALLED"
                ? "bg-rose-500"
                : overallStatus === "COMPLETED"
                  ? "bg-emerald-500"
                  : "bg-amber-500"
            }`}
            style={{ width: `${Math.min(100, Math.max(0, overallPercent))}%` }}
          />
        </div>

        <div className="space-y-3">
          {rollouts.map((rollout) => {
            const total = rollout.total_instances;
            const updatedPct = total > 0 ? Math.round((rollout.updated_instances / total) * 100) : 0;
            const driftedPct = total > 0 ? Math.round((rollout.drifted_instances / total) * 100) : 0;
            const stalePct = total > 0 ? Math.max(0, 100 - updatedPct - driftedPct) : 0;
            const driftedList = rollout.drifted_instances_list || [];
            const isExpanded = Boolean(expandedServices[rollout.id]);

            return (
              <div
                key={rollout.id}
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3 bg-zinc-50/50 dark:bg-zinc-900/40"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-zinc-900 dark:text-white">
                      {rollout.service_name || rollout.service_slug}
                    </span>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {rollout.service_slug}
                    </Badge>
                    <Badge variant={getStatusBadgeVariant(rollout.status)}>
                      {rollout.status}
                    </Badge>
                    <Badge variant="secondary" className="font-mono text-[10px]">
                      Expected v{rollout.expected_config_version}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {rollout.updated_instances} IN_SYNC
                    </span>
                    <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {rollout.drifted_instances} DRIFTED
                    </span>
                    <span className="inline-flex items-center gap-1 text-zinc-500">
                      <Clock className="w-3.5 h-3.5" />
                      {rollout.stale_instances} STALE
                    </span>
                  </div>
                </div>

                <div className="w-full h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden flex">
                  {updatedPct > 0 && (
                    <div
                      className="h-full bg-emerald-500 transition-all duration-500"
                      style={{ width: `${updatedPct}%` }}
                    />
                  )}
                  {driftedPct > 0 && (
                    <div
                      className="h-full bg-amber-500 transition-all duration-500"
                      style={{ width: `${driftedPct}%` }}
                    />
                  )}
                  {rollout.stale_instances > 0 && stalePct > 0 && (
                    <div
                      className="h-full bg-zinc-400 dark:bg-zinc-600 transition-all duration-500"
                      style={{ width: `${stalePct}%` }}
                    />
                  )}
                </div>

                {driftedList.length > 0 && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => toggleExpanded(rollout.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                      <span>
                        Inspect {driftedList.length} drifted instance
                        {driftedList.length === 1 ? "" : "s"}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="mt-3 space-y-2">
                        {driftedList.map((inst) => (
                          <div
                            key={inst.id}
                            className="p-3 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                          >
                            <div className="space-y-0.5">
                              <div className="font-mono font-semibold text-zinc-900 dark:text-white">
                                {inst.instance_id}
                                <span className="ml-2 font-normal text-zinc-500">
                                  ({inst.hostname || "unknown-host"})
                                </span>
                              </div>
                              <div className="font-mono text-[11px] text-amber-800 dark:text-amber-300">
                                config_version {inst.active_config_version} != expected{" "}
                                {rollout.expected_config_version}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant="outline" className="font-mono text-[10px]">
                                {inst.client_type}
                              </Badge>
                              {(inst.drift_reasons || []).map((reason, idx) => (
                                <Badge
                                  key={`${inst.id}-${reason.dimension}-${reason.key}-${idx}`}
                                  variant="warning"
                                  className="font-mono text-[10px]"
                                >
                                  {reason.key || reason.dimension}: {reason.actual} {"->"}{" "}
                                  {reason.expected}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
