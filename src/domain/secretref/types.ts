export type SecretProviderType = "MOCK" | "OPENBAO";
export type SecretEngineType = "KV_V2" | "DATABASE_DYNAMIC";
export type LeaseStatus = "ACTIVE" | "EXPIRED" | "REVOKED" | "REVOCATION_FAILED";

export interface SecretRef {
  id: string;
  organization_id: string;
  project_id: string;
  environment_id: string;
  resource_id?: string | null;
  service_id?: string | null;
  ref_key: string;
  provider_type: SecretProviderType;
  engine_type?: SecretEngineType;
  dynamic_role_name?: string;
  max_lease_ttl_seconds?: number;
  secret_uri: string;
  version_hint: number;
  rotation_interval_days?: number | null;
  last_rotated_at: string;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateSecretRefCommand {
  environment_id: string;
  resource_id?: string;
  service_id?: string;
  ref_key: string;
  provider_type: SecretProviderType;
  engine_type?: SecretEngineType;
  dynamic_role_name?: string;
  max_lease_ttl_seconds?: number;
  secret_uri: string;
  rotation_interval_days?: number;
}

export interface ResolvedSecretDTO {
  secret_ref_id: string;
  ref_key: string;
  provider_type: SecretProviderType;
  secret_uri: string;
  value: string;
  version: number;
  lease_ttl_seconds: number;
}

export interface VerifySecretRefResult {
  secret_ref_id: string;
  provider_type: SecretProviderType;
  engine_type: SecretEngineType;
  exists: boolean;
  current_version: number;
}

export interface SecretLease {
  id: string;
  organization_id: string;
  project_id: string;
  environment_id: string;
  access_request_id?: string | null;
  secret_ref_id: string;
  user_id: string;
  provider_type: SecretProviderType;
  openbao_lease_id: string;
  ephemeral_username: string;
  lease_ttl_seconds: number;
  status: LeaseStatus;
  revocation_attempts: number;
  last_error?: string;
  issued_at: string;
  expires_at: string;
  revoked_at?: string | null;
}
