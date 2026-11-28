"use client";

import React, { useState } from "react";
import { ChangeRequest, formatErrorMessage, isSeparationOfDutiesError } from "@/lib/types";
import { changeApi } from "@/infrastructure/api/phase2";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle2, Lock, ShieldCheck, XCircle } from "lucide-react";

export function ApprovalDecisionPanel({
  projectId,
  change,
  currentUserId,
  onUpdated,
}: {
  projectId: string;
  change: ChangeRequest;
  currentUserId: string;
  onUpdated: (updated: ChangeRequest) => void;
}) {
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const approvals = change.approvals || [];
  const approvedCount = approvals.filter((d) => d.decision === "APPROVED").length;
  const isRequester = change.requested_by === currentUserId;
  const alreadyVoted = approvals.some((d) => d.approver_user_id === currentUserId);
  const canDecide = change.status === "PENDING_APPROVAL" && !alreadyVoted;

  const submitDecision = async (decision: "APPROVED" | "REJECTED") => {
    setError(null);
    setSubmitting(true);
    try {
      const updated = await changeApi.decide(projectId, change.id, decision, comment);
      setComment("");
      onUpdated(updated);
    } catch (err) {
      if (isSeparationOfDutiesError(err)) {
        setError("403 Separation of Duties: You cannot approve or reject your own change request.");
      } else {
        setError(formatErrorMessage(err, `Failed to record ${decision.toLowerCase()} decision`));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="rounded-3xl">
      <CardHeader className="p-6 pb-4 flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base font-bold text-zinc-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-zinc-700 dark:text-zinc-300" />
            <span>Approval Quorum & Decisions</span>
          </CardTitle>
          <CardDescription className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Requires {change.required_approvals} independent approval(s)
          </CardDescription>
        </div>
        <Badge
          variant={approvedCount >= change.required_approvals ? "success" : "warning"}
          className="font-mono text-[11px]"
        >
          {approvedCount} / {change.required_approvals} Approved
        </Badge>
      </CardHeader>

      <CardContent className="p-6 pt-2 space-y-4">
        {isRequester && change.status === "PENDING_APPROVAL" && (
          <Alert>
            <AlertDescription className="flex items-center gap-2 text-xs">
              <Lock className="w-4 h-4 text-amber-500 shrink-0" />
              <span>
                You requested this change. Separation of duties requires another authorized approver.
              </span>
            </AlertDescription>
          </Alert>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {approvals.length > 0 ? (
          <div className="space-y-2">
            {approvals.map((d) => (
              <div
                key={d.id}
                className="flex items-start justify-between p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs"
              >
                <div className="flex items-start gap-2.5">
                  {d.decision === "APPROVED" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-zinc-900 dark:text-white">
                        {d.decision}
                      </span>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {d.approver_role}
                      </Badge>
                      <span className="font-mono text-[10px] text-zinc-500">
                        {d.approver_user_id.slice(0, 8)}...
                      </span>
                    </div>
                    {d.comment && (
                      <p className="text-zinc-600 dark:text-zinc-400 mt-1">{d.comment}</p>
                    )}
                  </div>
                </div>
                <span className="font-mono text-[10px] text-zinc-400">
                  {new Date(d.decided_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-zinc-500">No approval decisions recorded yet.</p>
        )}

        {canDecide && (
          <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-3">
            <textarea
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Optional review comment (required when rejecting)..."
              className="flex w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-white placeholder:text-zinc-400"
            />
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={submitting}
                onClick={() => void submitDecision("REJECTED")}
                className="gap-1.5"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Reject</span>
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={submitting}
                onClick={() => void submitDecision("APPROVED")}
                className="gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve</span>
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
