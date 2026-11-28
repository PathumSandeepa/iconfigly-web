import { test, expect } from "@playwright/test";

test.describe("Phase 2 Change Safety, Blast-Radius, Secret Refs, Temporary Access & Notifications E2E", () => {
  test("executes complete Section 15.3 centerpiece scenario end-to-end", async ({
    page,
    browser,
  }) => {
    page.on("response", async (res) => {
      if (res.url().includes("/api/v1/") && res.status() >= 400 && !res.url().includes("/decisions") && !res.url().includes("/preview-impact")) {
        console.log("API RESPONSE", res.status(), res.url(), await res.text().catch(() => ""));
      }
    });

    const suffix = Date.now().toString(36);
    const aliceEmail = `alice.${suffix}@acme.local`;
    const bobEmail = `bob.${suffix}@acme.local`;
    const charlieEmail = `charlie.${suffix}@acme.local`;
    const pass = "StrongPass123!";

    // Step 1: Verify platform & authenticate as Alice
    const statusRes = await page.request.get("/api/v1/setup/status");
    const statusJson = await statusRes.json();
    const initialized = statusJson.data?.initialized ?? false;

    if (!initialized) {
      await page.goto("/setup");
      await page.waitForLoadState("networkidle");
      await page.fill('input[placeholder="Acme Cloud Corp"]', "Acme Fintech");
      await page.fill('input[placeholder="acme-cloud"]', `acme-${suffix}`);
      await page.fill('input[placeholder="Jane Doe"]', "Alice Admin");
      await page.fill('input[placeholder="admin@example.com"]', aliceEmail);
      await page.fill('input[placeholder="••••••••••••"]', pass);
      await page.click('button:has-text("Initialize Organization")');
      await expect(page).toHaveURL(/\/dashboard/, { timeout: 15000 });
    } else {
      await page.goto("/login");
      await page.waitForLoadState("networkidle");
      await page.fill('input[placeholder="you@company.com"]', "alice@acme.local");
      await page.fill('input[placeholder="••••••••••••"]', "AdminPassword123!");
      await page.click('button:has-text("Sign In")');
      await expect(page).toHaveURL(/\/dashboard/, { timeout: 15000 });
    }

    const healthRes = await page.request.get("/api/health");
    expect(healthRes.ok()).toBeTruthy();
    const healthJson = (await healthRes.json()) as { status?: string; version?: string };
    expect(healthJson.status).toBe("ok");
    expect(healthJson.version).toBeTruthy();
    expect(healthJson.version).not.toBe("0.1.0");
    await expect(page.locator("aside")).toContainText(`iconfigly v${healthJson.version}`);
    await expect(page.locator("aside")).toContainText("online");

    const iconRes = await page.request.get("/icon.svg?v=2");
    expect(iconRes.ok()).toBeTruthy();
    expect(await iconRes.text()).toContain("#5b1ee6");

    const tour = page.locator('[data-testid="first-login-tour"]');
    await expect(tour).toBeVisible({ timeout: 5000 });
    await expect(tour).toContainText("Project Switcher");
    await tour.locator('button:has-text("Next")').click();
    await expect(tour).toContainText("Control Plane Navigation");
    await tour.locator('button:has-text("Skip tour")').click();
    await expect(tour).toBeHidden();

    await page.locator('[data-tour="tour-help"]').click();
    await expect(tour).toBeVisible();
    await tour.locator('button:has-text("Skip tour")').click();
    await expect(tour).toBeHidden();

    await page.locator("aside nav a", { hasText: "Teams" }).first().hover();
    await expect(page.locator('[role="tooltip"]').first()).toContainText("Organize engineering teams");

    const meRes = await page.request.get("/api/v1/auth/me");
    const meData = (await meRes.json()).data;
    const csrf = meData.csrf_token as string;
    const headers = { "X-CSRF-Token": csrf, "Content-Type": "application/json" };

    const createUser = async (email: string, fullName: string, isSuperAdmin: boolean) => {
      const r = await page.request.post("/api/v1/users", {
        headers,
        data: { email, full_name: fullName, password: pass, is_super_admin: isSuperAdmin },
      });
      expect(r.ok()).toBeTruthy();
      return (await r.json()).data as { id: string; email: string };
    };

    const bob = await createUser(bobEmail, "Bob Payments Lead", true);
    const charlie = await createUser(charlieEmail, "Charlie Developer", false);

    // Step 2: Multi-Service Shared Resource Topology (3 Teams, 4 Services, 3 Direct Bindings, 1 Transitive Caller)
    const createTeam = async (name: string, slug: string) => {
      const r = await page.request.post("/api/v1/teams", {
        headers,
        data: { name, slug, description: `${name} squad` },
      });
      expect(r.ok()).toBeTruthy();
      return (await r.json()).data as { id: string };
    };

    const paymentsTeam = await createTeam(`Payments Team ${suffix}`, `payments-${suffix}`);
    const financeTeam = await createTeam(`Finance Team ${suffix}`, `finance-${suffix}`);
    const storefrontTeam = await createTeam(`Storefront Team ${suffix}`, `storefront-${suffix}`);

    for (const tid of [paymentsTeam.id, financeTeam.id, storefrontTeam.id]) {
      await page.request.post(`/api/v1/teams/${tid}/members`, {
        headers,
        data: { user_id: meData.user.id, team_role: "MEMBER" },
      });
    }
    await page.request.post(`/api/v1/teams/${paymentsTeam.id}/members`, {
      headers,
      data: { user_id: bob.id, team_role: "LEAD" },
    });

    const projRes = await page.request.post("/api/v1/projects", {
      headers,
      data: { name: `Core Banking ${suffix}`, slug: `core-${suffix}`, description: "Section 15.3 E2E" },
    });
    expect(projRes.ok()).toBeTruthy();
    const project = (await projRes.json()).data as { id: string };

    const envsRes = await page.request.get(`/api/v1/projects/${project.id}/environments`);
    const envs = (await envsRes.json()).data as Array<{ id: string; slug: string; name: string }>;
    const uatEnv = envs.find((e) => e.slug === "uat") || envs[0];
    const prodEnv = envs.find((e) => e.slug === "prod") || envs[envs.length - 1];

    // Enforce 1 approval in UAT so Separation of Duties applies cleanly
    await page.request.patch(`/api/v1/projects/${project.id}/environments/${uatEnv.id}`, {
      headers,
      data: { required_approvals: 1 },
    });

    const resCreate = await page.request.post(`/api/v1/projects/${project.id}/resources`, {
      headers,
      data: {
        environment_id: uatEnv.id,
        owner_team_id: paymentsTeam.id,
        slug: `payments-db-${suffix}`,
        name: "Payments DB",
        resource_type: "POSTGRES",
        connection_metadata: { host: "pg-uat.internal", port: 5432 },
      },
    });
    expect(resCreate.ok()).toBeTruthy();
    const paymentsDb = (await resCreate.json()).data as { id: string };

    const createSvc = async (teamId: string, slug: string, name: string) => {
      const r = await page.request.post(`/api/v1/projects/${project.id}/services`, {
        headers,
        data: { owner_team_id: teamId, slug, name, description: name },
      });
      expect(r.ok()).toBeTruthy();
      return (await r.json()).data as { id: string; slug: string };
    };

    const paymentSvc = await createSvc(paymentsTeam.id, `payment-service-${suffix}`, "payment-service");
    const refundSvc = await createSvc(paymentsTeam.id, `refund-service-${suffix}`, "refund-service");
    const invoiceSvc = await createSvc(financeTeam.id, `invoice-service-${suffix}`, "invoice-service");
    const checkoutSvc = await createSvc(storefrontTeam.id, `checkout-service-${suffix}`, "checkout-service");

    for (const svc of [paymentSvc, refundSvc, invoiceSvc]) {
      const bRes = await page.request.post(`/api/v1/projects/${project.id}/bindings`, {
        headers,
        data: {
          environment_id: uatEnv.id,
          service_id: svc.id,
          resource_id: paymentsDb.id,
          access_mode: "READ_WRITE",
        },
      });
      expect(bRes.ok()).toBeTruthy();
    }

    const depRes = await page.request.post(`/api/v1/projects/${project.id}/dependencies`, {
      headers,
      data: {
        environment_id: uatEnv.id,
        caller_service_id: checkoutSvc.id,
        callee_service_id: paymentSvc.id,
        protocol: "HTTP",
      },
    });
    expect(depRes.ok()).toBeTruthy();

    // Step 3 & Step 4: Register Secret Ref on payments-db -> Preview Blast Radius in Change Wizard
    await page.goto(`/projects/${project.id}/resources/${paymentsDb.id}`);
    await expect(page.locator("h1")).toContainText("Payments DB");
    await expect(page.getByTestId("blast-radius-card")).toBeVisible();

    await page.click('button:has-text("Register Secret Ref")');
    await page.fill("#sr-key", "DB_PASSWORD");
    await page.fill("#sr-uri", `openbao://secret/uat/payments-db-${suffix}#password`);
    await page.locator('[role="dialog"] button[type="submit"]').click();
    await expect(page.locator("text=DB_PASSWORD").first()).toBeVisible({ timeout: 10000 });

    await page.click('button:has-text("Resolve")');
    await expect(page.locator("text=Ephemeral Secret: DB_PASSWORD")).toBeVisible();
    await page.click('button:has-text("Reveal")');
    await expect(page.locator("text=mock_val_")).toBeVisible();
    await page.keyboard.press("Escape");

    // Step 4 assertion: 3 direct, 1 transitive, 3 affected teams, HIGH RISK (score 50)
    await page.click('a:has-text("Rotate Secret")');
    await expect(page).toHaveURL(/\/changes\/new/);
    const impactCard = page.getByTestId("blast-radius-card");
    await expect(impactCard).toBeVisible({ timeout: 10000 });
    await expect(impactCard).toContainText("Directly Affected (3)");
    await expect(impactCard).toContainText("Transitive Callers (1)");
    await expect(impactCard).toContainText("Affected Engineering Teams (3)");
    await expect(impactCard).toContainText("HIGH RISK (65)");

    await page.fill("#cr-title", `Rotate Payments DB Secret ${suffix}`);
    await page.fill("#cr-reason", "Quarterly automated credential rotation");
    await page.click('button:has-text("Submit Change Request")');
    await expect(page).toHaveURL(new RegExp(`/projects/${project.id}/changes/[0-9a-f-]+`), {
      timeout: 15000,
    });

    const rotateChangeUrl = page.url();
    const rotateChangeId = rotateChangeUrl.split("/").pop()!;

    // Step 5: Verify Separation of Duties blocks Alice self-approval (UI banner + 403 API check)
    await expect(
      page.locator("text=Separation of duties requires another authorized approver")
    ).toBeVisible();
    const selfApproveRes = await page.request.post(
      `/api/v1/projects/${project.id}/change-requests/${rotateChangeId}/decisions`,
      { headers, data: { decision: "APPROVED", comment: "Self approve attempt" } }
    );
    expect(selfApproveRes.status()).toBe(403);

    // Log in as Bob to approve CR #1
    const bobCtx = await browser.newContext();
    const bobPage = await bobCtx.newPage();
    await bobPage.goto("/login");
    await bobPage.fill('input[placeholder="you@company.com"]', bobEmail);
    await bobPage.fill('input[placeholder="••••••••••••"]', pass);
    await bobPage.click('button:has-text("Sign In")');
    await expect(bobPage).toHaveURL(/\/dashboard/, { timeout: 15000 });

    const bobMe = (await (await bobPage.request.get("/api/v1/auth/me")).json()).data;
    const bobHeaders = {
      "X-CSRF-Token": bobMe.csrf_token as string,
      "Content-Type": "application/json",
    };

    await bobPage.goto(rotateChangeUrl);
    await bobPage.click('button:has-text("Approve")');
    await expect(bobPage.locator(':text-is("APPROVED")').first()).toBeVisible({ timeout: 10000 });

    // Step 6: Alice applies CR #1 -> Secret version increments v1 -> v2, In-App Inbox & Mailpit receive notifications
    await page.reload();
    await page.click('button:has-text("Apply Change Now")');
    await expect(page.locator("text=APPLIED").first()).toBeVisible({ timeout: 10000 });

    await page.goto(`/projects/${project.id}/resources/${paymentsDb.id}`);
    await expect(page.locator("table").locator("text=v2").first()).toBeVisible({ timeout: 10000 });

    const mailpitBase = process.env.MAILPIT_URL || "http://127.0.0.1:8025";
    await expect
      .poll(
        async () => {
          const mailRes = await page.request.get(`${mailpitBase}/api/v1/messages`);
          if (!mailRes.ok()) return 0;
          const mailData = (await mailRes.json()) as {
            messages?: Array<{ Subject?: string }>;
          };
          return (mailData.messages || []).filter((m) =>
            (m.Subject || "").includes(`Rotate Payments DB Secret ${suffix}`)
          ).length;
        },
        { timeout: 15000 }
      )
      .toBeGreaterThan(0);

    await page.goto("/notifications");
    await expect(page.locator("h1")).toContainText("Notification Center");
    await expect(page.locator(`text=Rotate Payments DB Secret ${suffix}`).first()).toBeVisible({
      timeout: 10000,
    });

    // Step 7: Versioned Configs v1 (3) -> v2 (10) -> History / Diff Viewer -> 1-Click Rollback -> v3 (3)
    const submitApproveAndApplyConfigCR = async (
      title: string,
      mutations: Array<{ config_key: string; value_type: string; config_value: string }>
    ) => {
      const crRes = await page.request.post(`/api/v1/projects/${project.id}/change-requests`, {
        headers,
        data: {
          environment_id: uatEnv.id,
          target_type: "SERVICE_CONFIG",
          target_id: paymentSvc.id,
          title,
          reason: title,
          proposed_changes: { config_mutations: mutations },
        },
      });
      expect(crRes.ok()).toBeTruthy();
      const cr = (await crRes.json()).data as { id: string };
      const decRes = await bobPage.request.post(
        `/api/v1/projects/${project.id}/change-requests/${cr.id}/decisions`,
        { headers: bobHeaders, data: { decision: "APPROVED", comment: "Approved" } }
      );
      expect(decRes.ok()).toBeTruthy();
      const appRes = await page.request.post(
        `/api/v1/projects/${project.id}/change-requests/${cr.id}/apply`,
        { headers }
      );
      expect(appRes.ok()).toBeTruthy();
    };

    await submitApproveAndApplyConfigCR(`Init Configs ${suffix}`, [
      { config_key: "LOG_LEVEL", value_type: "STRING", config_value: "info" },
      { config_key: "PAYMENT_RETRY_COUNT", value_type: "NUMBER", config_value: "3" },
    ]);
    await submitApproveAndApplyConfigCR(`Bump Retry Count ${suffix}`, [
      { config_key: "PAYMENT_RETRY_COUNT", value_type: "NUMBER", config_value: "10" },
    ]);

    // Enriched Service Context check (active_config_version == 2 in UAT)
    await page.goto(`/projects/${project.id}/services/${paymentSvc.slug}`);
    await page.locator('button:has-text("User Acceptance Testing")').first().click();
    await expect(page.locator("text=Config v2").first()).toBeVisible({ timeout: 10000 });

    // Config Diff & 1-Click Rollback via UI
    await page.goto(`/projects/${project.id}/configs`);
    await page.selectOption("#config-service-select", paymentSvc.id);
    await page.selectOption("#config-env-select", uatEnv.id);
    await expect(page.locator("text=PAYMENT_RETRY_COUNT").first()).toBeVisible({ timeout: 10000 });
    await page
      .locator('tr:has-text("PAYMENT_RETRY_COUNT") button:has-text("History / Diff")')
      .click();
    await expect(page.locator("text=Version Diff: PAYMENT_RETRY_COUNT")).toBeVisible();
    await page.click('button:has-text("Rollback to v1")');

    await expect(page).toHaveURL(new RegExp(`/projects/${project.id}/changes/[0-9a-f-]+`), {
      timeout: 10000,
    });
    const rollbackUrl = page.url();
    await bobPage.goto(rollbackUrl);
    await bobPage.click('button:has-text("Approve")');
    await expect(bobPage.locator(':text-is("APPROVED")').first()).toBeVisible({ timeout: 10000 });
    await bobCtx.close();

    await page.reload();
    await page.click('button:has-text("Apply Change Now")');
    await expect(page.locator("text=APPLIED").first()).toBeVisible({ timeout: 10000 });

    await page.goto(`/projects/${project.id}/configs`);
    await page.selectOption("#config-service-select", paymentSvc.id);
    await page.selectOption("#config-env-select", uatEnv.id);
    const retryRow = page.locator('tr:has-text("PAYMENT_RETRY_COUNT")');
    await expect(retryRow).toContainText("v3");
    await expect(retryRow).toContainText("3");

    // Step 8: Time-Boxed Temporary Access Lease (403 -> Request 15m -> Approve -> 200 & Countdown -> Revoke -> 403 + Audit)
    await page.request.post(`/api/v1/projects/${project.id}/access/bindings`, {
      headers,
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
    await charliePage.fill('input[placeholder="••••••••••••"]', pass);
    await charliePage.click('button:has-text("Sign In")');
    await expect(charliePage).toHaveURL(/\/dashboard/);

    const charlieMe = (await (await charliePage.request.get("/api/v1/auth/me")).json()).data;
    const charlieHeaders = {
      "X-CSRF-Token": charlieMe.csrf_token as string,
      "Content-Type": "application/json",
    };

    // Before elevation: Charlie cannot submit/preview a config change in PROD (403)
    const preElevateRes = await charliePage.request.post(
      `/api/v1/projects/${project.id}/change-requests/preview-impact`,
      {
        headers: charlieHeaders,
        data: {
          environment_id: prodEnv.id,
          target_type: "SERVICE_CONFIG",
          target_id: paymentSvc.id,
          proposed_changes: {
            config_mutations: [
              { config_key: "LOG_LEVEL", value_type: "STRING", config_value: "debug" },
            ],
          },
        },
      }
    );
    expect(preElevateRes.status()).toBe(403);

    await charliePage.goto(`/projects/${project.id}/access/requests`);
    await charliePage.click('button:has-text("Request Temporary Access")');
    await charliePage.selectOption("#ta-env", prodEnv.id);
    await charliePage.selectOption("#ta-role", "DEVELOPER");
    await charliePage.selectOption("#ta-duration", "15");
    await charliePage.fill("#ta-reason", "Emergency PROD troubleshooting for incident INC-901");
    await charliePage.locator('[role="dialog"] button[type="submit"]').click();
    await expect(charliePage.locator("text=PENDING").first()).toBeVisible({ timeout: 10000 });

    // Alice approves Charlie's temporary access lease -> live countdown appears -> PROD access succeeds
    await page.goto(`/projects/${project.id}/access/requests`);
    await expect(page.locator("text=PENDING").first()).toBeVisible({ timeout: 10000 });
    await page.click('button:has-text("Approve")');
    await expect(page.locator("text=Expires in ").first()).toBeVisible({ timeout: 10000 });

    const duringElevateRes = await charliePage.request.post(
      `/api/v1/projects/${project.id}/change-requests/preview-impact`,
      {
        headers: charlieHeaders,
        data: {
          environment_id: prodEnv.id,
          target_type: "SERVICE_CONFIG",
          target_id: paymentSvc.id,
          proposed_changes: {
            config_mutations: [
              { config_key: "LOG_LEVEL", value_type: "STRING", config_value: "debug" },
            ],
          },
        },
      }
    );
    expect(duringElevateRes.status()).toBe(200);

    // Alice immediately revokes the lease -> PROD privilege restored to 403 & audited
    await page.click('button:has-text("Revoke Immediately")');
    await expect(page.locator("text=REVOKED").first()).toBeVisible({ timeout: 10000 });

    const afterRevokeRes = await charliePage.request.post(
      `/api/v1/projects/${project.id}/change-requests/preview-impact`,
      {
        headers: charlieHeaders,
        data: {
          environment_id: prodEnv.id,
          target_type: "SERVICE_CONFIG",
          target_id: paymentSvc.id,
          proposed_changes: {
            config_mutations: [
              { config_key: "LOG_LEVEL", value_type: "STRING", config_value: "debug" },
            ],
          },
        },
      }
    );
    expect(afterRevokeRes.status()).toBe(403);
    await charlieCtx.close();

    // Verify audit ledger recorded revocation & remains cryptographically intact
    await page.goto("/audit");
    await expect(page.locator("text=access.revoked").first()).toBeVisible({ timeout: 10000 });
    await page.click('button:has-text("Verify Hash Chain Integrity")');
    await expect(page.locator("text=Cryptographic Hash Chain Validated").first()).toBeVisible({
      timeout: 15000,
    });
  });
});
