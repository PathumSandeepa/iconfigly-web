"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { notificationApi } from "@/infrastructure/api/phase2";
import { Environment, NotificationRule, Team, formatErrorMessage } from "@/lib/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { NotificationRuleModal } from "@/features/notifications/NotificationRuleModal";
import { ArrowLeft, BellRing, Plus, Trash2 } from "lucide-react";

export default function NotificationRulesPage() {
  const { currentProject } = useAuth();
  const projectId = currentProject?.id || "";

  const [rules, setRules] = useState<NotificationRule[]>([]);
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRules = useCallback(async () => {
    if (!projectId) {
      setRules([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [rulesData, envsData, teamsData] = await Promise.all([
        notificationApi.listRules(projectId).catch(() => []),
        apiFetch<Environment[]>(`/projects/${projectId}/environments`).catch(() => []),
        apiFetch<Team[]>("/teams").catch(() => []),
      ]);
      setRules(Array.isArray(rulesData) ? rulesData : []);
      setEnvironments(Array.isArray(envsData) ? envsData : []);
      setTeams(Array.isArray(teamsData) ? teamsData : []);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      if (!projectId) {
        if (mounted) {
          setRules([]);
          setLoading(false);
        }
        return;
      }
      try {
        const [rulesData, envsData, teamsData] = await Promise.all([
          notificationApi.listRules(projectId).catch(() => []),
          apiFetch<Environment[]>(`/projects/${projectId}/environments`).catch(() => []),
          apiFetch<Team[]>("/teams").catch(() => []),
        ]);
        if (!mounted) return;
        setRules(Array.isArray(rulesData) ? rulesData : []);
        setEnvironments(Array.isArray(envsData) ? envsData : []);
        setTeams(Array.isArray(teamsData) ? teamsData : []);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [projectId]);

  const handleDelete = async (ruleId: string) => {
    if (!projectId) return;
    setError(null);
    try {
      await notificationApi.deleteRule(projectId, ruleId);
      await loadRules();
    } catch (err) {
      setError(formatErrorMessage(err, "Failed to delete notification rule"));
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-2 text-xs text-zinc-500">
        <Link
          href="/notifications"
          className="hover:text-zinc-900 dark:hover:text-white inline-flex items-center gap-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Notification Center</span>
        </Link>
        <span>/</span>
        <span className="font-mono text-zinc-900 dark:text-zinc-200">Routing Rules</span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white flex items-center gap-2.5">
            <BellRing className="w-6 h-6 text-zinc-700 dark:text-zinc-300" />
            <span>Notification Routing Rules</span>
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Project: <span className="font-semibold">{currentProject?.name || "Select a project"}</span>
          </p>
        </div>

        <Button disabled={!projectId} onClick={() => setShowModal(true)} className="gap-1.5">
          <Plus className="w-4 h-4" />
          <span>New Rule</span>
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card className="rounded-3xl overflow-hidden">
        <CardContent className="p-0">
          {!projectId ? (
            <div className="p-12 text-center text-xs text-zinc-500">
              Select a project from the top bar to manage notification rules.
            </div>
          ) : loading ? (
            <div className="p-12 text-center text-xs text-zinc-500">Loading routing rules...</div>
          ) : rules.length === 0 ? (
            <div className="p-12 text-center text-xs text-zinc-500">
              No custom notification rules configured for this project.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Rule Name</TableHead>
                  <TableHead>Events</TableHead>
                  <TableHead>Channels</TableHead>
                  <TableHead>Webhook</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rules.map((rule) => (
                  <TableRow key={rule.id}>
                    <TableCell className="font-semibold text-zinc-900 dark:text-white">
                      {rule.name}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {rule.event_types.map((ev) => (
                          <Badge key={ev} variant="outline" className="font-mono text-[10px]">
                            {ev}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {rule.channels.map((ch) => (
                          <Badge key={ch} variant="secondary" className="font-mono text-[10px]">
                            {ch}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-zinc-500">
                      {rule.webhook_url ? (
                        <span>
                          {rule.webhook_url} {rule.has_webhook_secret ? "(HMAC)" : ""}
                        </span>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleDelete(rule.id)}
                        className="text-rose-600 hover:text-rose-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {projectId && (
        <NotificationRuleModal
          open={showModal}
          onOpenChange={setShowModal}
          projectId={projectId}
          environments={environments}
          teams={teams}
          onCreated={() => void loadRules()}
        />
      )}
    </div>
  );
}
