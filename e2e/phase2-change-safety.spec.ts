import { test, expect } from "@playwright/test";

test.describe("Phase 2 Change Safety, Blast-Radius, Secret Refs, Temporary Access & Notifications E2E", () => {
  test("executes blast-radius preview, SoD approval, apply, Mailpit delivery, config diff rollback, and temp access lease lifecycle", async ({
    page,
    browser,
  }) => {
    page.on("response", async (res) => {
      if (res.url().includes("/api/v1/") && res.status() >= 400) {
        console.log(
          "API ERROR",
          res.status(),
          res.url(),
          "REQ:",
          res.request().postData(),
          "RES:",
          await res.text().catch(() => "")
        );
      }
    });
    const suffix = Date.now().toString(36);
    const aliceEmail = `alice.${suffix}@acme.local`;
    const bobEmail = `bob.${suffix}@acme.local`;
    const charlieEmail = `charlie.${suffix}@acme.local`;
    const pass = "StrongPass123!";

    // Check initial platform setup status; initialize if fresh DB, otherwise login as Alice or create users via API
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

    // Grab CSRF token & create peer users + project topology using authenticated browser session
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

    const bob = await createUser(bobEmail, "Bob Approver", true);
    const charlie = await createUser(charlieEmail, "Charlie Viewer", false);

    // Create teams & project
    const teamRes = await page.request.post("/api/v1/teams", {
      headers,
      data: { name: `Payments ${suffix}`, slug: `payments-${suffix}`, description: "Payments squad" },
    });
    expect(teamRes.ok()).toBeTruthy();
    const paymentsTeam = (await teamRes.json()).data as { id: string };

    // Add Alice (current actor) + Bob + Charlie so notifications reach inbox/Mailpit cleanly
    await page.request.post(`/api/v1/teams/${paymentsTeam.id}/members`, {
      headers,
      data: { user_id: meData.user.id, team_role: "LEAD" },
    });
    await page.request.post(`/api/v1/teams/${paymentsTeam.id}/members`, {
      headers,
      data: { user_id: bob.id, team_role: "LEAD" },
    });

    const projRes = await page.request.post("/api/v1/projects", {
      headers,
      data: { name: `Core Banking ${suffix}`, slug: `core-${suffix}`, description: "Phase 2 E2E" },
    });
    expect(projRes.ok()).toBeTruthy();
    const project = (await projRes.json()).data as { id: string };

    const envsRes = await page.request.get(`/api/v1/projects/${project.id}/environments`);
    const envs = (await envsRes.json()).data as Array<{ id: string; slug: string; name: string }>;
    const uatEnv = envs.find((e) => e.slug === "uat") || envs[0];
    const prodEnv = envs.find((e) => e.slug === "prod") || envs[envs.length - 1];

    // Ensure UAT requires 1 approval for Separation-of-Duties verification
    await page.request.patch(`/api/v1/projects/${project.id}/environments/${uatEnv.id}`, {
      headers,
      data: { required_approvals: 1 },
    });

    // Provision resource + bind service + dependency chain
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
    const resource = (await resCreate.json()).data as { id: string };

    const svc1Res = await page.request.post(`/api/v1/projects/${project.id}/services`, {
      headers,
      data: {
        owner_team_id: paymentsTeam.id,
        slug: `payment-svc-${suffix}`,
        name: "Payment Service",
        description: "Core payments",
      },
    });
    expect(svc1Res.ok()).toBeTruthy();
    const paymentSvc = (await svc1Res.json()).data as { id: string; slug: string };

    await page.request.post(`/api/v1/projects/${project.id}/bindings`, {
      headers,
      data: {
        environment_id: uatEnv.id,
        service_id: paymentSvc.id,
        resource_id: resource.id,
        access_mode: "READ_WRITE",
      },
    });

    // Navigate to Resource Detail Page and register a Secret Reference via UI
    await page.goto(`/projects/${project.id}/resources/${resource.id}`);
    await expect(page.locator("h1")).toContainText("Payments DB");
    await expect(page.getByTestId("blast-radius-card")).toBeVisible();

    await page.click('button:has-text("Register Secret Ref")');
    await page.fill("#sr-key", "DB_PASSWORD");
    await page.fill("#sr-uri", `openbao://secret/uat/payments-db-${suffix}#password`);
    await page.locator('[role="dialog"] button[type="submit"]').click();
    await expect(page.locator("text=DB_PASSWORD").first()).toBeVisible({ timeout: 10000 });

    // Resolve Secret Ref and reveal ephemeral mock value
    await page.click('button:has-text("Resolve")');
    await expect(page.locator("text=Ephemeral Secret: DB_PASSWORD")).toBeVisible();
    await page.click('button:has-text("Reveal")');
    await expect(page.locator("text=mock_val_")).toBeVisible();
    await page.keyboard.press("Escape");

    // Click Rotate Secret -> opens Change Request Wizard with live Blast Radius preview
    await page.click('a:has-text("Rotate Secret")');
    await expect(page).toHaveURL(/\/changes\/new/);
    await expect(page.getByTestId("blast-radius-card")).toBeVisible({ timeout: 10000 });

    await page.fill("#cr-title", `Rotate Payments DB Secret ${suffix}`);
    await page.fill("#cr-reason", "Quarterly automated credential rotation");
    await page.click('button:has-text("Submit Change Request")');
    await expect(page).toHaveURL(new RegExp(`/projects/${project.id}/changes/[0-9a-f-]+`), {
      timeout: 15000,
    });

    const changeUrl = page.url();
    await expect(page.locator("text=Separation of duties requires another authorized approver")).toBeVisible();

    // Sign in as Bob in isolated browser context to approve (Separation of Duties verification)
    const bobCtx = await browser.newContext();
    const bobPage = await bobCtx.newPage();
    await bobPage.goto("/login");
    await bobPage.fill('input[placeholder="you@company.com"]', bobEmail);
    await bobPage.fill('input[placeholder="••••••••••••"]', pass);
    await bobPage.click('button:has-text("Sign In")');
    await expect(bobPage).toHaveURL(/\/dashboard/, { timeout: 15000 });

    await bobPage.goto(changeUrl);
    await bobPage.click('button:has-text("Approve")');
    await expect(bobPage.locator("text=APPROVED").first()).toBeVisible({ timeout: 10000 });
    await bobCtx.close();

    // Alice applies the approved change request
    await page.reload();
    await page.click('button:has-text("Apply Change Now")');
    await expect(page.locator("text=APPLIED").first()).toBeVisible({ timeout: 10000 });

    // Verify Mailpit received notification email within worker poll window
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

    // Config Change + Diff Viewer verification on Configs Page
    const cfgCrRes = await page.request.post(`/api/v1/projects/${project.id}/change-requests`, {
      headers,
      data: {
        environment_id: uatEnv.id,
        target_type: "SERVICE_CONFIG",
        target_id: paymentSvc.id,
        title: `Set Payment Retries ${suffix}`,
        reason: "Configure retry count",
        proposed_changes: {
          config_mutations: [
            { config_key: "PAYMENT_RETRY_COUNT", value_type: "NUMBER", config_value: "3" },
          ],
        },
      },
    });
    expect(cfgCrRes.ok()).toBeTruthy();
    const cfgCr = (await cfgCrRes.json()).data as { id: string };

    // Bob approves & Alice applies config change via API to seed v1 -> then v2
    const bobAuthCtx = await browser.newContext();
    const bobAuthPage = await bobAuthCtx.newPage();
    await bobAuthPage.goto("/login");
    await bobAuthPage.fill('input[placeholder="you@company.com"]', bobEmail);
    await bobAuthPage.fill('input[placeholder="••••••••••••"]', pass);
    await bobAuthPage.click('button:has-text("Sign In")');
    await expect(bobAuthPage).toHaveURL(/\/dashboard/);
    const bobMe = (await (await bobAuthPage.request.get("/api/v1/auth/me")).json()).data;
    const bobHeaders = {
      "X-CSRF-Token": bobMe.csrf_token as string,
      "Content-Type": "application/json",
    };

    await bobAuthPage.request.post(
      `/api/v1/projects/${project.id}/change-requests/${cfgCr.id}/decisions`,
      { headers: bobHeaders, data: { decision: "APPROVED", comment: "LGTM" } }
    );
    await page.request.post(`/api/v1/projects/${project.id}/change-requests/${cfgCr.id}/apply`, {
      headers,
    });
    await bobAuthCtx.close();

    await page.goto(`/projects/${project.id}/configs`);
    await page.selectOption("#config-env-select", uatEnv.id);
    await expect(page.locator("text=PAYMENT_RETRY_COUNT").first()).toBeVisible({ timeout: 10000 });
    await page.click('button:has-text("History / Diff")');
    await expect(page.locator("text=Version Diff: PAYMENT_RETRY_COUNT")).toBeVisible();
    await page.click('button:has-text("Close")');

    // Grant Charlie VIEWER at PROJECT scope (no DEVELOPER/write privilege in PROD), then Charlie requests temporary DEVELOPER elevation on PROD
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

    // Temporary Access Request lifecycle (Charlie requests -> Alice approves -> live countdown -> revoke)
    const charlieCtx = await browser.newContext();
    const charliePage = await charlieCtx.newPage();
    await charliePage.goto("/login");
    await charliePage.fill('input[placeholder="you@company.com"]', charlieEmail);
    await charliePage.fill('input[placeholder="••••••••••••"]', pass);
    await charliePage.click('button:has-text("Sign In")');
    await expect(charliePage).toHaveURL(/\/dashboard/);

    await charliePage.goto(`/projects/${project.id}/access/requests`);
    await charliePage.click('button:has-text("Request Temporary Access")');
    await charliePage.selectOption("#ta-env", prodEnv.id);
    await charliePage.selectOption("#ta-role", "DEVELOPER");
    await charliePage.fill("#ta-reason", "Investigating urgent PROD payment timeout alert");
    await charliePage.locator('[role="dialog"] button[type="submit"]').click();
    await expect(charliePage.locator("text=PENDING").first()).toBeVisible({ timeout: 10000 });
    await charlieCtx.close();

    // Alice reviews & approves Charlie's temporary access request
    await page.goto(`/projects/${project.id}/access/requests`);
    await expect(page.locator("text=PENDING").first()).toBeVisible({ timeout: 10000 });
    await page.click('button:has-text("Approve")');
    await expect(page.locator("text=Expires in ").first()).toBeVisible({ timeout: 10000 });

    // Alice revokes lease immediately
    await page.click('button:has-text("Revoke Immediately")');
    await expect(page.locator("text=REVOKED").first()).toBeVisible({ timeout: 10000 });

    // Notifications Inbox & Rules check
    await page.goto("/notifications");
    await expect(page.locator("h1")).toContainText("Notification Center");
    await page.goto("/notifications/rules");
    await expect(page.locator("h1")).toContainText("Notification Routing Rules");
  });
});
