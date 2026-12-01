import { test, expect } from "@playwright/test";
import {
  canRequestEphemeralCredentials,
  canReviewBreakGlass,
  formatLeaseTTL,
  validateBreakGlassInput,
} from "../src/domain/access/break-glass";
import type { AccessRequest } from "../src/domain/access/types";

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

test.describe("Phase 3 Domain Helpers Unit Tests", () => {
  test("validateBreakGlassInput enforces ticket, duration cap, reason length, and acknowledgment", () => {
    for (const ticket of ["INC-2026-0842", "JIRA-992", "pd-4410"]) {
      expect(
        validateBreakGlassInput({
          incidentTicketId: ticket,
          environmentId: "env-1",
          scopeId: "res-1",
          durationMinutes: 15,
          reason: "Diagnosing urgent production incident",
          acknowledged: true,
        })
      ).toBeNull();
    }

    expect(
      validateBreakGlassInput({
        incidentTicketId: "INC1042",
        environmentId: "env-1",
        scopeId: "res-1",
        durationMinutes: 30,
        reason: "Diagnosing urgent production incident",
        acknowledged: true,
      })
    ).toMatch(/Incident Ticket ID/);

    expect(
      validateBreakGlassInput({
        incidentTicketId: "INC-1042",
        environmentId: "env-1",
        scopeId: "res-1",
        durationMinutes: 61,
        reason: "Diagnosing urgent production incident",
        acknowledged: true,
      })
    ).toMatch(/15 and 60/);

    expect(
      validateBreakGlassInput({
        incidentTicketId: "INC-1042",
        environmentId: "env-1",
        scopeId: "res-1",
        durationMinutes: 14,
        reason: "Diagnosing urgent production incident",
        acknowledged: true,
      })
    ).toMatch(/15 and 60/);

    expect(
      validateBreakGlassInput({
        incidentTicketId: "INC-1042",
        environmentId: "env-1",
        scopeId: "res-1",
        durationMinutes: 30,
        reason: "Too short",
        acknowledged: true,
      })
    ).toMatch(/at least 20/);

    expect(
      validateBreakGlassInput({
        incidentTicketId: "INC-1042",
        environmentId: "env-1",
        scopeId: "res-1",
        durationMinutes: 30,
        reason: "Diagnosing urgent production incident",
        acknowledged: false,
      })
    ).toMatch(/acknowledge/);
  });

  test("canReviewBreakGlass enforces Separation of Duties", () => {
    expect(canReviewBreakGlass(baseBreakGlassRequest, baseBreakGlassRequest.requester_user_id)).toBe(false);
    expect(canReviewBreakGlass(baseBreakGlassRequest, "0192e226-9f44-7f1b-a951-8728d48bb799")).toBe(true);
    expect(
      canReviewBreakGlass(
        { ...baseBreakGlassRequest, post_incident_status: "REVIEWED" },
        "0192e226-9f44-7f1b-a951-8728d48bb799"
      )
    ).toBe(false);
    expect(
      canReviewBreakGlass(
        { ...baseBreakGlassRequest, is_break_glass: false },
        "0192e226-9f44-7f1b-a951-8728d48bb799"
      )
    ).toBe(false);
  });

  test("canRequestEphemeralCredentials and formatLeaseTTL validate database grant eligibility", () => {
    const dbResources = [
      { id: "0192e226-9f44-7f1b-a951-8728d48bb720", resource_type: "POSTGRES" as const },
      { id: "0192e226-9f44-7f1b-a951-8728d48bb721", resource_type: "REDIS" as const },
    ];

    expect(
      canRequestEphemeralCredentials(
        baseBreakGlassRequest,
        baseBreakGlassRequest.requester_user_id,
        dbResources
      )
    ).toBe(true);

    expect(
      canRequestEphemeralCredentials(
        baseBreakGlassRequest,
        "other-user",
        dbResources
      )
    ).toBe(false);

    expect(
      canRequestEphemeralCredentials(
        { ...baseBreakGlassRequest, scope_id: "0192e226-9f44-7f1b-a951-8728d48bb721" },
        baseBreakGlassRequest.requester_user_id,
        dbResources
      )
    ).toBe(false);

    expect(formatLeaseTTL(3600)).toBe("1h");
    expect(formatLeaseTTL(1800)).toBe("30m");
    expect(formatLeaseTTL(86400)).toBe("24h");
  });
});
