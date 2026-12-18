export type ClientType =
  | "CLI"
  | "SDK_JS"
  | "SDK_GO"
  | "SDK_JAVA"
  | "K8S_OPERATOR";

export type DriftStatus =
  | "IN_SYNC"
  | "DRIFTED"
  | "STALE"
  | "DEREGISTERED";

export type RolloutStatus =
  | "IN_PROGRESS"
  | "COMPLETED"
  | "STALLED"
  | "SUPERSEDED";

export type DriftDimension =
  | "SERVICE_CONFIG"
  | "RESOURCE_METADATA"
  | "SECRET_REF";

export interface DriftReason {
  dimension: DriftDimension | string;
  key: string;
  expected: number;
  actual: number;
}

export interface VersionVector {
  config_version: number;
  resource_versions: Record<string, number>;
  secret_versions: Record<string, number>;
}

export interface RuntimeBundle {
  service_id: string;
  environment_id: string;
  project_slug: string;
  service_slug: string;
  environment_slug: string;
  etag: string;
  version_vector: VersionVector;
  configs: Record<string, string>;
  resources: Record<string, Record<string, unknown>>;
  secrets: Record<string, string>;
  flat_env: Record<string, string>;
  generated_at: string;
}

export interface InstanceHeartbeat {
  id: string;
  organization_id: string;
  project_id: string;
  environment_id: string;
  service_id: string;
  instance_id: string;
  hostname: string;
  client_type: ClientType;
  client_version: string;
  deployment_version: string;
  active_config_version: number;
  active_resource_versions: Record<string, number>;
  active_secret_versions: Record<string, number>;
  bundle_checksum: string;
  drift_status: DriftStatus;
  drift_reasons: DriftReason[];
  started_at: string;
  last_seen_at: string;
  deregistered_at?: string | null;
}

export interface ServiceRollout {
  id: string;
  organization_id: string;
  project_id: string;
  environment_id: string;
  change_request_id: string;
  service_id: string;
  expected_config_version: number;
  expected_resource_versions: Record<string, number>;
  expected_secret_versions: Record<string, number>;
  total_instances: number;
  updated_instances: number;
  drifted_instances: number;
  stale_instances: number;
  status: RolloutStatus;
  started_at: string;
  completed_at?: string | null;
  stalled_alerted_at?: string | null;
  updated_at: string;
  service_slug?: string;
  service_name?: string;
  progress_percentage?: number;
  drifted_instances_list?: InstanceHeartbeat[];
}

export interface ServiceRolloutView extends ServiceRollout {
  service_slug: string;
  service_name: string;
  progress_percentage: number;
  drifted_instances_list: InstanceHeartbeat[];
}

export interface FleetSummary {
  project_id: string;
  project_slug: string;
  service_id: string;
  service_slug: string;
  service_name: string;
  environment_id: string;
  environment_slug: string;
  total_instances: number;
  in_sync_count: number;
  drifted_count: number;
  stale_count: number;
  expected_version_vector: VersionVector;
  latest_etag: string;
  instances: InstanceHeartbeat[];
}

export interface ProjectFleetAlert {
  serviceId: string;
  serviceSlug: string;
  serviceName: string;
  environmentSlug: string;
  driftedCount: number;
  staleCount: number;
  totalInstances: number;
}

export interface ProjectFleetHealth {
  totalInstances: number;
  inSyncCount: number;
  driftedCount: number;
  staleCount: number;
  stalledRolloutCount: number;
  alerts: ProjectFleetAlert[];
}
