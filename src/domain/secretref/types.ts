export type SecretProviderType = "MOCK" | "OPENBAO";

export interface SecretRef {
  id: string;
  organization_id: string;
  project_id: string;
  environment_id: string;
  resource_id?: string | null;
  service_id?: string | null;
  ref_key: string;
  provider_type: SecretProviderType;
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
