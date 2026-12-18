import { apiFetch } from "@/lib/api";
import { changeApi } from "@/infrastructure/api/phase2";
import type {
  Environment,
  FleetSummary,
  ProjectFleetAlert,
  ProjectFleetHealth,
  ServiceEntity,
  ServiceRolloutView,
} from "@/lib/types";

export const telemetryApi = {
  getServiceFleet: (projectId: string, serviceSlug: string, envSlug: string) =>
    apiFetch<FleetSummary>(
      `/projects/${projectId}/services/${encodeURIComponent(serviceSlug)}/fleet?env=${encodeURIComponent(envSlug)}`
    ),

  getChangeRollouts: (projectId: string, changeId: string) =>
    apiFetch<ServiceRolloutView[]>(
      `/projects/${projectId}/change-requests/${changeId}/rollouts`
    ),

  getProjectFleetHealth: async (projectId: string): Promise<ProjectFleetHealth> => {
    const [servicesRaw, environmentsRaw, appliedChangesRaw] = await Promise.all([
      apiFetch<ServiceEntity[]>(`/projects/${projectId}/services`).catch(() => []),
      apiFetch<Environment[]>(`/projects/${projectId}/environments`).catch(() => []),
      changeApi.list(projectId, { status: "APPLIED" }).catch(() => []),
    ]);

    const services = Array.isArray(servicesRaw) ? servicesRaw : [];
    const environments = Array.isArray(environmentsRaw) ? environmentsRaw : [];
    const appliedChanges = Array.isArray(appliedChangesRaw) ? appliedChangesRaw.slice(0, 5) : [];

    const fleetTasks: Promise<FleetSummary | null>[] = [];
    for (const service of services) {
      for (const env of environments) {
        fleetTasks.push(
          telemetryApi
            .getServiceFleet(projectId, service.slug, env.slug)
            .catch(() => null)
        );
      }
    }

    const rolloutTasks = appliedChanges.map((change) =>
      telemetryApi.getChangeRollouts(projectId, change.id).catch(() => [])
    );

    const [fleetResults, rolloutResults] = await Promise.all([
      Promise.all(fleetTasks),
      Promise.all(rolloutTasks),
    ]);

    let totalInstances = 0;
    let inSyncCount = 0;
    let driftedCount = 0;
    let staleCount = 0;
    const alerts: ProjectFleetAlert[] = [];

    for (const summary of fleetResults) {
      if (!summary) continue;
      totalInstances += summary.total_instances;
      inSyncCount += summary.in_sync_count;
      driftedCount += summary.drifted_count;
      staleCount += summary.stale_count;
      if (summary.drifted_count > 0 || summary.stale_count > 0) {
        alerts.push({
          serviceId: summary.service_id,
          serviceSlug: summary.service_slug,
          serviceName: summary.service_name,
          environmentSlug: summary.environment_slug,
          driftedCount: summary.drifted_count,
          staleCount: summary.stale_count,
          totalInstances: summary.total_instances,
        });
      }
    }

    let stalledRolloutCount = 0;
    for (const list of rolloutResults) {
      if (!Array.isArray(list)) continue;
      for (const rollout of list) {
        if (rollout.status === "STALLED") {
          stalledRolloutCount += 1;
        }
      }
    }

    return {
      totalInstances,
      inSyncCount,
      driftedCount,
      staleCount,
      stalledRolloutCount,
      alerts,
    };
  },
};
