"use client";

import { useQuery } from "@tanstack/react-query";
import { telemetryApi } from "@/infrastructure/api/telemetry";
import type { ServiceRolloutView } from "@/lib/types";

const ACTIVE_POLL_INTERVAL_MS = 5000;
const OVERVIEW_POLL_INTERVAL_MS = 10000;

export function useServiceFleet(
  projectId: string | undefined,
  serviceSlug: string | undefined,
  envSlug: string | undefined,
  enabled = true
) {
  return useQuery({
    queryKey: ["telemetry", "fleet", projectId, serviceSlug, envSlug],
    queryFn: () => {
      if (!projectId || !serviceSlug || !envSlug) {
        throw new Error("Missing fleet query parameters");
      }
      return telemetryApi.getServiceFleet(projectId, serviceSlug, envSlug);
    },
    enabled: Boolean(enabled && projectId && serviceSlug && envSlug),
    refetchInterval: ACTIVE_POLL_INTERVAL_MS,
  });
}

export function useChangeRollouts(
  projectId: string | undefined,
  changeId: string | undefined,
  enabled = true
) {
  return useQuery<ServiceRolloutView[]>({
    queryKey: ["telemetry", "rollouts", projectId, changeId],
    queryFn: () => {
      if (!projectId || !changeId) {
        throw new Error("Missing rollout query parameters");
      }
      return telemetryApi.getChangeRollouts(projectId, changeId);
    },
    enabled: Boolean(enabled && projectId && changeId),
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!Array.isArray(data) || data.length === 0) {
        return ACTIVE_POLL_INTERVAL_MS;
      }
      const hasActive = data.some(
        (rollout) => rollout.status === "IN_PROGRESS" || rollout.status === "STALLED"
      );
      return hasActive ? ACTIVE_POLL_INTERVAL_MS : false;
    },
  });
}

export function useProjectFleetHealth(projectId: string | undefined) {
  return useQuery({
    queryKey: ["telemetry", "project-health", projectId],
    queryFn: () => {
      if (!projectId) {
        throw new Error("Missing project ID");
      }
      return telemetryApi.getProjectFleetHealth(projectId);
    },
    enabled: Boolean(projectId),
    refetchInterval: OVERVIEW_POLL_INTERVAL_MS,
  });
}
