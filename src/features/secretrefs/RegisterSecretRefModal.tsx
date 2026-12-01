"use client";

import React, { useState } from "react";
import { secretRefApi } from "@/infrastructure/api/phase2";
import {
  SecretEngineType,
  SecretProviderType,
  SecretRef,
  formatErrorMessage,
} from "@/lib/types";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function RegisterSecretRefModal({
  open,
  onOpenChange,
  projectId,
  environmentId,
  resourceId,
  serviceId,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  environmentId: string;
  resourceId?: string;
  serviceId?: string;
  onCreated: (created: SecretRef) => void;
}) {
  const [refKey, setRefKey] = useState("");
  const [providerType, setProviderType] = useState<SecretProviderType>("OPENBAO");
  const [engineType, setEngineType] = useState<SecretEngineType>("KV_V2");
  const [dynamicRoleName, setDynamicRoleName] = useState("payments-db-readonly");
  const [maxLeaseTTLSeconds, setMaxLeaseTTLSeconds] = useState("3600");
  const [secretURI, setSecretURI] = useState("openbao://secret/uat/payments-db#password");
  const [rotationDays, setRotationDays] = useState("90");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleEngineChange = (nextEngine: SecretEngineType) => {
    setEngineType(nextEngine);
    if (
      nextEngine === "DATABASE_DYNAMIC" &&
      secretURI.startsWith("openbao://secret/")
    ) {
      setSecretURI(`openbao://database/creds/${dynamicRoleName.trim() || "payments-db-readonly"}`);
    } else if (
      nextEngine === "KV_V2" &&
      secretURI.startsWith("openbao://database/creds/")
    ) {
      setSecretURI("openbao://secret/uat/payments-db#password");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const parsedDays = Number(rotationDays);
      const parsedTTL = Number(maxLeaseTTLSeconds);
      const created = await secretRefApi.create(projectId, {
        environment_id: environmentId,
        resource_id: resourceId,
        service_id: serviceId,
        ref_key: refKey,
        provider_type: providerType,
        engine_type: engineType,
        dynamic_role_name:
          engineType === "DATABASE_DYNAMIC" ? dynamicRoleName.trim() : undefined,
        max_lease_ttl_seconds:
          engineType === "DATABASE_DYNAMIC" && parsedTTL > 0 ? parsedTTL : undefined,
        secret_uri: secretURI,
        rotation_interval_days: parsedDays > 0 ? parsedDays : undefined,
      });
      setRefKey("");
      onCreated(created);
      onOpenChange(false);
    } catch (err) {
      setError(formatErrorMessage(err, "Failed to register secret reference"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Register Secret Reference Pointer"
      description="Store an external OpenBao URI pointer only. Raw secret material never touches PostgreSQL."
    >
      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="sr-key">Reference Key</Label>
          <Input
            id="sr-key"
            required
            value={refKey}
            onChange={(e) => setRefKey(e.target.value)}
            placeholder="DB_PASSWORD"
            className="font-mono"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="sr-provider">Secret Provider</Label>
            <Select
              id="sr-provider"
              value={providerType}
              onChange={(e) => setProviderType(e.target.value as SecretProviderType)}
            >
              <option value="OPENBAO">OPENBAO</option>
              <option value="MOCK">MOCK</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sr-engine">Secret Engine</Label>
            <Select
              id="sr-engine"
              value={engineType}
              onChange={(e) => handleEngineChange(e.target.value as SecretEngineType)}
            >
              <option value="KV_V2">KV_V2 (Static / Rotated)</option>
              <option value="DATABASE_DYNAMIC">DATABASE_DYNAMIC (Ephemeral SQL)</option>
            </Select>
          </div>
        </div>

        {engineType === "DATABASE_DYNAMIC" ? (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="sr-dynamic-role">OpenBao Database Role</Label>
              <Input
                id="sr-dynamic-role"
                required
                value={dynamicRoleName}
                onChange={(e) => setDynamicRoleName(e.target.value)}
                placeholder="payments-db-readonly"
                className="font-mono"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sr-max-ttl">Max Lease TTL (seconds)</Label>
              <Input
                id="sr-max-ttl"
                type="number"
                min={300}
                max={86400}
                value={maxLeaseTTLSeconds}
                onChange={(e) => setMaxLeaseTTLSeconds(e.target.value)}
                className="font-mono"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="sr-rotation">Rotation Cadence (days)</Label>
            <Input
              id="sr-rotation"
              type="number"
              min={1}
              value={rotationDays}
              onChange={(e) => setRotationDays(e.target.value)}
            />
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="sr-uri">Secret URI</Label>
          <Input
            id="sr-uri"
            required
            value={secretURI}
            onChange={(e) => setSecretURI(e.target.value)}
            placeholder={
              engineType === "DATABASE_DYNAMIC"
                ? "openbao://database/creds/payments-db-readonly"
                : "openbao://secret/uat/payments-db#password"
            }
            className="font-mono"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
          <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={submitting}>
            {submitting ? "Registering..." : "Register Secret Ref"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
