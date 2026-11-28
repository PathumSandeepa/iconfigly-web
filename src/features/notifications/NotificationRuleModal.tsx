"use client";

import React, { useState } from "react";
import { notificationApi } from "@/infrastructure/api/phase2";
import {
  ChannelType,
  Environment,
  NotificationRule,
  Team,
  formatErrorMessage,
} from "@/lib/types";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";

const AVAILABLE_EVENTS = [
  "change.requested",
  "change.approved",
  "change.rejected",
  "change.applied",
  "change.rolled_back",
  "access.requested",
  "access.granted",
  "access.revoked",
  "access.expired",
];

export function NotificationRuleModal({
  open,
  onOpenChange,
  projectId,
  environments,
  teams,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  environments: Environment[];
  teams: Team[];
  onCreated: (created: NotificationRule) => void;
}) {
  const [name, setName] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<string[]>(["change.applied", "change.requested"]);
  const [envId, setEnvId] = useState("");
  const [selectedChannels, setSelectedChannels] = useState<ChannelType[]>(["IN_APP", "EMAIL"]);
  const [selectedTeams, setSelectedTeams] = useState<string[]>([]);
  const [webhookURL, setWebhookURL] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleItem = <T extends string>(list: T[], val: T, setter: (next: T[]) => void) => {
    if (list.includes(val)) {
      setter(list.filter((item) => item !== val));
    } else {
      setter([...list, val]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const created = await notificationApi.createRule(projectId, {
        name,
        event_types: selectedEvents,
        environment_id: envId || null,
        channels: selectedChannels,
        target_team_ids: selectedTeams,
        webhook_url: selectedChannels.includes("WEBHOOK") ? webhookURL : "",
        webhook_secret: selectedChannels.includes("WEBHOOK") ? webhookSecret : "",
      });
      setName("");
      setWebhookURL("");
      setWebhookSecret("");
      onCreated(created);
      onOpenChange(false);
    } catch (err) {
      setError(formatErrorMessage(err, "Failed to create notification rule"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Create Notification Routing Rule"
      description="Route governance and blast-radius events to engineering squads via In-App, Email, or HMAC-signed Webhooks."
      className="max-w-xl"
    >
      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="nr-name">Rule Name</Label>
            <Input
              id="nr-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="PROD Security Escalation"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="nr-env">Environment Scope</Label>
            <Select id="nr-env" value={envId} onChange={(e) => setEnvId(e.target.value)}>
              <option value="">All Environments</option>
              {environments.map((env) => (
                <option key={env.id} value={env.id}>
                  {env.name} ({env.slug})
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Trigger Event Types</Label>
          <div className="flex flex-wrap gap-1.5">
            {AVAILABLE_EVENTS.map((ev) => {
              const active = selectedEvents.includes(ev);
              return (
                <button
                  key={ev}
                  type="button"
                  onClick={() => toggleItem(selectedEvents, ev, setSelectedEvents)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border cursor-pointer transition-colors ${
                    active
                      ? "bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900 dark:border-white"
                      : "bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800"
                  }`}
                >
                  {ev}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Delivery Channels</Label>
          <div className="flex gap-2">
            {(["IN_APP", "EMAIL", "WEBHOOK"] as ChannelType[]).map((ch) => {
              const active = selectedChannels.includes(ch);
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => toggleItem(selectedChannels, ch, setSelectedChannels)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-mono border cursor-pointer ${
                    active
                      ? "bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900 dark:border-white"
                      : "bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800"
                  }`}
                >
                  {ch}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Notify Additional Teams (optional)</Label>
          <div className="flex flex-wrap gap-1.5">
            {teams.map((t) => {
              const active = selectedTeams.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleItem(selectedTeams, t.id, setSelectedTeams)}
                  className={`px-2.5 py-1 rounded-lg text-xs border cursor-pointer ${
                    active
                      ? "bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900 dark:border-white"
                      : "bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800"
                  }`}
                >
                  {t.name}
                </button>
              );
            })}
          </div>
        </div>

        {selectedChannels.includes("WEBHOOK") && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950">
            <div className="space-y-1">
              <Label htmlFor="nr-webhook-url">Webhook URL</Label>
              <Input
                id="nr-webhook-url"
                required
                value={webhookURL}
                onChange={(e) => setWebhookURL(e.target.value)}
                placeholder="https://hooks.slack.com/services/..."
                className="font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="nr-webhook-secret">Signing Secret (AES-256 Encrypted)</Label>
              <Input
                id="nr-webhook-secret"
                type="password"
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                placeholder="whsec_..."
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
          <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={submitting}>
            {submitting ? "Saving..." : "Create Rule"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
