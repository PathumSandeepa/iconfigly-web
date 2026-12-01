export type SubjectType = "USER" | "TEAM";
export type RoleName = "ORG_ADMIN" | "ENV_ADMIN" | "SERVICE_LEAD" | "DEVELOPER" | "VIEWER";
export type ScopeType = "ORG" | "PROJECT" | "ENVIRONMENT" | "SERVICE" | "RESOURCE";

export interface RoleBinding {
  id: string;
  organization_id: string;
  subject_type: SubjectType;
  subject_id: string;
  role_name: RoleName;
  scope_type: ScopeType;
  scope_id: string;
  granted_by?: string | null;
  expires_at?: string | null;
  created_at: string;
}

export interface EffectivePermission {
  subject_type: SubjectType;
  subject_id: string;
  subject_name?: string;
  role_name: string;
  scope_type: string;
  scope_id: string;
  is_inherited: boolean;
  source_scope?: string;
}

export interface CreateRoleBindingCommand {
  subject_type: SubjectType;
  subject_id: string;
  role_name: RoleName;
  scope_type: ScopeType;
  scope_id: string;
  expires_at?: string | null;
}

export type AccessRequestStatus = "PENDING" | "ACTIVE" | "REJECTED" | "EXPIRED" | "REVOKED";
export type TemporaryRoleName = "VIEWER" | "DEVELOPER" | "SERVICE_LEAD";
export type AccessRequestScopeType = "ENVIRONMENT" | "SERVICE" | "RESOURCE";
export type PostIncidentStatus = "NOT_REQUIRED" | "PENDING_REVIEW" | "REVIEWED" | "FLAGGED";

export interface AccessRequest {
  id: string;
  organization_id: string;
  project_id: string;
  environment_id: string;
  requester_user_id: string;
  scope_type: AccessRequestScopeType;
  scope_id: string;
  requested_role: TemporaryRoleName;
  duration_minutes: number;
  reason: string;
  status: AccessRequestStatus;
  reviewed_by?: string | null;
  review_comment?: string;
  reviewed_at?: string | null;
  role_binding_id?: string | null;
  secret_lease_id?: string | null;
  is_break_glass?: boolean;
  incident_ticket_id?: string;
  post_incident_status?: PostIncidentStatus;
  post_incident_notes?: string;
  post_incident_reviewed_by?: string | null;
  post_incident_reviewed_at?: string | null;
  expires_at?: string | null;
  revoked_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface RequestTemporaryAccessCommand {
  environment_id: string;
  scope_type: AccessRequestScopeType;
  scope_id: string;
  requested_role: TemporaryRoleName;
  duration_minutes: number;
  reason: string;
}

export interface BreakGlassAccessCommand extends RequestTemporaryAccessCommand {
  incident_ticket_id: string;
}

export interface PostIncidentReviewCommand {
  status: "REVIEWED" | "FLAGGED";
  notes: string;
}

export interface EphemeralCredentialsDTO {
  lease_id: string;
  secret_lease_id: string;
  username: string;
  password: string;
  host: string;
  port: number;
  database_name: string;
  ttl_seconds: number;
  expires_at: string;
  connection_command: string;
}

export interface ReviewAccessCommand {
  decision: "APPROVED" | "REJECTED";
  comment?: string;
}

export interface RevokeAccessCommand {
  reason?: string;
}
