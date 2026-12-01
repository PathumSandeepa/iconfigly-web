import type { ResourceEntity } from "../resource/types";
import type { AccessRequest } from "./types";

export const INCIDENT_TICKET_REGEX = /^[A-Z0-9]+(-[0-9]+)+$/;
export const MIN_BREAK_GLASS_DURATION_MINUTES = 15;
export const MAX_BREAK_GLASS_DURATION_MINUTES = 60;
export const MIN_BREAK_GLASS_REASON_LENGTH = 20;

export interface BreakGlassValidationInput {
  incidentTicketId: string;
  environmentId: string;
  scopeId: string;
  durationMinutes: number;
  reason: string;
  acknowledged: boolean;
}

/**
 * Validates Break-Glass activation inputs using the exact backend domain invariants
 * before issuing the emergency grant API call.
 */
export function validateBreakGlassInput(input: BreakGlassValidationInput): string | null {
  const ticket = input.incidentTicketId.trim().toUpperCase();
  if (!INCIDENT_TICKET_REGEX.test(ticket)) {
    return "Incident Ticket ID must match format like INC-2026-0842 or JIRA-992.";
  }
  if (!input.environmentId) {
    return "Target environment is required.";
  }
  if (!input.scopeId) {
    return "Target scope resource, service, or environment is required.";
  }
  if (
    !Number.isInteger(input.durationMinutes) ||
    input.durationMinutes < MIN_BREAK_GLASS_DURATION_MINUTES ||
    input.durationMinutes > MAX_BREAK_GLASS_DURATION_MINUTES
  ) {
    return `Emergency duration must be between ${MIN_BREAK_GLASS_DURATION_MINUTES} and ${MAX_BREAK_GLASS_DURATION_MINUTES} minutes.`;
  }
  if (input.reason.trim().length < MIN_BREAK_GLASS_REASON_LENGTH) {
    return `Emergency justification must be at least ${MIN_BREAK_GLASS_REASON_LENGTH} characters.`;
  }
  if (!input.acknowledged) {
    return "You must acknowledge that Security and Admins will be alerted immediately.";
  }
  return null;
}

/**
 * Enforces Separation of Duties in UI controls: the Break-Glass requester
 * cannot perform their own mandatory post-incident review.
 */
export function canReviewBreakGlass(req: AccessRequest, currentUserId: string): boolean {
  if (!req.is_break_glass) return false;
  if (!currentUserId || req.requester_user_id === currentUserId) return false;
  return req.post_incident_status === "PENDING_REVIEW";
}

const DATABASE_RESOURCE_TYPES = new Set(["POSTGRES", "MYSQL", "DATABASE"]);

/**
 * Returns true when an ACTIVE access request belongs to the caller and targets a database resource
 * capable of issuing ephemeral OpenBao dynamic SQL credentials.
 */
export function canRequestEphemeralCredentials(
  req: AccessRequest,
  currentUserId: string,
  resources: Pick<ResourceEntity, "id" | "resource_type">[]
): boolean {
  if (req.status !== "ACTIVE") return false;
  if (!currentUserId || req.requester_user_id !== currentUserId) return false;
  if (req.scope_type !== "RESOURCE") return false;
  const target = resources.find((r) => r.id === req.scope_id);
  if (!target) return false;
  return DATABASE_RESOURCE_TYPES.has(target.resource_type.toUpperCase());
}

/**
 * Formats lease TTL durations in seconds into a compact human-readable label (e.g. 3600 -> "1h", 2700 -> "45m").
 */
export function formatLeaseTTL(seconds?: number | null): string {
  if (!seconds || seconds <= 0) return "24h";
  if (seconds % 3600 === 0) return `${seconds / 3600}h`;
  if (seconds >= 3600) {
    const h = Math.floor(seconds / 3600);
    const m = Math.round((seconds % 3600) / 60);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  if (seconds >= 60) return `${Math.round(seconds / 60)}m`;
  return `${seconds}s`;
}
