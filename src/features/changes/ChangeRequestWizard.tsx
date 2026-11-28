"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { changeApi, secretRefApi } from "@/infrastructure/api/phase2";
import {
  ChangeTargetType,
  ConfigValueType,
  Environment,
  ImpactReport,
  KeyMutation,
  ProposedChangePayload,
  ResourceEntity,
  SecretRef,
  ServiceEntity,
  formatErrorMessage,
} from "@/lib/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { BlastRadiusImpactCard } from "./BlastRadiusImpactCard";
import { Plus, Trash2, Eye, Send, Save } from "lucide-react";

export function ChangeRequestWizard({
  projectId,
  initialTargetType = "SERVICE_CONFIG",
  initialEnvId = "",
  initialTargetId = "",
  initialSecretRefId = "",
}: {
  projectId: string;
  initialTargetType?: ChangeTargetType;
  initialEnvId?: string;
  initialTargetId?: string;
  initialSecretRefId?: string;
}) {
  const router = useRouter();
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [services, setServices] = useState<ServiceEntity[]>([]);
  const [resources, setResources] = useState<ResourceEntity[]>([]);
  const [secretRefs, setSecretRefs] = useState<SecretRef[]>([]);

  const [targetType, setTargetType] = useState<ChangeTargetType>(initialTargetType);
  const [envId, setEnvId] = useState(initialEnvId);
  const [targetId, setTargetId] = useState(initialTargetId);
  const [rotateSecretRefId, setRotateSecretRefId] = useState(initialSecretRefId);

  const [title, setTitle] = useState("");
  const [reason, setReason] = useState("");
  const [mutations, setMutations] = useState<KeyMutation[]>([
    { config_key: "", value_type: "STRING", config_value: "", delete: false },
  ]);
  const [metadataPatchJson, setMetadataPatchJson] = useState('{\n  "host": "db.internal",\n  "port": 5432\n}');

  const [impactReport, setImpactReport] = useState<ImpactReport | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  );

  useEffect(() => {
    let mounted = true;
    void (async () => {
      const [envsData, svcsData, resData, refsData] = await Promise.all([
        apiFetch<Environment[]>(`/projects/${projectId}/environments`).catch(() => []),
        apiFetch<ServiceEntity[]>(`/projects/${projectId}/services`).catch(() => []),
        apiFetch<ResourceEntity[]>(`/projects/${projectId}/resources`).catch(() => []),
        secretRefApi.list(projectId).catch(() => []),
      ]);
      if (!mounted) return;
      const envList = Array.isArray(envsData) ? envsData : [];
      setEnvironments(envList);
      setServices(Array.isArray(svcsData) ? svcsData : []);
      setResources(Array.isArray(resData) ? resData : []);
      setSecretRefs(Array.isArray(refsData) ? refsData : []);

      if (!envId && envList.length > 0) {
        setEnvId(envList[0].id);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [projectId, envId]);

  const buildProposedPayload = useCallback((): {
    payload: ProposedChangePayload | null;
    targetUuid: string;
    validationError?: string;
  } => {
    if (targetType === "SERVICE_CONFIG") {
      const valid = mutations.filter((m) => m.config_key.trim() !== "");
      if (valid.length === 0) {
        return {
          payload: null,
          targetUuid: targetId,
          validationError: "Add at least one configuration key mutation.",
        };
      }
      return {
        payload: { config_mutations: valid },
        targetUuid: targetId,
      };
    }

    if (targetType === "RESOURCE_METADATA") {
      try {
        const parsed = JSON.parse(metadataPatchJson) as Record<string, unknown>;
        return {
          payload: { metadata_patch: parsed },
          targetUuid: targetId,
        };
      } catch {
        return {
          payload: null,
          targetUuid: targetId,
          validationError: "Metadata patch must be valid JSON.",
        };
      }
    }

    if (!rotateSecretRefId) {
      return {
        payload: null,
        targetUuid: "",
        validationError: "Select a secret reference to rotate.",
      };
    }

    return {
      payload: { rotate_secret_ref_id: rotateSecretRefId },
      targetUuid: rotateSecretRefId,
    };
  }, [targetType, mutations, targetId, metadataPatchJson, rotateSecretRefId]);

  const runPreviewImpact = useCallback(async () => {
    if (!envId) return;
    const { payload, targetUuid, validationError } = buildProposedPayload();
    if (!payload || !targetUuid || validationError) {
      if (validationError) setError(validationError);
      return;
    }

    setError(null);
    setPreviewLoading(true);
    try {
      const report = await changeApi.previewImpact(projectId, {
        environment_id: envId,
        target_type: targetType,
        target_id: targetUuid,
        proposed_changes: payload,
      });
      setImpactReport(report);
    } catch (err) {
      setError(formatErrorMessage(err, "Failed to preview blast-radius impact"));
      setImpactReport(null);
    } finally {
      setPreviewLoading(false);
    }
  }, [buildProposedPayload, envId, projectId, targetType]);

  // Auto-preview immediately when navigating here from "Rotate Secret" with pre-selected secret ref.
  useEffect(() => {
    if (
      initialTargetType !== "SECRET_ROTATION" ||
      !initialSecretRefId ||
      !envId ||
      secretRefs.length === 0
    ) {
      return;
    }
    let mounted = true;
    void (async () => {
      try {
        const report = await changeApi.previewImpact(projectId, {
          environment_id: envId,
          target_type: "SECRET_ROTATION",
          target_id: initialSecretRefId,
          proposed_changes: { rotate_secret_ref_id: initialSecretRefId },
        });
        if (mounted) setImpactReport(report);
      } catch {
        // Keep wizard interactive even if auto-preview fails
      }
    })();
    return () => {
      mounted = false;
    };
  }, [initialTargetType, initialSecretRefId, envId, secretRefs, projectId]);

  const handleSubmit = async (saveAsDraft: boolean) => {
    setError(null);
    const { payload, targetUuid, validationError } = buildProposedPayload();
    if (validationError || !payload || !targetUuid) {
      setError(validationError || "Target and proposed changes are required.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await changeApi.create(
        projectId,
        {
          environment_id: envId,
          target_type: targetType,
          target_id: targetUuid,
          title,
          reason,
          proposed_changes: payload,
          save_as_draft: saveAsDraft,
        },
        idempotencyKey
      );
      router.push(`/projects/${projectId}/changes/${created.id}`);
    } catch (err) {
      setError(formatErrorMessage(err, "Failed to submit change request"));
    } finally {
      setSubmitting(false);
    }
  };

  const envResources = resources.filter((r) => !envId || r.environment_id === envId);
  const envSecretRefs = secretRefs.filter((r) => !envId || r.environment_id === envId);

  return (
    <div className="space-y-6">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card className="rounded-3xl">
        <CardContent className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="cr-env">Target Environment</Label>
              <Select
                id="cr-env"
                value={envId}
                onChange={(e) => {
                  setEnvId(e.target.value);
                  setImpactReport(null);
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
              <Label htmlFor="cr-target-type">Change Type</Label>
              <Select
                id="cr-target-type"
                value={targetType}
                onChange={(e) => {
                  setTargetType(e.target.value as ChangeTargetType);
                  setTargetId("");
                  setImpactReport(null);
                }}
              >
                <option value="SERVICE_CONFIG">SERVICE_CONFIG</option>
                <option value="RESOURCE_METADATA">RESOURCE_METADATA</option>
                <option value="SECRET_ROTATION">SECRET_ROTATION</option>
              </Select>
            </div>

            {targetType === "SERVICE_CONFIG" && (
              <div className="space-y-1.5">
                <Label htmlFor="cr-service">Target Microservice</Label>
                <Select
                  id="cr-service"
                  value={targetId}
                  onChange={(e) => {
                    setTargetId(e.target.value);
                    setImpactReport(null);
                  }}
                >
                  <option value="">Select service...</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.slug})
                    </option>
                  ))}
                </Select>
              </div>
            )}

            {targetType === "RESOURCE_METADATA" && (
              <div className="space-y-1.5">
                <Label htmlFor="cr-resource">Target Resource</Label>
                <Select
                  id="cr-resource"
                  value={targetId}
                  onChange={(e) => {
                    setTargetId(e.target.value);
                    setImpactReport(null);
                  }}
                >
                  <option value="">Select resource...</option>
                  {envResources.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.slug})
                    </option>
                  ))}
                </Select>
              </div>
            )}

            {targetType === "SECRET_ROTATION" && (
              <div className="space-y-1.5">
                <Label htmlFor="cr-secret-ref">Secret Reference to Rotate</Label>
                <Select
                  id="cr-secret-ref"
                  value={rotateSecretRefId}
                  onChange={(e) => {
                    setRotateSecretRefId(e.target.value);
                    setImpactReport(null);
                  }}
                >
                  <option value="">Select secret ref...</option>
                  {envSecretRefs.map((sr) => (
                    <option key={sr.id} value={sr.id}>
                      {sr.ref_key} (v{sr.version_hint} • {sr.secret_uri})
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="cr-title">Change Title</Label>
              <Input
                id="cr-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Rotate payments-db credential in UAT"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cr-reason">Business Reason</Label>
              <Input
                id="cr-reason"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Scheduled security credential rotation"
              />
            </div>
          </div>

          {targetType === "SERVICE_CONFIG" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Configuration Key Mutations</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setMutations((prev) => [
                      ...prev,
                      { config_key: "", value_type: "STRING", config_value: "", delete: false },
                    ])
                  }
                  className="gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Key</span>
                </Button>
              </div>

              {mutations.map((m, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <Input
                    className="sm:col-span-4 font-mono"
                    placeholder="PAYMENT_RETRY_COUNT"
                    value={m.config_key}
                    onChange={(e) =>
                      setMutations((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, config_key: e.target.value } : row))
                      )
                    }
                  />
                  <Select
                    className="sm:col-span-2"
                    value={m.value_type}
                    onChange={(e) =>
                      setMutations((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, value_type: e.target.value as ConfigValueType } : row
                        )
                      )
                    }
                  >
                    <option value="STRING">STRING</option>
                    <option value="NUMBER">NUMBER</option>
                    <option value="BOOLEAN">BOOLEAN</option>
                    <option value="JSON">JSON</option>
                  </Select>
                  <Input
                    className="sm:col-span-5 font-mono"
                    placeholder="Value"
                    disabled={m.delete}
                    value={m.config_value}
                    onChange={(e) =>
                      setMutations((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, config_value: e.target.value } : row))
                      )
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={mutations.length === 1}
                    onClick={() => setMutations((prev) => prev.filter((_, i) => i !== idx))}
                    className="sm:col-span-1 text-zinc-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          {targetType === "RESOURCE_METADATA" && (
            <div className="space-y-1.5">
              <Label htmlFor="cr-metadata-patch">Connection Metadata Patch (JSON)</Label>
              <textarea
                id="cr-metadata-patch"
                rows={4}
                value={metadataPatchJson}
                onChange={(e) => setMetadataPatchJson(e.target.value)}
                className="flex w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-mono text-zinc-900 dark:text-white"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-zinc-100 dark:border-zinc-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={previewLoading}
              onClick={() => void runPreviewImpact()}
              className="gap-1.5"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{previewLoading ? "Calculating..." : "Preview Blast Radius"}</span>
            </Button>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={submitting}
                onClick={() => void handleSubmit(true)}
                className="gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Draft</span>
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={submitting}
                onClick={() => void handleSubmit(false)}
                className="gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? "Submitting..." : "Submit Change Request"}</span>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <BlastRadiusImpactCard report={impactReport} loading={previewLoading} />
    </div>
  );
}
