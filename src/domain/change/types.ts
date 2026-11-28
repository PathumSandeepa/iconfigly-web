import type { KeyMutation } from "@/domain/configitem/types";

export type ChangeStatus =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "APPLYING"
  | "APPLIED"
  | "FAILED"
  | "ROLLED_BACK"
  | "CANCELLED";

export type ChangeTargetType = "SERVICE_CONFIG" | "RESOURCE_METADATA" | "SECRET_ROTATION";
export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface AffectedServiceNode {
  service_id: string;
  slug: string;
  name: string;
  owner_team_id: string;
  owner_team_slug: string;
  owner_team_name: string;
  distance: number;
  dependency_path: string[];
  access_mode?: string;
}

export interface AffectedTeamSummary {
  team_id: string;
  team_slug: string;
  team_name: string;
  service_slugs: string[];
}

export interface ImpactReport {
  target_type: ChangeTargetType;
  target_id: string;
  target_name: string;
  environment_id: string;
  environment_slug: string;
  is_production: boolean;
  direct_services: AffectedServiceNode[];
  transitive_services: AffectedServiceNode[];
  affected_teams: AffectedTeamSummary[];
  total_affected_services: number;
  risk_score: number;
  risk_level: RiskLevel;
  computed_at: string;
}

export interface ApprovalDecision {
  id: string;
  organization_id: string;
  change_request_id: string;
  approver_user_id: string;
  approver_role: string;
  decision: "APPROVED" | "REJECTED";
  comment: string;
  decided_at: string;
}

export interface AppliedConfigRollbackRef {
  config_item_id: string;
  config_key: string;
  previous_version_number: number;
  was_created: boolean;
}

export interface ProposedChangePayload {
  config_mutations?: KeyMutation[];
  metadata_patch?: Record<string, unknown>;
  rotate_secret_ref_id?: string;
  previous_resource_metadata?: Record<string, unknown>;
  applied_config_refs?: AppliedConfigRollbackRef[];
}

export interface ChangeRequest {
  id: string;
  organization_id: string;
  project_id: string;
  environment_id: string;
  target_type: ChangeTargetType;
  target_id: string;
  title: string;
  reason: string;
  status: ChangeStatus;
  risk_level: RiskLevel;
  risk_score: number;
  proposed_changes: ProposedChangePayload;
  impact_snapshot: ImpactReport | null;
  required_approvals: number;
  requested_by: string;
  applied_by?: string | null;
  applied_at?: string | null;
  rolled_back_by?: string | null;
  rolled_back_at?: string | null;
  rollback_change_request_id?: string | null;
  failure_reason?: string;
  idempotency_key: string;
  created_at: string;
  updated_at: string;
  approvals?: ApprovalDecision[];
}

export interface PreviewImpactCommand {
  environment_id: string;
  target_type: ChangeTargetType;
  target_id: string;
  proposed_changes: ProposedChangePayload;
}

export interface CreateChangeCommand {
  environment_id: string;
  target_type: ChangeTargetType;
  target_id: string;
  title: string;
  reason: string;
  proposed_changes: ProposedChangePayload;
  save_as_draft?: boolean;
}
