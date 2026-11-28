"use client";

import React, { Suspense, use } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChangeTargetType } from "@/lib/types";
import { ChangeRequestWizard } from "@/features/changes/ChangeRequestWizard";
import { ArrowLeft, GitPullRequest } from "lucide-react";

function NewChangeContent({ projectId }: { projectId: string }) {
  const searchParams = useSearchParams();
  const rawType = searchParams.get("target_type") as ChangeTargetType | null;
  const targetType: ChangeTargetType =
    rawType === "RESOURCE_METADATA" || rawType === "SECRET_ROTATION"
      ? rawType
      : "SERVICE_CONFIG";
  const envId = searchParams.get("env_id") || "";
  const targetId = searchParams.get("target_id") || "";
  const secretRefId = searchParams.get("secret_ref_id") || "";

  return (
    <ChangeRequestWizard
      projectId={projectId}
      initialTargetType={targetType}
      initialEnvId={envId}
      initialTargetId={targetId}
      initialSecretRefId={secretRefId}
    />
  );
}

export default function NewChangeRequestPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-2 text-xs text-zinc-500">
        <Link
          href={`/projects/${projectId}/changes`}
          className="hover:text-zinc-900 dark:hover:text-white inline-flex items-center gap-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Change Requests</span>
        </Link>
        <span>/</span>
        <span className="font-mono text-zinc-900 dark:text-zinc-200">New</span>
      </div>

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white flex items-center gap-2.5">
          <GitPullRequest className="w-6 h-6 text-zinc-700 dark:text-zinc-300" />
          <span>Create Governed Change Request</span>
        </h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          Preview dependency blast radius and affected teams before submitting for peer approval.
        </p>
      </div>

      <Suspense
        fallback={<div className="p-12 text-center text-xs text-zinc-500">Loading wizard...</div>}
      >
        <NewChangeContent projectId={projectId} />
      </Suspense>
    </div>
  );
}
