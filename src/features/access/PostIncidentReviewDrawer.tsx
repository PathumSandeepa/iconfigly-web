"use client";

import React, { useEffect, useState } from "react";
import { accessRequestApi } from "@/infrastructure/api/phase2";
import { canReviewBreakGlass } from "@/domain/access/break-glass";
import { AccessRequest, AuditLog, formatErrorMessage } from "@/lib/types";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle2, Flag, ShieldAlert, Clock } from "lucide-react";

export function PostIncidentReviewDrawer({
  open,
  onOpenChange,
  projectId,
  request,
  currentUserId,
  requesterLabel,
  onReviewed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  request: AccessRequest | null;
  currentUserId: string;
  requesterLabel?: string;
  onReviewed: (updated: AccessRequest) => void;
}) {
  const [auditEntries, setAuditEntries] = useState<AuditLog[]>([]);
  const [loadedForId, setLoadedForId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !request) return;
    let cancelled = false;

    void (async () => {
      try {
        const entries = await accessRequestApi.getAuditWindow(projectId, request.id);
        if (!cancelled) {
          setAuditEntries(Array.isArray(entries) ? entries : []);
          setError(null);
          setLoadedForId(request.id);
        }
      } catch (err) {
        if (!cancelled) {
          setAuditEntries([]);
          setError(formatErrorMessage(err, "Failed to load Break-Glass audit window"));
          setLoadedForId(request.id);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, projectId, request]);

  if (!request) return null;

  const loadingWindow = loadedForId !== request.id;
  const isSameRequester = request.requester_user_id === currentUserId;
  const canSubmit = canReviewBreakGlass(request, currentUserId);

  const handleSubmitDecision = async (status: "REVIEWED" | "FLAGGED") => {
    setError(null);
    setSubmitting(true);
    try {
      const updated = await accessRequestApi.submitPostIncidentReview(projectId, request.id, {
        status,
        notes: notes.trim(),
      });
      setNotes("");
      onReviewed(updated);
      onOpenChange(false);
    } catch (err) {
      setError(formatErrorMessage(err, "Failed to submit post-incident review"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setNotes("");
          setLoadedForId(null);
        }
        onOpenChange(next);
      }}
      title={`Post-Incident Review · ${request.incident_ticket_id || "Break-Glass"}`}
      description="Inspect every action executed during the emergency Break-Glass window before closing or flagging for Security."
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="destructive" className="font-mono">
            BREAK-GLASS
          </Badge>
          {request.incident_ticket_id && (
            <Badge variant="outline" className="font-mono">
              {request.incident_ticket_id}
            </Badge>
          )}
          <Badge
            variant={
              request.post_incident_status === "REVIEWED"
                ? "success"
                : request.post_incident_status === "FLAGGED"
                  ? "destructive"
                  : "warning"
            }
            className="font-mono"
          >
            {request.post_incident_status || "PENDING_REVIEW"}
          </Badge>
        </div>

        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3 text-xs space-y-1">
          <div>
            <span className="text-zinc-500">Engineer:</span>{" "}
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              {requesterLabel || request.requester_user_id}
            </span>
          </div>
          <div>
            <span className="text-zinc-500">Window:</span>{" "}
            <span className="font-mono">
              {new Date(request.created_at).toLocaleString()} →{" "}
              {request.expires_at ? new Date(request.expires_at).toLocaleString() : "Active"}
            </span>
          </div>
          <div className="text-zinc-600 dark:text-zinc-400 pt-1">{request.reason}</div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 font-mono flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>Chronological Audit Window ({auditEntries.length})</span>
          </div>
          <div className="max-h-56 overflow-y-auto rounded-xl border border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800 bg-white dark:bg-zinc-950">
            {loadingWindow ? (
              <div className="p-6 text-center text-xs text-zinc-500">Loading audit events...</div>
            ) : auditEntries.length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-500">
                No audit events recorded during this Break-Glass window.
              </div>
            ) : (
              auditEntries.map((entry) => (
                <div key={entry.id} className="p-2.5 text-xs space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                      {entry.action}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-400">
                      {new Date(entry.created_at).toLocaleTimeString()}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-500 font-mono">
                    {entry.target_type} · {entry.target_slug || entry.target_id.slice(0, 8)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {request.post_incident_status !== "PENDING_REVIEW" ? (
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 text-xs">
            <div className="font-semibold mb-1">Recorded Review Notes</div>
            <p className="text-zinc-600 dark:text-zinc-400">
              {request.post_incident_notes || "No additional notes recorded."}
            </p>
          </div>
        ) : isSameRequester ? (
          <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              Separation of Duties: another ORG_ADMIN or ENV_ADMIN must review this Break-Glass session.
            </span>
          </div>
        ) : (
          <div className="space-y-3 pt-1">
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Post-incident assessment notes (optional for approval, recommended if flagging)..."
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            />
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={submitting || !canSubmit}
                onClick={() => void handleSubmitDecision("FLAGGED")}
                className="gap-1.5"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>Flagged for Security Investigation</span>
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={submitting || !canSubmit}
                onClick={() => void handleSubmitDecision("REVIEWED")}
                className="gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Reviewed &amp; Approved</span>
              </Button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
