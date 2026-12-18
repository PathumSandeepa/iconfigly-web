"use client";

import React, { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Activity, AlertTriangle, CheckCircle2, Clock, RefreshCw, Terminal } from "lucide-react";
import type { DriftStatus, FleetSummary } from "@/lib/types";

function formatRelativeTime(isoDate: string, nowMs: number | null): string {
  if (!isoDate) {
    return "—";
  }
  const timestamp = new Date(isoDate).getTime();
  if (Number.isNaN(timestamp)) {
    return "—";
  }
  if (nowMs === null) {
    return new Date(isoDate).toLocaleTimeString();
  }
  const diffSeconds = Math.max(0, Math.floor((nowMs - timestamp) / 1000));
  if (diffSeconds < 60) {
    return `${diffSeconds}s ago`;
  }
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  return `${Math.floor(diffHours / 24)}d ago`;
}

function getDriftBadgeVariant(
  status: DriftStatus
): "success" | "warning" | "secondary" | "outline" {
  if (status === "IN_SYNC") {
    return "success";
  }
  if (status === "DRIFTED") {
    return "warning";
  }
  if (status === "STALE") {
    return "secondary";
  }
  return "outline";
}

export function FleetInstanceTable({
  summary,
  isLoading,
  environmentName,
  onRefresh,
  onOpenSdkDrawer,
}: {
  summary?: FleetSummary;
  isLoading: boolean;
  environmentName?: string;
  onRefresh?: () => void;
  onOpenSdkDrawer?: () => void;
}) {
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const initialTimer = setTimeout(() => setNowMs(Date.now()), 0);
    const interval = setInterval(() => setNowMs(Date.now()), 5000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, []);

  const instances = summary?.instances || [];

  return (
    <Card className="rounded-3xl overflow-hidden">
      <CardHeader className="p-6 pb-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Activity className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
            <span>
              Live Fleet & Drift Telemetry ({summary?.total_instances ?? instances.length})
            </span>
          </CardTitle>
          <CardDescription className="text-xs">
            Reporting CLI and SDK instances in {environmentName || summary?.environment_slug || "stage"}
            {summary?.expected_version_vector
              ? ` • Expected Config v${summary.expected_version_vector.config_version}`
              : ""}
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {summary && (
            <>
              <Badge variant="success" className="gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <span>{summary.in_sync_count} IN_SYNC</span>
              </Badge>
              <Badge variant="warning" className="gap-1">
                <AlertTriangle className="w-3 h-3" />
                <span>{summary.drifted_count} DRIFTED</span>
              </Badge>
              <Badge variant="secondary" className="gap-1">
                <Clock className="w-3 h-3" />
                <span>{summary.stale_count} STALE</span>
              </Badge>
            </>
          )}
          {onRefresh && (
            <Button type="button" variant="outline" size="sm" onClick={onRefresh} className="gap-1.5">
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </Button>
          )}
          {onOpenSdkDrawer && (
            <Button type="button" size="sm" onClick={onOpenSdkDrawer} className="gap-1.5">
              <Terminal className="w-3.5 h-3.5" />
              <span>Connect CLI / SDK</span>
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {isLoading ? (
          <div className="p-12 text-center text-xs text-zinc-500">
            Loading reporting instances...
          </div>
        ) : instances.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-xs text-zinc-500">
              No active service instances reporting heartbeats in this environment yet.
            </p>
            {onOpenSdkDrawer && (
              <Button type="button" variant="outline" size="sm" onClick={onOpenSdkDrawer} className="gap-1.5">
                <Terminal className="w-3.5 h-3.5" />
                <span>Open CLI / SDK Quick-Start</span>
              </Button>
            )}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Instance ID</TableHead>
                <TableHead>Host</TableHead>
                <TableHead>Client SDK</TableHead>
                <TableHead>Deploy Ver</TableHead>
                <TableHead>Config Ver</TableHead>
                <TableHead>Drift Status</TableHead>
                <TableHead className="text-right">Last Seen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {instances.map((inst) => (
                <TableRow key={inst.id}>
                  <TableCell>
                    <div className="font-mono font-semibold text-xs text-zinc-900 dark:text-white">
                      {inst.instance_id}
                    </div>
                    {inst.bundle_checksum && (
                      <div className="font-mono text-[10px] text-zinc-500">
                        ETag {inst.bundle_checksum.slice(0, 12)}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-zinc-700 dark:text-zinc-300">
                    {inst.hostname || "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {inst.client_type}
                    </Badge>
                    {inst.client_version && (
                      <span className="ml-1.5 font-mono text-[10px] text-zinc-500">
                        {inst.client_version}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-zinc-500">
                    {inst.deployment_version || "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    v{inst.active_config_version}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={getDriftBadgeVariant(inst.drift_status)}>
                        {inst.drift_status}
                      </Badge>
                      {(inst.drift_reasons || []).map((reason, idx) => (
                        <Badge
                          key={`${inst.id}-${reason.dimension}-${reason.key}-${idx}`}
                          variant="outline"
                          className="font-mono text-[10px] text-amber-700 dark:text-amber-300"
                        >
                          {reason.key || reason.dimension}: {reason.actual} {"->"} {reason.expected}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-zinc-500">
                    {formatRelativeTime(inst.last_seen_at, nowMs)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
