export interface OpenBaoIntegrationStatus {
  provider: string;
  configured: boolean;
  address: string;
  status: string;
  healthy: boolean;
  engines: string[];
  enabled_mounts: Record<string, string>;
}

export interface SMTPIntegrationStatus {
  host: string;
  port: number;
  from: string;
  status: string;
  healthy: boolean;
}

export interface IntegrationsStatus {
  openbao: OpenBaoIntegrationStatus;
  smtp: SMTPIntegrationStatus;
}
