export type ConfigValueType = "STRING" | "NUMBER" | "BOOLEAN" | "JSON";

export interface ConfigItem {
  id: string;
  organization_id: string;
  project_id: string;
  environment_id: string;
  service_id: string;
  config_key: string;
  value_type: ConfigValueType;
  description: string;
  current_version_number: number;
  current_value: string;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface ConfigVersion {
  id: string;
  organization_id: string;
  config_item_id: string;
  version_number: number;
  config_value: string;
  change_request_id?: string | null;
  rollback_from_version?: number | null;
  created_by?: string | null;
  reason: string;
  created_at: string;
}

export interface KeyMutation {
  config_key: string;
  value_type: ConfigValueType;
  config_value: string;
  description?: string;
  delete?: boolean;
}

export interface ConfigEntry {
  config_key: string;
  value_type: ConfigValueType;
  config_value: string;
}

export interface EnvComparisonValueDiff {
  config_key: string;
  source_value_type: ConfigValueType;
  target_value_type: ConfigValueType;
  source_value: string;
  target_value: string;
}

export interface EnvironmentComparisonResult {
  source_env_slug: string;
  target_env_slug: string;
  missing_in_target: ConfigEntry[];
  missing_in_source: ConfigEntry[];
  value_diffs: EnvComparisonValueDiff[];
  matching_keys: string[];
}
