import test from "node:test";
import assert from "node:assert/strict";

import {
  canRequestEphemeralCredentials,
  canReviewBreakGlass,
  formatLeaseTTL,
  validateBreakGlassInput,
} from "../break-glass";
import type { AccessRequest } from "../types";

const baseBreakGlassRequest: AccessRequest = {
  id: "0192e226-9f44-7f1b-a951-8728d48bb701",
  organization_id: "0192e226-9f44-7f1b-a951-8728d48bb702",
  project_id: "0192e226-9f44-7f1b-a951-8728d48bb703",
  environment_id: "0192e226-9f44-7f1b-a951-8728d48bb704",
  requester_user_id: "0192e226-9f44-7f1b-a951-8728d48bb710",
  scope_type: "RESOURCE",
  scope_id: "0192e226-9f44-7f1b-a951-8728d48bb720",
  requested_role: "DEVELOPER",
  duration_minutes: 30,
  reason: "Urgent payment gateway connection pool exhaustion triage",
  status: "ACTIVE",
  is_break_glass: true,
  incident_ticket_id: "INC-2026-0842",
  post_incident_status: "PENDING_REVIEW",
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z",
};

test("validateBreakGlassInput accepts valid tickets and boundary durations", () => {
  for (const ticket of ["INC-2026-0842", "JIRA-992", "pd-4410"]) {
    assert.equal(
      validateBreakGlassInput({
        incidentTicketId: ticket,
        environmentId: "env-1",
        scopeId: "res-1",
        durationMinutes: 15,
        reason: "Diagnosing urgent production incident",
        acknowledged: true,
      }),
      null
    );
  }
  assert.equal(
    validateBreakGlassInput({
      incidentTicketId: "INC-1042",
      environmentId: "env-1",
      scopeId: "res-1",
      durationMinutes: 60,
      reason: "Diagnosing urgent production incident",
      acknowledged: true,
    }),
    null
  );
});

test("validateBreakGlassInput enforces ticket, duration, reason length, and acknowledgment", () => {
  assert.match(
    validateBreakGlassInput({
      incidentTicketId: "INC1042",
      environmentId: "env-1",
      scopeId: "res-1",
      durationMinutes: 30,
      reason: "Diagnosing urgent production incident",
      acknowledged: true,
    }) ?? "",
    /Incident Ticket ID/
  );

  assert.match(
    validateBreakGlassInput({
      incidentTicketId: "INC-1042",
      environmentId: "env-1",
      scopeId: "res-1",
      durationMinutes: 61,
      reason: "Diagnosing urgent production incident",
      acknowledged: true,
    }) ?? "",
    /15 and 60/
  );

  assert.match(
    validateBreakGlassInput({
      incidentTicketId: "INC-1042",
      environmentId: "env-1",
      scopeId: "res-1",
      durationMinutes: 14,
      reason: "Diagnosing urgent production incident",
      acknowledged: true,
    }) ?? "",
    /15 and 60/
  );

  assert.match(
    validateBreakGlassInput({
      incidentTicketId: "INC-1042",
      environmentId: "env-1",
      scopeId: "res-1",
      durationMinutes: 30,
      reason: "too short",
      acknowledged: true,
    }) ?? "",
    /20 characters/
  );

  assert.match(
    validateBreakGlassInput({
      incidentTicketId: "INC-1042",
      environmentId: "env-1",
      scopeId: "res-1",
      durationMinutes: 30,
      reason: "Diagnosing urgent production incident",
      acknowledged: false,
    }) ?? "",
    /acknowledge/
  );
});

test("canReviewBreakGlass enforces Separation of Duties and PENDING_REVIEW status", () => {
  const reviewerId = "0192e226-9f44-7f1b-a951-8728d48bb799";

  assert.equal(canReviewBreakGlass(baseBreakGlassRequest, baseBreakGlassRequest.requester_user_id), false);
  assert.equal(canReviewBreakGlass(baseBreakGlassRequest, ""), false);
  assert.equal(canReviewBreakGlass(baseBreakGlassRequest, reviewerId), true);
  assert.equal(
    canReviewBreakGlass({ ...baseBreakGlassRequest, post_incident_status: "REVIEWED" }, reviewerId),
    false
  );
  assert.equal(
    canReviewBreakGlass({ ...baseBreakGlassRequest, is_break_glass: false }, reviewerId),
    false
  );
});

test("canRequestEphemeralCredentials allows only requester with ACTIVE database RESOURCE grant", () => {
  const resources = [
    { id: baseBreakGlassRequest.scope_id, resource_type: "POSTGRES" as const },
    { id: "redis-id", resource_type: "REDIS" as const },
  ];

  assert.equal(
    canRequestEphemeralCredentials(baseBreakGlassRequest, baseBreakGlassRequest.requester_user_id, resources),
    true
  );
  assert.equal(canRequestEphemeralCredentials(baseBreakGlassRequest, "other-user", resources), false);
  assert.equal(
    canRequestEphemeralCredentials(
      { ...baseBreakGlassRequest, status: "PENDING" },
      baseBreakGlassRequest.requester_user_id,
      resources
    ),
    false
  );
  assert.equal(
    canRequestEphemeralCredentials(
      { ...baseBreakGlassRequest, scope_type: "SERVICE" },
      baseBreakGlassRequest.requester_user_id,
      resources
    ),
    false
  );
  assert.equal(
    canRequestEphemeralCredentials(
      { ...baseBreakGlassRequest, scope_id: "redis-id" },
      baseBreakGlassRequest.requester_user_id,
      resources
    ),
    false
  );
});

test("formatLeaseTTL renders compact human-readable durations", () => {
  assert.equal(formatLeaseTTL(undefined), "24h");
  assert.equal(formatLeaseTTL(3600), "1h");
  assert.equal(formatLeaseTTL(86400), "24h");
  assert.equal(formatLeaseTTL(2700), "45m");
  assert.equal(formatLeaseTTL(5400), "1h 30m");
  assert.equal(formatLeaseTTL(45), "45s");
});
