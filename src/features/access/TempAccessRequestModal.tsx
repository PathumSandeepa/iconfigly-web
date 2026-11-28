"use client";

import React, { useState } from "react";
import { accessRequestApi } from "@/infrastructure/api/phase2";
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
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function TempAccessRequestModal({
  open,
  onOpenChange,
  projectId,
  environments,
  services,
  resources,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  environments: Environment[];
  services: ServiceEntity[];
  resources: ResourceEntity[];
  onCreated: (created: AccessRequest) => void;
}) {
  const [envId, setEnvId] = useState(environments[0]?.id || "");
  const [scopeType, setScopeType] = useState<AccessRequestScopeType>("ENVIRONMENT");
  const [scopeId, setScopeId] = useState(environments[0]?.id || "");
  const [role, setRole] = useState<TemporaryRoleName>("VIEWER");
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedEnvId = envId || environments[0]?.id || "";
  const envResources = resources.filter((r) => !selectedEnvId || r.environment_id === selectedEnvId);

  const resolvedScopeId =
    scopeType === "ENVIRONMENT"
      ? selectedEnvId
      : scopeId || (scopeType === "SERVICE" ? services[0]?.id : envResources[0]?.id) || "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const created = await accessRequestApi.request(projectId, {
        environment_id: selectedEnvId,
        scope_type: scopeType,
        scope_id: resolvedScopeId,
        requested_role: role,
        duration_minutes: durationMinutes,
        reason,
      });
      setReason("");
      onCreated(created);
      onOpenChange(false);
    } catch (err) {
      setError(formatErrorMessage(err, "Failed to request temporary access"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Request Temporary Time-Boxed Access"
      description="Elevate privileges temporarily with automatic expiration and mandatory peer approval."
    >
      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="ta-env">Environment</Label>
            <Select
              id="ta-env"
              value={selectedEnvId}
              onChange={(e) => {
                setEnvId(e.target.value);
                if (scopeType === "ENVIRONMENT") setScopeId(e.target.value);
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
            <Label htmlFor="ta-scope-type">Scope Type</Label>
            <Select
              id="ta-scope-type"
              value={scopeType}
              onChange={(e) => {
                const next = e.target.value as AccessRequestScopeType;
                setScopeType(next);
                setScopeId("");
              }}
            >
              <option value="ENVIRONMENT">ENVIRONMENT</option>
              <option value="SERVICE">SERVICE</option>
              <option value="RESOURCE">RESOURCE</option>
            </Select>
          </div>
        </div>

        {scopeType !== "ENVIRONMENT" && (
          <div className="space-y-1.5">
            <Label htmlFor="ta-scope-target">
              {scopeType === "SERVICE" ? "Target Service" : "Target Resource"}
            </Label>
            <Select
              id="ta-scope-target"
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
                      {r.name} ({r.slug})
                    </option>
                  ))}
            </Select>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="ta-role">Requested Role</Label>
            <Select
              id="ta-role"
              value={role}
              onChange={(e) => setRole(e.target.value as TemporaryRoleName)}
            >
              <option value="VIEWER">VIEWER</option>
              <option value="DEVELOPER">DEVELOPER</option>
              <option value="SERVICE_LEAD">SERVICE_LEAD</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ta-duration">Duration Lease</Label>
            <Select
              id="ta-duration"
              value={String(durationMinutes)}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
            >
              <option value="15">15 minutes</option>
              <option value="30">30 minutes</option>
              <option value="60">1 hour</option>
              <option value="120">2 hours</option>
              <option value="240">4 hours</option>
              <option value="480">8 hours</option>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ta-reason">Justification (min 10 chars)</Label>
          <textarea
            id="ta-reason"
            required
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Investigating production payment latency spike INC-442..."
            className="flex w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-white"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
          <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={submitting}>
            {submitting ? "Submitting..." : "Submit Request"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
