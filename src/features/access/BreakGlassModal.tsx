"use client";

import React, { useState } from "react";
import { accessRequestApi } from "@/infrastructure/api/phase2";
import {
  MAX_BREAK_GLASS_DURATION_MINUTES,
  MIN_BREAK_GLASS_DURATION_MINUTES,
  MIN_BREAK_GLASS_REASON_LENGTH,
  validateBreakGlassInput,
} from "@/domain/access/break-glass";
import {
  AccessRequest,
  AccessRequestScopeType,
  Environment,
  ResourceEntity,
  ServiceEntity,
  TemporaryRoleName,
  formatErrorMessage,
} from "@/lib/types";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Flame } from "lucide-react";

export function BreakGlassModal({
  open,
  onOpenChange,
  projectId,
  environments,
  services,
  resources,
  onActivated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  environments: Environment[];
  services: ServiceEntity[];
  resources: ResourceEntity[];
  onActivated: (activated: AccessRequest) => void;
}) {
  const [incidentTicketId, setIncidentTicketId] = useState("");
  const [envId, setEnvId] = useState(environments[0]?.id || "");
  const [scopeType, setScopeType] = useState<AccessRequestScopeType>("RESOURCE");
  const [scopeId, setScopeId] = useState("");
  const [role, setRole] = useState<TemporaryRoleName>("DEVELOPER");
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [reason, setReason] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedEnvId = envId || environments[0]?.id || "";
  const envResources = resources.filter(
    (r) => !selectedEnvId || r.environment_id === selectedEnvId
  );

  const resolvedScopeId =
    scopeType === "ENVIRONMENT"
      ? selectedEnvId
      : scopeId ||
        (scopeType === "SERVICE" ? services[0]?.id : envResources[0]?.id) ||
        "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateBreakGlassInput({
      incidentTicketId,
      environmentId: selectedEnvId,
      scopeId: resolvedScopeId,
      durationMinutes,
      reason,
      acknowledged,
    });
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const activated = await accessRequestApi.triggerBreakGlass(projectId, {
        incident_ticket_id: incidentTicketId.trim().toUpperCase(),
        environment_id: selectedEnvId,
        scope_type: scopeType,
        scope_id: resolvedScopeId,
        requested_role: role,
        duration_minutes: durationMinutes,
        reason: reason.trim(),
      });
      setIncidentTicketId("");
      setReason("");
      setAcknowledged(false);
      onActivated(activated);
      onOpenChange(false);
    } catch (err) {
      setError(formatErrorMessage(err, "Failed to activate Break-Glass emergency session"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Emergency Break-Glass Access"
      description="Bypasses peer pre-approval during active incidents (max 60 minutes). Fires CRITICAL alerts and queues a mandatory post-incident audit review."
    >
      <div className="mb-4 rounded-xl border border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 p-3 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2.5">
        <Flame className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">High-Visibility Governance Event</p>
          <p className="mt-0.5 text-[11px] leading-relaxed">
            Rate-limited to 2 emergency activations per 24 hours. Every API call and secret resolution during this session will be audited for post-incident sign-off.
          </p>
        </div>
      </div>

      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="bg-ticket">Incident Ticket ID</Label>
            <Input
              id="bg-ticket"
              required
              value={incidentTicketId}
              onChange={(e) => setIncidentTicketId(e.target.value)}
              placeholder="INC-2026-0842"
              className="font-mono uppercase"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bg-duration">
              Duration ({MIN_BREAK_GLASS_DURATION_MINUTES}–{MAX_BREAK_GLASS_DURATION_MINUTES} min)
            </Label>
            <Input
              id="bg-duration"
              type="number"
              min={MIN_BREAK_GLASS_DURATION_MINUTES}
              max={MAX_BREAK_GLASS_DURATION_MINUTES}
              required
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="bg-env">Environment</Label>
            <Select
              id="bg-env"
              value={selectedEnvId}
              onChange={(e) => {
                setEnvId(e.target.value);
                setScopeId("");
              }}
            >
              {environments.map((env) => (
                <option key={env.id} value={env.id}>
                  {env.name} ({env.slug})
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bg-scope-type">Target Scope Type</Label>
            <Select
              id="bg-scope-type"
              value={scopeType}
              onChange={(e) => {
                setScopeType(e.target.value as AccessRequestScopeType);
                setScopeId("");
              }}
            >
              <option value="RESOURCE">RESOURCE (Database / Cache)</option>
              <option value="SERVICE">SERVICE (Microservice)</option>
              <option value="ENVIRONMENT">ENVIRONMENT</option>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {scopeType !== "ENVIRONMENT" && (
            <div className="space-y-1.5">
              <Label htmlFor="bg-target">
                Target {scopeType === "SERVICE" ? "Service" : "Resource"}
              </Label>
              <Select
                id="bg-target"
                value={resolvedScopeId}
                onChange={(e) => setScopeId(e.target.value)}
              >
                {scopeType === "SERVICE"
                  ? services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.slug})
                      </option>
                    ))
                  : envResources.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.resource_type})
                      </option>
                    ))}
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="bg-role">Emergency Role</Label>
            <Select
              id="bg-role"
              value={role}
              onChange={(e) => setRole(e.target.value as TemporaryRoleName)}
            >
              <option value="VIEWER">VIEWER</option>
              <option value="DEVELOPER">DEVELOPER</option>
              <option value="SERVICE_LEAD">SERVICE_LEAD</option>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="bg-reason">
            Incident Justification (min {MIN_BREAK_GLASS_REASON_LENGTH} characters)
          </Label>
          <textarea
            id="bg-reason"
            required
            rows={3}
            minLength={MIN_BREAK_GLASS_REASON_LENGTH}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe active outage, blast radius, and immediate mitigation goal..."
            className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
        </div>

        <label className="flex items-start gap-2.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/30 p-3 cursor-pointer">
          <input
            type="checkbox"
            checked={acknowledged}
            onChange={(e) => setAcknowledged(e.target.checked)}
            className="mt-0.5 rounded border-amber-400 text-rose-600 focus:ring-rose-500"
          />
          <span className="text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
            I acknowledge that Security and Organization Admins will receive immediate CRITICAL alerts and inspect my audit window upon completion.
          </span>
        </label>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
          <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            variant="destructive"
            disabled={submitting || !resolvedScopeId}
            className="gap-1.5"
          >
            <Flame className="w-3.5 h-3.5" />
            <span>{submitting ? "Activating..." : "Activate Break-Glass Lease"}</span>
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
