"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { changeApi } from "@/infrastructure/api/phase2";
import { ChangeRequest, ChangeStatus, Environment } from "@/lib/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { RiskBadge, ChangeStatusBadge } from "@/features/changes/RiskBadge";
import { GitPullRequest, Plus } from "lucide-react";

const STATUS_TABS: Array<{ label: string; value: ChangeStatus | "ALL" }> = [
  { label: "All Requests", value: "ALL" },
  { label: "Pending Approval", value: "PENDING_APPROVAL" },
  { label: "Approved & Ready", value: "APPROVED" },
  { label: "Applied History", value: "APPLIED" },
  { label: "Rejected", value: "REJECTED" },
];

export default function ChangeRequestsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);
  const [statusFilter, setStatusFilter] = useState<ChangeStatus | "ALL">("ALL");
  const [changes, setChanges] = useState<ChangeRequest[]>([]);
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      setLoading(true);
      try {
        const [crList, envList] = await Promise.all([
          changeApi
            .list(projectId, statusFilter === "ALL" ? undefined : { status: statusFilter })
            .catch(() => []),
          apiFetch<Environment[]>(`/projects/${projectId}/environments`).catch(() => []),
        ]);
        if (!mounted) return;
        setChanges(Array.isArray(crList) ? crList : []);
        setEnvironments(Array.isArray(envList) ? envList : []);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [projectId, statusFilter]);

  const envMap = new Map(environments.map((e) => [e.id, e.name]));

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white flex items-center gap-2.5">
            <GitPullRequest className="w-6 h-6 text-zinc-700 dark:text-zinc-300" />
            <span>Change Requests Queue</span>
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Blast-radius reviewed changes with Separation of Duties approvals and rollback history.
          </p>
        </div>

        <Link href={`/projects/${projectId}/changes/new`}>
          <Button className="gap-1.5">
            <Plus className="w-4 h-4" />
            <span>New Change Request</span>
          </Button>
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setStatusFilter(tab.value)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
              statusFilter === tab.value
                ? "bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900 dark:border-white"
                : "bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <Card className="rounded-3xl overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="p-12 text-center text-xs text-zinc-500">Loading change requests...</div>
          ) : changes.length === 0 ? (
            <div className="p-12 text-center text-xs text-zinc-500">
              No change requests match the selected filter.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Target Type</TableHead>
                  <TableHead>Environment</TableHead>
                  <TableHead>Blast Radius</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Quorum</TableHead>
                  <TableHead className="text-right">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {changes.map((cr) => {
                  const approvedCount = (cr.approvals || []).filter(
                    (a) => a.decision === "APPROVED"
                  ).length;
                  return (
                    <TableRow key={cr.id}>
                      <TableCell>
                        <Link
                          href={`/projects/${projectId}/changes/${cr.id}`}
                          className="font-semibold text-zinc-900 dark:text-white hover:underline"
                        >
                          {cr.title}
                        </Link>
                        <div className="text-[11px] text-zinc-500 truncate max-w-xs">{cr.reason}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {cr.target_type}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="font-mono text-[10px]">
                          {envMap.get(cr.environment_id) || cr.environment_id.slice(0, 8)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <RiskBadge level={cr.risk_level} score={cr.risk_score} />
                      </TableCell>
                      <TableCell>
                        <ChangeStatusBadge status={cr.status} />
                      </TableCell>
                      <TableCell className="font-mono text-xs text-zinc-500">
                        {approvedCount} / {cr.required_approvals}
                      </TableCell>
                      <TableCell className="text-right">
                        <Link
                          href={`/projects/${projectId}/changes/${cr.id}`}
                          className="text-xs font-semibold text-zinc-900 dark:text-white hover:underline"
                        >
                          Open →
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
