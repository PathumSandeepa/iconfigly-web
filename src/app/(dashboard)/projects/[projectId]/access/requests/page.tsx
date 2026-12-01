"use client";

import React, { useEffect, useState, use, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { accessRequestApi } from "@/infrastructure/api/phase2";
import {
  AccessRequest,
  Environment,
  ResourceEntity,
  ServiceEntity,
  User,
} from "@/lib/types";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TempAccessRequestModal } from "@/features/access/TempAccessRequestModal";
import { BreakGlassModal } from "@/features/access/BreakGlassModal";
import { AccessRequestTable } from "@/features/access/AccessRequestTable";
import { LeaseCountdownBadge } from "@/features/access/LeaseCountdownBadge";
import { ArrowLeft, Clock, Flame, Plus } from "lucide-react";

export default function TemporaryAccessRequestsPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);
  const { actor } = useAuth();
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [services, setServices] = useState<ServiceEntity[]>([]);
  const [resources, setResources] = useState<ResourceEntity[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showBreakGlassModal, setShowBreakGlassModal] = useState(false);
  const [activeTab, setActiveTab] = useState<"ALL" | "POST_INCIDENT">("ALL");

  const loadAll = useCallback(async () => {
    try {
      const [reqsData, envsData, svcsData, resData, usersData] = await Promise.all([
        accessRequestApi.list(projectId).catch(() => []),
        apiFetch<Environment[]>(`/projects/${projectId}/environments`).catch(() => []),
        apiFetch<ServiceEntity[]>(`/projects/${projectId}/services`).catch(() => []),
        apiFetch<ResourceEntity[]>(`/projects/${projectId}/resources`).catch(() => []),
        apiFetch<User[]>("/users").catch(() => []),
      ]);
      setRequests(Array.isArray(reqsData) ? reqsData : []);
      setEnvironments(Array.isArray(envsData) ? envsData : []);
      setServices(Array.isArray(svcsData) ? svcsData : []);
      setResources(Array.isArray(resData) ? resData : []);
      setUsers(Array.isArray(usersData) ? usersData : []);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const activeLeases = requests.filter((r) => r.status === "ACTIVE");
  const pendingReviewRequests = requests.filter(
    (r) => r.is_break_glass && r.post_incident_status === "PENDING_REVIEW"
  );
  const breakGlassRequests = requests.filter((r) => r.is_break_glass);
  const visibleRequests = activeTab === "POST_INCIDENT" ? breakGlassRequests : requests;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center gap-2 text-xs text-zinc-500">
        <Link
          href={`/projects/${projectId}/access`}
          className="hover:text-zinc-900 dark:hover:text-white inline-flex items-center gap-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Access Control</span>
        </Link>
        <span>/</span>
        <span className="font-mono text-zinc-900 dark:text-zinc-200">Temporary Requests</span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white flex items-center gap-2.5">
            <Clock className="w-6 h-6 text-zinc-700 dark:text-zinc-300" />
            <span>Temporary Time-Boxed Access</span>
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Just-in-time RBAC leases, ephemeral SQL credentials, and emergency Break-Glass sessions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="destructive"
            onClick={() => setShowBreakGlassModal(true)}
            className="gap-1.5"
          >
            <Flame className="w-4 h-4" />
            <span>Emergency Break-Glass</span>
          </Button>
          <Button onClick={() => setShowRequestModal(true)} className="gap-1.5">
            <Plus className="w-4 h-4" />
            <span>Request Temporary Access</span>
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-2">
        <Button
          type="button"
          size="sm"
          variant={activeTab === "ALL" ? "default" : "ghost"}
          onClick={() => setActiveTab("ALL")}
        >
          All Requests ({requests.length})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === "POST_INCIDENT" ? "default" : "ghost"}
          onClick={() => setActiveTab("POST_INCIDENT")}
          className="gap-1.5"
        >
          <span>Post-Incident Reviews</span>
          {pendingReviewRequests.length > 0 && (
            <Badge variant="warning" className="font-mono text-[10px]">
              {pendingReviewRequests.length} Pending
            </Badge>
          )}
        </Button>
      </div>

      {activeLeases.length > 0 && (
        <Card className="rounded-3xl border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20">
          <CardHeader className="p-5 pb-3">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              <span>Active Elevated Leases ({activeLeases.length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 pt-0 flex flex-wrap gap-3">
            {activeLeases.map((lease) => (
              <div
                key={lease.id}
                className="px-3.5 py-2 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center gap-2.5 text-xs"
              >
                <Badge variant="default" className="font-mono text-[10px]">
                  {lease.requested_role}
                </Badge>
                <span className="font-mono text-zinc-500">{lease.scope_type}</span>
                <LeaseCountdownBadge expiresAt={lease.expires_at} />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card className="rounded-3xl overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="p-12 text-center text-xs text-zinc-500">
              Loading temporary access requests...
            </div>
          ) : (
            <AccessRequestTable
              projectId={projectId}
              requests={visibleRequests}
              currentUserId={actor?.user_id || ""}
              environments={environments}
              services={services}
              resources={resources}
              users={users}
              onUpdated={() => void loadAll()}
            />
          )}
        </CardContent>
      </Card>

      <TempAccessRequestModal
        open={showRequestModal}
        onOpenChange={setShowRequestModal}
        projectId={projectId}
        environments={environments}
        services={services}
        resources={resources}
        onCreated={() => void loadAll()}
      />

      <BreakGlassModal
        open={showBreakGlassModal}
        onOpenChange={setShowBreakGlassModal}
        projectId={projectId}
        environments={environments}
        services={services}
        resources={resources}
        onActivated={() => void loadAll()}
      />
    </div>
  );
}
