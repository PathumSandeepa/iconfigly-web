"use client";

import React, { useState } from "react";
import { accessRequestApi } from "@/infrastructure/api/phase2";
import { canRequestEphemeralCredentials } from "@/domain/access/break-glass";
import {
  AccessRequest,
  Environment,
  EphemeralCredentialsDTO,
  ResourceEntity,
  ServiceEntity,
  User,
  formatErrorMessage,
} from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { LeaseCountdownBadge } from "./LeaseCountdownBadge";
import { EphemeralCredentialModal } from "./EphemeralCredentialModal";
import { PostIncidentReviewDrawer } from "./PostIncidentReviewDrawer";
import { CheckCircle2, Ban, XCircle, DatabaseZap, Flame, ClipboardCheck } from "lucide-react";

export function AccessRequestTable({
  projectId,
  requests,
  currentUserId,
  environments,
  services,
  resources,
  users,
  onUpdated,
}: {
  projectId: string;
  requests: AccessRequest[];
  currentUserId: string;
  environments: Environment[];
  services: ServiceEntity[];
  resources: ResourceEntity[];
  users: User[];
  onUpdated: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ephemeralCreds, setEphemeralCreds] = useState<EphemeralCredentialsDTO | null>(null);
  const [showCredsModal, setShowCredsModal] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<AccessRequest | null>(null);

  const envMap = new Map(environments.map((e) => [e.id, e.name]));
  const svcMap = new Map(services.map((s) => [s.id, s.name]));
  const resMap = new Map(resources.map((r) => [r.id, r.name]));
  const userMap = new Map(users.map((u) => [u.id, u.full_name || u.email]));

  const resolveScopeName = (req: AccessRequest) => {
    if (req.scope_type === "ENVIRONMENT") return envMap.get(req.scope_id) || req.scope_id.slice(0, 8);
    if (req.scope_type === "SERVICE") return svcMap.get(req.scope_id) || req.scope_id.slice(0, 8);
    return resMap.get(req.scope_id) || req.scope_id.slice(0, 8);
  };

  const handleReview = async (reqId: string, decision: "APPROVED" | "REJECTED") => {
    setError(null);
    setBusyId(reqId);
    try {
      await accessRequestApi.review(projectId, reqId, {
        decision,
        comment: decision === "REJECTED" ? "Denied by reviewer" : "Approved for incident triage",
      });
      onUpdated();
    } catch (err) {
      setError(formatErrorMessage(err, `Failed to ${decision.toLowerCase()} request`));
    } finally {
      setBusyId(null);
    }
  };

  const handleRevoke = async (reqId: string) => {
    setError(null);
    setBusyId(reqId);
    try {
      await accessRequestApi.revoke(projectId, reqId, "Revoked manually from console");
      onUpdated();
    } catch (err) {
      setError(formatErrorMessage(err, "Failed to revoke temporary access lease"));
    } finally {
      setBusyId(null);
    }
  };

  const handleIssueCredentials = async (reqId: string) => {
    setError(null);
    setBusyId(reqId);
    try {
      const creds = await accessRequestApi.issueCredentials(projectId, reqId);
      setEphemeralCreds(creds);
      setShowCredsModal(true);
      onUpdated();
    } catch (err) {
      setError(formatErrorMessage(err, "Failed to issue ephemeral database credentials"));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-3">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {requests.length === 0 ? (
        <div className="p-12 text-center text-xs text-zinc-500">
          No temporary access requests recorded yet.
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Requester</TableHead>
              <TableHead>Target Scope</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status & Lease</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.map((req) => {
              const isOwn = req.requester_user_id === currentUserId;
              return (
                <TableRow key={req.id}>
                  <TableCell className="font-medium text-xs">
                    {userMap.get(req.requester_user_id) || req.requester_user_id.slice(0, 8)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="font-mono text-[10px] mr-1.5">
                      {req.scope_type}
                    </Badge>
                    <span className="text-xs font-semibold text-zinc-900 dark:text-white">
                      {resolveScopeName(req)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant="default" className="font-mono text-[10px]">
                      {req.requested_role}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {req.is_break_glass && (
                        <Badge variant="destructive" className="font-mono text-[10px] gap-1">
                          <Flame className="w-2.5 h-2.5" />
                          <span>{req.incident_ticket_id || "BREAK-GLASS"}</span>
                        </Badge>
                      )}
                      <Badge
                        variant={
                          req.status === "ACTIVE"
                            ? "success"
                            : req.status === "PENDING"
                              ? "warning"
                              : req.status === "REJECTED" || req.status === "REVOKED"
                                ? "destructive"
                                : "secondary"
                        }
                        className="font-mono text-[10px]"
                      >
                        {req.status}
                      </Badge>
                      {req.status === "ACTIVE" && <LeaseCountdownBadge expiresAt={req.expires_at} />}
                      {req.status === "PENDING" && (
                        <span className="font-mono text-[10px] text-zinc-500">
                          {req.duration_minutes}m requested
                        </span>
                      )}
                      {req.is_break_glass && req.post_incident_status && (
                        <Badge
                          variant={
                            req.post_incident_status === "REVIEWED"
                              ? "success"
                              : req.post_incident_status === "FLAGGED"
                                ? "destructive"
                                : "warning"
                          }
                          className="font-mono text-[10px]"
                        >
                          {req.post_incident_status}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-zinc-600 dark:text-zinc-400 max-w-xs truncate">
                    {req.reason}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                      {req.status === "PENDING" && !isOwn && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            disabled={busyId === req.id}
                            onClick={() => void handleReview(req.id, "APPROVED")}
                            className="gap-1"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Approve</span>
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={busyId === req.id}
                            onClick={() => void handleReview(req.id, "REJECTED")}
                            className="gap-1"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>Reject</span>
                          </Button>
                        </>
                      )}
                      {req.status === "PENDING" && isOwn && (
                        <span className="text-[11px] font-mono text-zinc-400">
                          Awaiting peer review
                        </span>
                      )}
                      {canRequestEphemeralCredentials(req, currentUserId, resources) && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busyId === req.id}
                          onClick={() => void handleIssueCredentials(req.id)}
                          className="gap-1"
                        >
                          <DatabaseZap className="w-3 h-3" />
                          <span>Get Ephemeral DB Credentials</span>
                        </Button>
                      )}
                      {req.is_break_glass && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setReviewTarget(req)}
                          className="gap-1"
                        >
                          <ClipboardCheck className="w-3 h-3" />
                          <span>Post-Incident Review</span>
                        </Button>
                      )}
                      {req.status === "ACTIVE" && (
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={busyId === req.id}
                          onClick={() => void handleRevoke(req.id)}
                          className="gap-1"
                        >
                          <Ban className="w-3 h-3" />
                          <span>Revoke Immediately</span>
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <EphemeralCredentialModal
        open={showCredsModal}
        onOpenChange={(next) => {
          setShowCredsModal(next);
          if (!next) setEphemeralCreds(null);
        }}
        credentials={ephemeralCreds}
      />

      <PostIncidentReviewDrawer
        open={Boolean(reviewTarget)}
        onOpenChange={(next) => {
          if (!next) setReviewTarget(null);
        }}
        projectId={projectId}
        request={reviewTarget}
        currentUserId={currentUserId}
        requesterLabel={
          reviewTarget
            ? userMap.get(reviewTarget.requester_user_id) ||
              reviewTarget.requester_user_id.slice(0, 8)
            : undefined
        }
        onReviewed={() => onUpdated()}
      />
    </div>
  );
}
