"use client";

import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { configApi } from "@/infrastructure/api/phase2";
import { ConfigItem, Environment, ServiceEntity } from "@/lib/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { ConfigKeyTable } from "@/features/configs/ConfigKeyTable";
import { ConfigDiffViewer } from "@/features/configs/ConfigDiffViewer";
import { EnvComparisonMatrix } from "@/features/configs/EnvComparisonMatrix";
import { SlidersHorizontal, Plus } from "lucide-react";

export default function ConfigsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);
  const [activeTab, setActiveTab] = useState<"KEYS" | "COMPARE">("KEYS");
  const [services, setServices] = useState<ServiceEntity[]>([]);
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [selectedEnvId, setSelectedEnvId] = useState("");
  const [items, setItems] = useState<ConfigItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [diffItem, setDiffItem] = useState<ConfigItem | null>(null);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      try {
        const [svcsData, envsData] = await Promise.all([
          apiFetch<ServiceEntity[]>(`/projects/${projectId}/services`).catch(() => []),
          apiFetch<Environment[]>(`/projects/${projectId}/environments`).catch(() => []),
        ]);
        if (!mounted) return;
        const svcs = Array.isArray(svcsData) ? svcsData : [];
        const envs = Array.isArray(envsData) ? envsData : [];
        setServices(svcs);
        setEnvironments(envs);
        if (svcs.length > 0) setSelectedServiceId((prev) => prev || svcs[0].id);
        if (envs.length > 0) setSelectedEnvId((prev) => prev || envs[0].id);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [projectId]);

  useEffect(() => {
    if (!selectedServiceId || !selectedEnvId) return;
    let mounted = true;
    void (async () => {
      try {
        const list = await configApi.list(projectId, selectedServiceId, selectedEnvId);
        if (mounted) setItems(Array.isArray(list) ? list : []);
      } catch {
        if (mounted) setItems([]);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [projectId, selectedServiceId, selectedEnvId]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white flex items-center gap-2.5">
            <SlidersHorizontal className="w-6 h-6 text-zinc-700 dark:text-zinc-300" />
            <span>Versioned Configuration Explorer</span>
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Inspect immutable config snapshots, compare stage drift, and roll back via Change Requests.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700">
            <button
              type="button"
              onClick={() => setActiveTab("KEYS")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                activeTab === "KEYS"
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                  : "text-zinc-500"
              }`}
            >
              Config Keys
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("COMPARE")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                activeTab === "COMPARE"
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
                  : "text-zinc-500"
              }`}
            >
              Compare Environments
            </button>
          </div>

          <Link
            href={`/projects/${projectId}/changes/new?target_type=SERVICE_CONFIG&target_id=${selectedServiceId}&env_id=${selectedEnvId}`}
          >
            <Button size="sm" className="gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Propose Config Change</span>
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Select
          id="config-service-select"
          value={selectedServiceId}
          onChange={(e) => setSelectedServiceId(e.target.value)}
          className="w-60"
        >
          {services.length === 0 && <option value="">No services found</option>}
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              Service: {s.name} ({s.slug})
            </option>
          ))}
        </Select>

        {activeTab === "KEYS" && (
          <Select
            id="config-env-select"
            value={selectedEnvId}
            onChange={(e) => setSelectedEnvId(e.target.value)}
            className="w-52"
          >
            {environments.map((env) => (
              <option key={env.id} value={env.id}>
                Stage: {env.name} ({env.slug})
              </option>
            ))}
          </Select>
        )}
      </div>

      {activeTab === "KEYS" ? (
        <Card className="rounded-3xl overflow-hidden">
          <CardContent className="p-0">
            <ConfigKeyTable
              items={items}
              loading={loading}
              onInspectHistory={(item) => setDiffItem(item)}
            />
          </CardContent>
        </Card>
      ) : (
        <Card className="rounded-3xl">
          <CardContent className="p-6">
            <EnvComparisonMatrix
              projectId={projectId}
              serviceId={selectedServiceId}
              environments={environments}
            />
          </CardContent>
        </Card>
      )}

      <ConfigDiffViewer
        open={Boolean(diffItem)}
        onOpenChange={(next) => {
          if (!next) setDiffItem(null);
        }}
        projectId={projectId}
        item={diffItem}
      />
    </div>
  );
}
