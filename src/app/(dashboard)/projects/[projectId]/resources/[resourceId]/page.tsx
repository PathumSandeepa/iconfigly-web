"use client";

import React, { useEffect, useState, use, useCallback } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { changeApi, secretRefApi } from "@/infrastructure/api/phase2";
import { Environment, ImpactReport, ResourceEntity, SecretRef } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { SecretRefListCard } from "@/features/secretrefs/SecretRefListCard";
import { RegisterSecretRefModal } from "@/features/secretrefs/RegisterSecretRefModal";
import { BlastRadiusImpactCard } from "@/features/changes/BlastRadiusImpactCard";
import { ArrowLeft, Database, GitPullRequest } from "lucide-react";

export default function ResourceDetailPage({
  params,
}: {
  params: Promise<{ projectId: string; resourceId: string }>;
}) {
  const { projectId, resourceId } = use(params);
  const [resource, setResource] = useState<ResourceEntity | null>(null);
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [secretRefs, setSecretRefs] = useState<SecretRef[]>([]);
  const [impactReport, setImpactReport] = useState<ImpactReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [showRegisterModal, setShowRegisterModal] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [resData, envsData, refsData] = await Promise.all([
        apiFetch<ResourceEntity>(`/projects/${projectId}/resources/${resourceId}`),
        apiFetch<Environment[]>(`/projects/${projectId}/environments`).catch(() => []),
        secretRefApi.list(projectId, { resourceId }).catch(() => []),
      ]);
      setResource(resData);
      setEnvironments(Array.isArray(envsData) ? envsData : []);
      setSecretRefs(Array.isArray(refsData) ? refsData : []);

      if (resData?.environment_id) {
        const preview = await changeApi
          .previewImpact(projectId, {
            environment_id: resData.environment_id,
            target_type: "RESOURCE_METADATA",
            target_id: resData.id,
            proposed_changes: {
              metadata_patch: resData.connection_metadata || { host: "updated.internal" },
            },
          })
          .catch(() => null);
        setImpactReport(preview);
      }
    } catch {
      setResource(null);
    } finally {
      setLoading(false);
    }
  }, [projectId, resourceId]);

  useEffect(() => {
    let mounted = true;
    void (async () => {
      try {
        const [resData, envsData, refsData] = await Promise.all([
          apiFetch<ResourceEntity>(`/projects/${projectId}/resources/${resourceId}`),
          apiFetch<Environment[]>(`/projects/${projectId}/environments`).catch(() => []),
          secretRefApi.list(projectId, { resourceId }).catch(() => []),
        ]);
        if (!mounted) return;
        setResource(resData);
        setEnvironments(Array.isArray(envsData) ? envsData : []);
        setSecretRefs(Array.isArray(refsData) ? refsData : []);

        if (resData?.environment_id) {
          const preview = await changeApi
            .previewImpact(projectId, {
              environment_id: resData.environment_id,
              target_type: "RESOURCE_METADATA",
              target_id: resData.id,
              proposed_changes: {
                metadata_patch: resData.connection_metadata || { host: "updated.internal" },
              },
            })
            .catch(() => null);
          if (mounted) setImpactReport(preview);
        }
      } catch {
        if (mounted) setResource(null);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [projectId, resourceId]);

  const envObj = environments.find((e) => e.id === resource?.environment_id);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center gap-2 text-xs text-zinc-500">
        <Link
          href={`/projects/${projectId}/resources`}
          className="hover:text-zinc-900 dark:hover:text-white inline-flex items-center gap-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Infrastructure</span>
        </Link>
        <span>/</span>
        <span className="font-mono text-zinc-900 dark:text-zinc-200">
          {resource?.slug || resourceId}
        </span>
      </div>

      {loading ? (
        <div className="p-16 text-center text-xs text-zinc-500">Loading resource telemetry...</div>
      ) : !resource ? (
        <div className="p-16 text-center text-xs text-zinc-500">Resource not found.</div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white flex items-center gap-2.5">
                  <Database className="w-6 h-6 text-zinc-700 dark:text-zinc-300" />
                  <span>{resource.name}</span>
                </h1>
                <Badge variant="outline" className="font-mono">
                  {resource.slug}
                </Badge>
                <Badge variant="secondary" className="font-mono">
                  v{resource.version}
                </Badge>
                {envObj && (
                  <Badge variant={envObj.is_production ? "destructive" : "default"}>
                    {envObj.name}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-zinc-500 mt-1">
                Resource Type: <span className="font-mono">{resource.resource_type}</span>
              </p>
            </div>

            <Link
              href={`/projects/${projectId}/changes/new?target_type=RESOURCE_METADATA&target_id=${resource.id}&env_id=${resource.environment_id}`}
            >
              <Button size="sm" className="gap-1.5">
                <GitPullRequest className="w-3.5 h-3.5" />
                <span>Propose Metadata Change</span>
              </Button>
            </Link>
          </div>

          <Card className="rounded-3xl">
            <CardHeader className="p-6 pb-3">
              <CardTitle className="text-sm font-bold">Connection Metadata</CardTitle>
            </CardHeader>
            <CardContent className="p-6 pt-0">
              <pre className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-mono text-zinc-800 dark:text-zinc-200 overflow-x-auto">
                {JSON.stringify(resource.connection_metadata || {}, null, 2)}
              </pre>
            </CardContent>
          </Card>

          <SecretRefListCard
            projectId={projectId}
            refs={secretRefs}
            onOpenRegister={() => setShowRegisterModal(true)}
          />

          <BlastRadiusImpactCard report={impactReport} />

          <RegisterSecretRefModal
            open={showRegisterModal}
            onOpenChange={setShowRegisterModal}
            projectId={projectId}
            environmentId={resource.environment_id}
            resourceId={resource.id}
            onCreated={() => void loadData()}
          />
        </>
      )}
    </div>
  );
}
