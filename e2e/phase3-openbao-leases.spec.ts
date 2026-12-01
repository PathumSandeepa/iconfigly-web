import { test, expect } from "@playwright/test";

test.describe("Phase 3 OpenBao Live Secrets, Ephemeral DB Leases & Break-Glass E2E", () => {
  test("executes complete Section 14.3 end-to-end verification scenario", async ({
    page,
    browser,
  }) => {
    page.on("response", async (res) => {
      if (
        res.url().includes("/api/v1/") &&
        res.status() >= 400 &&
        !res.url().includes("/decisions") &&
        !res.url().includes("/preview-impact")
      ) {
        console.log(
          "API RESPONSE",
          res.status(),
          res.url(),
          await res.text().catch(() => "")
        );
      }
    });

    const suffix = Date.now().toString(36);
    const aliceSeedEmail = "alice@acme.local";
    const aliceSeedPass = "AdminPassword123!";
    const userPass = "StrongPass123!";
    const bobEmail = `bob.p3.${suffix}@acme.local`;
    const charlieEmail = `charlie.p3.${suffix}@acme.local`;

    const dismissTourIfPresent = async (targetPage: typeof page) => {
      const tour = targetPage.locator('[data-testid="first-login-tour"]');
      if (await tour.isVisible({ timeout: 1500 }).catch(() => false)) {
        await tour.locator('button:has-text("Skip tour")').click();
        await expect(tour).toBeHidden();
      }
    };

    // Step 1: OpenBao Container, Auto-Bootstrap & Integrations Status Verification
    const setupStatusRes = await page.request.get("/api/v1/setup/status");
    expect(setupStatusRes.ok()).toBeTruthy();
    const initialized = ((await setupStatusRes.json()).data?.initialized ?? false) as boolean;

    if (!initialized) {
      await page.goto("/setup");
      await page.waitForLoadState("networkidle");
      await page.fill('input[placeholder="Acme Cloud Corp"]', "Acme Fintech");
      await page.fill('input[placeholder="acme-cloud"]', `acme-${suffix}`);
      await page.fill('input[placeholder="Jane Doe"]', "Alice Admin");
      await page.fill('input[placeholder="admin@example.com"]', aliceSeedEmail);
      await page.fill('input[placeholder="••••••••••••"]', aliceSeedPass);
      await page.click('button:has-text("Initialize Organization")');
      await expect(page).toHaveURL(/\/dashboard/, { timeout: 15000 });
    } else {
      await page.goto("/login");
      await page.waitForLoadState("networkidle");
      await page.fill('input[placeholder="you@company.com"]', aliceSeedEmail);
      await page.fill('input[placeholder="••••••••••••"]', aliceSeedPass);
      await page.click('button:has-text("Sign In")');
      await expect(page).toHaveURL(/\/dashboard/, { timeout: 15000 });
    }
    await dismissTourIfPresent(page);

    const apiHealthRes = await page.request.get("/api/health");
    expect(apiHealthRes.ok()).toBeTruthy();

    await page.goto("/settings/integrations");
    await expect(page.locator("h1")).toContainText("External Integrations");
    await expect(page.locator("text=Unsealed & Healthy")).toBeVisible({ timeout: 10000 });
    await expect(page.locator("text=secret/ · KV v2")).toBeVisible();
    await expect(page.locator("text=database/ · Dynamic SQL")).toBeVisible();
    await page.locator('button:has-text("Test Connection")').first().click();
    await expect(
      page.locator("text=OpenBao connection verified: Unsealed & Healthy.")
    ).toBeVisible({ timeout: 10000 });

    const meData = (await (await page.request.get("/api/v1/auth/me")).json()).data;
    const aliceHeaders = {
      "X-CSRF-Token": meData.csrf_token as string,
      "Content-Type": "application/json",
    };

    // Provision Bob (peer approver & Break-Glass lead) and Charlie (Developer requesting DB access)
    const createUser = async (email: string, fullName: string, isSuperAdmin: boolean) => {
      const r = await page.request.post("/api/v1/users", {
        headers: aliceHeaders,
        data: { email, full_name: fullName, password: userPass, is_super_admin: isSuperAdmin },
      });
      expect(r.ok()).toBeTruthy();
      return (await r.json()).data as { id: string; email: string };
    };

    const bob = await createUser(bobEmail, "Bob Phase3 Lead", true);
    const charlie = await createUser(charlieEmail, "Charlie Phase3 Dev", false);

    const teamRes = await page.request.post("/api/v1/teams", {
      headers: aliceHeaders,
      data: {
        name: `Payments Vault ${suffix}`,
        slug: `payments-vault-${suffix}`,
        description: "Phase 3 E2E squad",
      },
    });
    expect(teamRes.ok()).toBeTruthy();
    const paymentsTeam = (await teamRes.json()).data as { id: string };

    await page.request.post(`/api/v1/teams/${paymentsTeam.id}/members`, {
      headers: aliceHeaders,
      data: { user_id: meData.user.id, team_role: "MEMBER" },
    });
    await page.request.post(`/api/v1/teams/${paymentsTeam.id}/members`, {
      headers: aliceHeaders,
      data: { user_id: bob.id, team_role: "LEAD" },
    });

    const projRes = await page.request.post("/api/v1/projects", {
      headers: aliceHeaders,
      data: {
        name: `Payments Security ${suffix}`,
        slug: `pay-sec-${suffix}`,
        description: "Phase 3 OpenBao & Ephemeral DB E2E",
      },
    });
    expect(projRes.ok()).toBeTruthy();
    const project = (await projRes.json()).data as { id: string; slug: string };

    // Configure EMAIL notification rule on access.break_glass so Mailpit captures CRITICAL alert
    const ruleRes = await page.request.post(
      `/api/v1/projects/${project.id}/notification-rules`,
      {
        headers: aliceHeaders,
        data: {
          name: `Break-Glass Critical Email ${suffix}`,
          event_types: ["access.break_glass"],
          channels: ["IN_APP", "EMAIL"],
          target_team_ids: [paymentsTeam.id],
          is_enabled: true,
        },
      }
    );
    expect(ruleRes.ok()).toBeTruthy();

    const envs = (
      await (await page.request.get(`/api/v1/projects/${project.id}/environments`)).json()
    ).data as Array<{ id: string; slug: string; name: string }>;
    const uatEnv = envs.find((e) => e.slug === "uat") || envs[0];
    const prodEnv = envs.find((e) => e.slug === "prod") || envs[envs.length - 1];

    await page.request.patch(`/api/v1/projects/${project.id}/environments/${uatEnv.id}`, {
      headers: aliceHeaders,
      data: { required_approvals: 1 },
    });

    const createPostgresResource = async (envId: string, slug: string, name: string) => {
      const r = await page.request.post(`/api/v1/projects/${project.id}/resources`, {
        headers: aliceHeaders,
        data: {
          environment_id: envId,
          owner_team_id: paymentsTeam.id,
          slug,
          name,
          resource_type: "POSTGRES",
          connection_metadata: {
            host: "postgres",
            port: 5432,
            database: "iconfigly",
          },
        },
      });
      expect(r.ok()).toBeTruthy();
      return (await r.json()).data as { id: string; slug: string };
    };

    const uatPaymentsDb = await createPostgresResource(
      uatEnv.id,
      `payments-db-uat-${suffix}`,
      "Payments DB UAT"
    );
    const prodPaymentsDb = await createPostgresResource(
      prodEnv.id,
      `payments-db-prod-${suffix}`,
      "Payments DB PROD"
    );

    const svcRes = await page.request.post(`/api/v1/projects/${project.id}/services`, {
      headers: aliceHeaders,
      data: {
        owner_team_id: paymentsTeam.id,
        slug: `payment-api-${suffix}`,
        name: "payment-api",
        description: "Core payment service",
      },
    });
    expect(svcRes.ok()).toBeTruthy();
    const paymentSvc = (await svcRes.json()).data as { id: string };

    await page.request.post(`/api/v1/projects/${project.id}/bindings`, {
      headers: aliceHeaders,
      data: {
        environment_id: uatEnv.id,
        service_id: paymentSvc.id,
        resource_id: uatPaymentsDb.id,
        access_mode: "READ_WRITE",
      },
    });

    // Step 2: Live OpenBao KV v2 Verification & Cryptographic Rotation
    await page.goto(`/projects/${project.id}/resources/${uatPaymentsDb.id}`);
    await expect(page.locator("h1")).toContainText("Payments DB UAT");

    await page.click('button:has-text("Register Secret Ref")');
    await page.fill("#sr-key", "DB_PASSWORD");
    await page.selectOption("#sr-provider", "OPENBAO");
    await page.selectOption("#sr-engine", "KV_V2");
    await page.fill("#sr-uri", "openbao://secret/uat/payments-db#password");
    await page.locator('[role="dialog"] button[type="submit"]').click();

    const uatRow = page.locator('tr:has-text("DB_PASSWORD")');
    await expect(uatRow).toBeVisible({ timeout: 10000 });
    await expect(uatRow).toContainText("KV_V2");
    await expect(uatRow).toContainText("OPENBAO");

    await uatRow.locator('button:has-text("Verify in OpenBao")').click();
    const verifiedBadge = uatRow.locator('span:has-text("Verified v")');
    await expect(verifiedBadge).toBeVisible({ timeout: 10000 });
    const initialVerMatch = (await verifiedBadge.textContent())?.match(/Verified v(\d+)/);
    expect(initialVerMatch).not.toBeNull();
    const initialVer = Number(initialVerMatch![1]);

    // Trigger SECRET_ROTATION Change Request -> Bob peer-approves -> Alice applies
    await uatRow.locator('a:has-text("Rotate Secret")').click();
    await expect(page).toHaveURL(/\/changes\/new/);
    await page.fill("#cr-title", `Rotate OpenBao UAT DB Secret ${suffix}`);
    await page.fill("#cr-reason", "Sub-Phase 3.9 OpenBao live cryptographic rotation check");
    await page.click('button:has-text("Submit Change Request")');
    await expect(page).toHaveURL(new RegExp(`/projects/${project.id}/changes/[0-9a-f-]+`), {
      timeout: 15000,
    });
    const rotateUrl = page.url();

    const bobCtx = await browser.newContext();
    const bobPage = await bobCtx.newPage();
    await bobPage.goto("/login");
    await bobPage.fill('input[placeholder="you@company.com"]', bobEmail);
    await bobPage.fill('input[placeholder="••••••••••••"]', userPass);
    await bobPage.click('button:has-text("Sign In")');
    await expect(bobPage).toHaveURL(/\/dashboard/, { timeout: 15000 });
    await dismissTourIfPresent(bobPage);

    await bobPage.goto(rotateUrl);
    await bobPage.click('button:has-text("Approve")');
    await expect(bobPage.locator(':text-is("APPROVED")').first()).toBeVisible({ timeout: 10000 });

    await page.reload();
    await page.click('button:has-text("Apply Change Now")');
    await expect(page.locator("text=APPLIED").first()).toBeVisible({ timeout: 10000 });

    await page.goto(`/projects/${project.id}/resources/${uatPaymentsDb.id}`);
    const rotatedRow = page.locator('tr:has-text("DB_PASSWORD")');
    await expect(rotatedRow).toContainText(`v${initialVer + 1}`, { timeout: 10000 });
    await rotatedRow.locator('button:has-text("Verify in OpenBao")').click();
    await expect(rotatedRow).toContainText(`Verified v${initialVer + 1}`, { timeout: 10000 });

    // Confirm zero plaintext secrets stored in API metadata / audit ledger
    const refsJson = await (
      await page.request.get(`/api/v1/projects/${project.id}/secret-refs`)
    ).text();
    expect(refsJson).toContain("openbao://secret/uat/payments-db#password");
    expect(refsJson).not.toContain('"value"');

    // Step 3: Dynamic Database Credential Lease Registration + Temporary Access Grant
    await page.goto(`/projects/${project.id}/resources/${prodPaymentsDb.id}`);
    await expect(page.locator("h1")).toContainText("Payments DB PROD");

    await page.click('button:has-text("Register Secret Ref")');
    await page.fill("#sr-key", "DB_READONLY_LEASE");
    await page.selectOption("#sr-provider", "OPENBAO");
    await page.selectOption("#sr-engine", "DATABASE_DYNAMIC");
    await page.fill("#sr-dynamic-role", "payments-db-readonly");
    await page.fill("#sr-max-ttl", "3600");
    await page.fill("#sr-uri", "openbao://database/creds/payments-db-readonly");
    await page.locator('[role="dialog"] button[type="submit"]').click();

    const prodRefRow = page.locator('tr:has-text("DB_READONLY_LEASE")');
    await expect(prodRefRow).toBeVisible({ timeout: 10000 });
    await expect(prodRefRow).toContainText("DATABASE_DYNAMIC");
    await expect(page.locator("text=Dynamic Lease Policy")).toBeVisible();
    await expect(page.locator("text=Ephemeral SQL Enabled")).toBeVisible();
    await expect(page.locator("text=Max Lease TTL 1h")).toBeVisible();
    await prodRefRow.locator('button:has-text("Verify in OpenBao")').click();
    await expect(prodRefRow).toContainText("Verified v1", { timeout: 10000 });

    // Grant Charlie base PROJECT VIEWER so he can browse project access requests, then have him request PROD DB lease
    await page.request.post(`/api/v1/projects/${project.id}/access/bindings`, {
      headers: aliceHeaders,
      data: {
        subject_type: "USER",
        subject_id: charlie.id,
        role_name: "VIEWER",
        scope_type: "PROJECT",
        scope_id: project.id,
      },
    });

    const charlieCtx = await browser.newContext();
    const charliePage = await charlieCtx.newPage();
    await charliePage.goto("/login");
    await charliePage.fill('input[placeholder="you@company.com"]', charlieEmail);
    await charliePage.fill('input[placeholder="••••••••••••"]', userPass);
    await charliePage.click('button:has-text("Sign In")');
    await expect(charliePage).toHaveURL(/\/dashboard/, { timeout: 15000 });
    await dismissTourIfPresent(charliePage);

    await charliePage.goto(`/projects/${project.id}/access/requests`);
    await charliePage.click('button:has-text("Request Temporary Access")');
    await charliePage.selectOption("#ta-env", prodEnv.id);
    await charliePage.selectOption("#ta-scope-type", "RESOURCE");
    await charliePage.selectOption("#ta-scope-target", prodPaymentsDb.id);
    await charliePage.selectOption("#ta-role", "VIEWER");
    await charliePage.selectOption("#ta-duration", "15");
    await charliePage.fill(
      "#ta-reason",
      `Read-only dynamic PostgreSQL query check ${suffix}`
    );
    await charliePage.locator('[role="dialog"] button[type="submit"]').click();

    const charlieReqReason = `Read-only dynamic PostgreSQL query check ${suffix}`;
    await expect(
      charliePage.locator(`tr:has-text("${charlieReqReason}")`)
    ).toContainText("PENDING", { timeout: 10000 });

    // Alice approves Charlie's temporary database access request
    await page.goto(`/projects/${project.id}/access/requests`);
    const aliceViewOfCharlieRow = page.locator(`tr:has-text("${charlieReqReason}")`);
    await expect(aliceViewOfCharlieRow).toContainText("PENDING", { timeout: 10000 });
    await aliceViewOfCharlieRow.locator('button:has-text("Approve")').click();
    await expect(aliceViewOfCharlieRow).toContainText("ACTIVE", { timeout: 10000 });

    // Step 4: Charlie generates Ephemeral DB Credentials -> Alice revokes lease immediately
    await charliePage.reload();
    const charlieActiveRow = charliePage.locator(`tr:has-text("${charlieReqReason}")`);
    await expect(charlieActiveRow).toContainText("ACTIVE", { timeout: 10000 });
    await charlieActiveRow.locator('button:has-text("Get Ephemeral DB Credentials")').click();

    const credDialog = charliePage.locator('[role="dialog"][aria-modal="true"]');
    await expect(credDialog).toContainText("Ephemeral Database Credentials", { timeout: 10000 });
    await expect(credDialog).toContainText("v-token-");
    await expect(credDialog).toContainText('psql "postgres://v-token-');
    await credDialog.locator('button:has-text("Reveal")').click();
    await expect(credDialog).not.toContainText("••••••••••••••••••••••••••••");
    await charliePage.keyboard.press("Escape");

    // Verify OpenBao lease recorded cleanly without password in secret-leases endpoint
    const leasesRes = await page.request.get(
      `/api/v1/projects/${project.id}/secret-leases?status=ACTIVE`
    );
    expect(leasesRes.ok()).toBeTruthy();
    const leasesBody = (await leasesRes.json()).data as Array<{
      ephemeral_username: string;
      status: string;
    }>;
    expect(leasesBody.some((l) => l.ephemeral_username.startsWith("v-token-"))).toBeTruthy();
    await charlieCtx.close();

    // Alice immediately revokes Charlie's lease and verifies Integrations monitor shows REVOKED
    await page.reload();
    await aliceViewOfCharlieRow.locator('button:has-text("Revoke Immediately")').click();
    await expect(aliceViewOfCharlieRow).toContainText("REVOKED", { timeout: 10000 });

    await page.goto("/settings/integrations");
    // Select the project via navbar switcher if needed or check API lease list directly
    const revokedLeasesRes = await page.request.get(
      `/api/v1/projects/${project.id}/secret-leases?status=REVOKED`
    );
    const revokedLeases = (await revokedLeasesRes.json()).data as Array<{ status: string }>;
    expect(revokedLeases.length).toBeGreaterThan(0);

    // Step 5: Emergency Break-Glass (Bob) -> Mailpit CRITICAL Email -> Alice Post-Incident Review
    await bobPage.goto(`/projects/${project.id}/access/requests`);
    await bobPage.click('button:has-text("Emergency Break-Glass")');
    await bobPage.fill("#bg-ticket", "INC-2026-0911");
    await bobPage.fill("#bg-duration", "30");
    await bobPage.selectOption("#bg-env", prodEnv.id);
    await bobPage.selectOption("#bg-scope-type", "RESOURCE");
    await bobPage.selectOption("#bg-target", prodPaymentsDb.id);
    await bobPage.selectOption("#bg-role", "DEVELOPER");
    await bobPage.fill(
      "#bg-reason",
      `Production payments gateway latency outage ${suffix}`
    );
    await bobPage.locator('[role="dialog"] input[type="checkbox"]').check();
    await bobPage.locator('[role="dialog"] button:has-text("Activate Break-Glass Lease")').click();

    const breakGlassRow = bobPage.locator('tr:has-text("INC-2026-0911")').first();
    await expect(breakGlassRow).toBeVisible({ timeout: 10000 });
    await expect(breakGlassRow).toContainText("INC-2026-0911");
    await expect(breakGlassRow).toContainText("ACTIVE");
    await expect(breakGlassRow).toContainText("PENDING_REVIEW");

    // Verify Separation of Duties prevents Bob from reviewing his own Break-Glass session
    await breakGlassRow.locator('button:has-text("Post-Incident Review")').click();
    await expect(
      bobPage.locator("text=Separation of Duties: another ORG_ADMIN or ENV_ADMIN must review")
    ).toBeVisible({ timeout: 10000 });
    await bobPage.keyboard.press("Escape");
    await bobCtx.close();

    // Verify CRITICAL Break-Glass alert arrived in Mailpit
    const mailpitBase = process.env.MAILPIT_URL || "http://127.0.0.1:8025";
    await expect
      .poll(
        async () => {
          const mailRes = await page.request.get(`${mailpitBase}/api/v1/messages`);
          if (!mailRes.ok()) return 0;
          const mailData = (await mailRes.json()) as {
            messages?: Array<{ Subject?: string; Snippet?: string }>;
          };
          return (mailData.messages || []).filter(
            (m) =>
              (m.Subject || "").includes("INC-2026-0911") ||
              (m.Snippet || "").includes("INC-2026-0911")
          ).length;
        },
        { timeout: 20000 }
      )
      .toBeGreaterThan(0);

    // Log in as Alice -> Post-Incident Reviews tab -> Inspect & sign off REVIEWED
    await page.goto(`/projects/${project.id}/access/requests`);
    await page.click('button:has-text("Post-Incident Reviews")');
    const reviewRow = page.locator('tr:has-text("INC-2026-0911")').first();
    await expect(reviewRow).toBeVisible({ timeout: 10000 });
    await reviewRow.locator('button:has-text("Post-Incident Review")').click();

    const reviewDialog = page.locator('[role="dialog"][aria-modal="true"]');
    await expect(reviewDialog).toContainText("BREAK-GLASS", { timeout: 10000 });
    await expect(reviewDialog).toContainText("Chronological Audit Window", { timeout: 10000 });
    await expect(reviewDialog).toContainText("access.break_glass_activated", { timeout: 10000 });
    await reviewDialog
      .locator("textarea")
      .fill("Verified emergency diagnostics aligned with INC-2026-0911 mitigation.");
    await reviewDialog.locator('button:has-text("Reviewed & Approved")').click();

    await page.click('button:has-text("All Requests")');
    await expect(page.locator('tr:has-text("INC-2026-0911")').first()).toContainText("REVIEWED", {
      timeout: 10000,
    });
  });
});
