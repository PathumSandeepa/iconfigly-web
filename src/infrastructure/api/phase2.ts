import { apiFetch } from "@/lib/api";
import type {
  AccessRequest,
  AccessRequestStatus,
  AuditLog,
  BreakGlassAccessCommand,
  ChangeRequest,
  ChangeStatus,
  ConfigItem,
  ConfigVersion,
  CreateChangeCommand,
  CreateNotificationRuleCommand,
  CreateSecretRefCommand,
  EnvironmentComparisonResult,
  EphemeralCredentialsDTO,
  ImpactReport,
  InAppNotification,
  InboxResponse,
  IntegrationsStatus,
  LeaseStatus,
  NotificationRule,
  PostIncidentReviewCommand,
  PostIncidentStatus,
  PreviewImpactCommand,
  RequestTemporaryAccessCommand,
  ResolvedSecretDTO,
  ReviewAccessCommand,
  SecretLease,
  SecretRef,
  VerifySecretRefResult,
} from "@/lib/types";

export const configApi = {
  list: (projectId: string, serviceId: string, envId: string) =>
    apiFetch<ConfigItem[]>(
      `/projects/${projectId}/configs?service_id=${encodeURIComponent(serviceId)}&env_id=${encodeURIComponent(envId)}`
    ),
  versions: (projectId: string, configItemId: string) =>
    apiFetch<ConfigVersion[]>(`/projects/${projectId}/configs/${configItemId}/versions`),
  compareEnvironments: (
    projectId: string,
    serviceId: string,
    baseEnvId: string,
    compareEnvId: string
  ) =>
    apiFetch<EnvironmentComparisonResult>(
      `/projects/${projectId}/configs/compare?service_id=${encodeURIComponent(serviceId)}&base_env_id=${encodeURIComponent(baseEnvId)}&compare_env_id=${encodeURIComponent(compareEnvId)}`
    ),
};

export const secretRefApi = {
  list: (
    projectId: string,
    filters?: { envId?: string; resourceId?: string; serviceId?: string }
  ) => {
    const params = new URLSearchParams();
    if (filters?.envId) params.set("env_id", filters.envId);
    if (filters?.resourceId) params.set("resource_id", filters.resourceId);
    if (filters?.serviceId) params.set("service_id", filters.serviceId);
    const qs = params.toString();
    return apiFetch<SecretRef[]>(`/projects/${projectId}/secret-refs${qs ? `?${qs}` : ""}`);
  },
  create: (projectId: string, cmd: CreateSecretRefCommand) =>
    apiFetch<SecretRef>(`/projects/${projectId}/secret-refs`, {
      method: "POST",
      body: JSON.stringify(cmd),
    }),
  resolve: (projectId: string, secretRefId: string) =>
    apiFetch<ResolvedSecretDTO>(`/projects/${projectId}/secret-refs/${secretRefId}/resolve`, {
      method: "POST",
    }),
  verify: (projectId: string, secretRefId: string) =>
    apiFetch<VerifySecretRefResult>(`/projects/${projectId}/secret-refs/${secretRefId}/verify`, {
      method: "POST",
    }),
  listLeases: (
    projectId: string,
    filters?: { envId?: string; status?: LeaseStatus; accessRequestId?: string }
  ) => {
    const params = new URLSearchParams();
    if (filters?.envId) params.set("env_id", filters.envId);
    if (filters?.status) params.set("status", filters.status);
    if (filters?.accessRequestId) params.set("access_request_id", filters.accessRequestId);
    const qs = params.toString();
    return apiFetch<SecretLease[]>(`/projects/${projectId}/secret-leases${qs ? `?${qs}` : ""}`);
  },
};

export const changeApi = {
  previewImpact: (projectId: string, cmd: PreviewImpactCommand) =>
    apiFetch<ImpactReport>(`/projects/${projectId}/change-requests/preview-impact`, {
      method: "POST",
      body: JSON.stringify(cmd),
    }),
  list: (
    projectId: string,
    filters?: { envId?: string; status?: ChangeStatus; targetId?: string }
  ) => {
    const params = new URLSearchParams();
    if (filters?.envId) params.set("env_id", filters.envId);
    if (filters?.status) params.set("status", filters.status);
    if (filters?.targetId) params.set("target_id", filters.targetId);
    const qs = params.toString();
    return apiFetch<ChangeRequest[]>(`/projects/${projectId}/change-requests${qs ? `?${qs}` : ""}`);
  },
  get: (projectId: string, changeId: string) =>
    apiFetch<ChangeRequest>(`/projects/${projectId}/change-requests/${changeId}`),
  create: (projectId: string, cmd: CreateChangeCommand, idempotencyKey?: string) => {
    const headers: Record<string, string> = {};
    if (idempotencyKey) {
      headers["Idempotency-Key"] = idempotencyKey;
    }
    return apiFetch<ChangeRequest>(`/projects/${projectId}/change-requests`, {
      method: "POST",
      headers,
      body: JSON.stringify(cmd),
    });
  },
  submitDraft: (projectId: string, changeId: string) =>
    apiFetch<ChangeRequest>(`/projects/${projectId}/change-requests/${changeId}/submit`, {
      method: "POST",
    }),
  decide: (
    projectId: string,
    changeId: string,
    decision: "APPROVED" | "REJECTED",
    comment: string
  ) =>
    apiFetch<ChangeRequest>(`/projects/${projectId}/change-requests/${changeId}/decisions`, {
      method: "POST",
      body: JSON.stringify({ decision, comment }),
    }),
  apply: (projectId: string, changeId: string) =>
    apiFetch<ChangeRequest>(`/projects/${projectId}/change-requests/${changeId}/apply`, {
      method: "POST",
    }),
  rollback: (projectId: string, changeId: string, reason: string) =>
    apiFetch<ChangeRequest>(`/projects/${projectId}/change-requests/${changeId}/rollback`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  cancel: (projectId: string, changeId: string) =>
    apiFetch<ChangeRequest>(`/projects/${projectId}/change-requests/${changeId}/cancel`, {
      method: "POST",
    }),
};

export const accessRequestApi = {
  list: (
    projectId: string,
    filters?: {
      envId?: string;
      status?: AccessRequestStatus;
      postIncidentStatus?: PostIncidentStatus;
      isBreakGlass?: boolean;
    }
  ) => {
    const params = new URLSearchParams();
    if (filters?.envId) params.set("env_id", filters.envId);
    if (filters?.status) params.set("status", filters.status);
    if (filters?.postIncidentStatus) params.set("post_incident_status", filters.postIncidentStatus);
    if (filters?.isBreakGlass) params.set("is_break_glass", "true");
    const qs = params.toString();
    return apiFetch<AccessRequest[]>(`/projects/${projectId}/access-requests${qs ? `?${qs}` : ""}`);
  },
  request: (projectId: string, cmd: RequestTemporaryAccessCommand) =>
    apiFetch<AccessRequest>(`/projects/${projectId}/access-requests`, {
      method: "POST",
      body: JSON.stringify(cmd),
    }),
  review: (projectId: string, reqId: string, cmd: ReviewAccessCommand) =>
    apiFetch<AccessRequest>(`/projects/${projectId}/access-requests/${reqId}/review`, {
      method: "POST",
      body: JSON.stringify(cmd),
    }),
  revoke: (projectId: string, reqId: string, reason?: string) =>
    apiFetch<AccessRequest>(`/projects/${projectId}/access-requests/${reqId}/revoke`, {
      method: "POST",
      body: JSON.stringify({ reason: reason || "" }),
    }),
  issueCredentials: (projectId: string, reqId: string) =>
    apiFetch<EphemeralCredentialsDTO>(
      `/projects/${projectId}/access-requests/${reqId}/credentials`,
      {
        method: "POST",
      }
    ),
  triggerBreakGlass: (projectId: string, cmd: BreakGlassAccessCommand) =>
    apiFetch<AccessRequest>(`/projects/${projectId}/access-requests/break-glass`, {
      method: "POST",
      body: JSON.stringify(cmd),
    }),
  getAuditWindow: (projectId: string, reqId: string) =>
    apiFetch<AuditLog[]>(`/projects/${projectId}/access-requests/${reqId}/audit-window`),
  submitPostIncidentReview: (projectId: string, reqId: string, cmd: PostIncidentReviewCommand) =>
    apiFetch<AccessRequest>(
      `/projects/${projectId}/access-requests/${reqId}/post-incident-review`,
      {
        method: "POST",
        body: JSON.stringify(cmd),
      }
    ),
};

export const integrationsApi = {
  getStatus: () => apiFetch<IntegrationsStatus>("/integrations/status"),
};

export const notificationApi = {
  listInbox: (unreadOnly = false) =>
    apiFetch<InboxResponse>(`/notifications${unreadOnly ? "?unread_only=true" : ""}`),
  markRead: (notificationId: string) =>
    apiFetch<InAppNotification>(`/notifications/${notificationId}/read`, {
      method: "PATCH",
    }),
  markAllRead: () =>
    apiFetch<{ marked_read: number }>(`/notifications/read-all`, {
      method: "POST",
    }),
  listRules: (projectId: string) =>
    apiFetch<NotificationRule[]>(`/projects/${projectId}/notification-rules`),
  createRule: (projectId: string, cmd: CreateNotificationRuleCommand) =>
    apiFetch<NotificationRule>(`/projects/${projectId}/notification-rules`, {
      method: "POST",
      body: JSON.stringify(cmd),
    }),
  deleteRule: (projectId: string, ruleId: string) =>
    apiFetch<Record<string, never>>(`/projects/${projectId}/notification-rules/${ruleId}`, {
      method: "DELETE",
    }),
};
