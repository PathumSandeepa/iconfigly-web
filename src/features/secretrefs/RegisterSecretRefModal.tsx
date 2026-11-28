"use client";

import React, { useState } from "react";
import { secretRefApi } from "@/infrastructure/api/phase2";
import { SecretProviderType, SecretRef, formatErrorMessage } from "@/lib/types";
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
  const [providerType, setProviderType] = useState<SecretProviderType>("MOCK");
  const [secretURI, setSecretURI] = useState("openbao://secret/uat/payments-db#password");
  const [rotationDays, setRotationDays] = useState("90");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const parsedDays = Number(rotationDays);
      const created = await secretRefApi.create(projectId, {
        environment_id: environmentId,
        resource_id: resourceId,
        service_id: serviceId,
        ref_key: refKey,
        provider_type: providerType,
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
      description="Store an external URI pointer only. Raw secret material never touches PostgreSQL."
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
              <option value="MOCK">MOCK</option>
              <option value="OPENBAO">OPENBAO</option>
            </Select>
          </div>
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
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sr-uri">Secret URI</Label>
          <Input
            id="sr-uri"
            required
            value={secretURI}
            onChange={(e) => setSecretURI(e.target.value)}
            placeholder="openbao://secret/uat/payments-db#password"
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
