"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { changeApi } from "@/infrastructure/api/phase2";
import { ChangeRequest, formatErrorMessage } from "@/lib/types";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { RiskBadge, ChangeStatusBadge } from "@/features/changes/RiskBadge";
import { BlastRadiusImpactCard } from "@/features/changes/BlastRadiusImpactCard";
import { ApprovalDecisionPanel } from "@/features/changes/ApprovalDecisionPanel";
import { RolloutProgressBar } from "@/features/telemetry/RolloutProgressBar";
import { useChangeRollouts } from "@/features/telemetry/useTelemetry";
import { ArrowLeft, Play, RotateCcw, Send, Ban } from "lucide-react";

export default function ChangeDetailPage({
  params,
}: {
  params: Promise<{ projectId: string; changeId: string }>;
}) {
  const { projectId, changeId } = use(params);
  const { actor } = useAuth();
  const [change, setChange] = useState<ChangeRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rolloutQuery = useChangeRollouts(projectId, changeId, change?.status === "APPLIED");

  useEffect(() => {
    let mounted = true;
    void (async () => {
      try {
        const data = await changeApi.get(projectId, changeId);
        if (mounted) setChange(data);
      } catch {
        if (mounted) setChange(null);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [projectId, changeId]);

  const runAction = async (fn: () => Promise<ChangeRequest>, fallbackErr: string) => {
    setError(null);
    setBusy(true);
    try {
      const updated = await fn();
      setChange(updated);
    } catch (err) {
      setError(formatErrorMessage(err, fallbackErr));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-2 text-xs text-zinc-500">
        <Link
          href={`/projects/${projectId}/changes`}
          className="hover:text-zinc-900 dark:hover:text-white inline-flex items-center gap-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Change Requests</span>
        </Link>
        <span>/</span>
        <span className="font-mono text-zinc-900 dark:text-zinc-200">{changeId.slice(0, 8)}...</span>
      </div>

      {loading ? (
        <div className="p-16 text-center text-xs text-zinc-500">Loading change request...</div>
      ) : !change ? (
        <div className="p-16 text-center text-xs text-zinc-500">Change request not found.</div>
      ) : (
        <>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
                  {change.title}
                </h1>
                <ChangeStatusBadge status={change.status} />
                <RiskBadge level={change.risk_level} score={change.risk_score} />
                <Badge variant="outline" className="font-mono text-[10px]">
                  {change.target_type}
                </Badge>
              </div>
              <p className="text-xs text-zinc-500">{change.reason}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {change.status === "DRAFT" && (
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void runAction(
                      () => changeApi.submitDraft(projectId, change.id),
                      "Failed to submit draft"
                    )
                  }
                  className="gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Submit Draft</span>
                </Button>
              )}

              {change.status === "APPROVED" && (
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void runAction(
                      () => changeApi.apply(projectId, change.id),
                      "Failed to apply change request"
                    )
                  }
                  className="gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Apply Change Now</span>
                </Button>
              )}

              {change.status === "APPLIED" && change.target_type !== "SECRET_ROTATION" && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void runAction(
                      () => changeApi.rollback(projectId, change.id, "Manual rollback from UI"),
                      "Failed to roll back change request"
                    )
                  }
                  className="gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>1-Click Rollback</span>
                </Button>
              )}

              {(change.status === "DRAFT" || change.status === "PENDING_APPROVAL") && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    void runAction(
                      () => changeApi.cancel(projectId, change.id),
                      "Failed to cancel change request"
                    )
                  }
                  className="gap-1.5 text-zinc-500 hover:text-rose-600"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </Button>
              )}
            </div>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {change.status === "APPLIED" && (
            <RolloutProgressBar
              rollouts={rolloutQuery.data || []}
              isLoading={rolloutQuery.isLoading}
              onRefresh={() => void rolloutQuery.refetch()}
            />
          )}

          <Card className="rounded-3xl">
            <CardHeader className="p-6 pb-3">
              <CardTitle className="text-sm font-bold">Proposed Mutation Payload</CardTitle>
            </CardHeader>
            <CardContent className="p-6 pt-0">
              <pre className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-mono text-zinc-800 dark:text-zinc-200 overflow-x-auto">
                {JSON.stringify(change.proposed_changes, null, 2)}
              </pre>
            </CardContent>
          </Card>

          <BlastRadiusImpactCard report={change.impact_snapshot} />

          <ApprovalDecisionPanel
            projectId={projectId}
            change={change}
            currentUserId={actor?.user_id || ""}
            onUpdated={(updated) => setChange(updated)}
          />
        </>
      )}
    </div>
  );
}
