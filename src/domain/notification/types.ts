export type ChannelType = "IN_APP" | "EMAIL" | "WEBHOOK";
export type NotificationSeverity = "INFO" | "WARNING" | "CRITICAL";

export interface NotificationRule {
  id: string;
  organization_id: string;
  project_id: string;
  name: string;
  event_types: string[];
  environment_id?: string | null;
  channels: ChannelType[];
  target_team_ids: string[];
  webhook_url?: string;
  has_webhook_secret: boolean;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateNotificationRuleCommand {
  name: string;
  event_types: string[];
  environment_id?: string | null;
  channels: ChannelType[];
  target_team_ids: string[];
  webhook_url?: string;
  webhook_secret?: string;
  is_enabled?: boolean;
}

export interface InAppNotification {
  id: string;
  organization_id: string;
  recipient_user_id: string;
  event_type: string;
  severity: NotificationSeverity;
  title: string;
  message: string;
  link_url?: string;
  metadata: Record<string, unknown>;
  read_at?: string | null;
  created_at: string;
}

export interface InboxResponse {
  items: InAppNotification[];
  unread_count: number;
}
