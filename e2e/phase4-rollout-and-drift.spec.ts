import { test, expect } from "@playwright/test";

test.describe("Phase 4 Runtime Bundle, Fleet Drift & Live Rollout E2E", () => {
  test("verifies runtime bundle ETag caching, fleet table, SDK drawer, and 0/3 -> 2/3 -> 3/3 rollout convergence", async ({
    page,
    browser,
  }) => {
    const suffix = Date.now().toString(36);
    const aliceEmail = "alice@acme.local";
    const alicePass = "AdminPassword123!";
    const bobEmail = `bob.p4.${suffix}@acme.local`;
    const userPass = "StrongPass123!";

    const dismissTourIfPresent = async (targetPage: typeof page) => {
      const tour = targetPage.locator('[data-testid="first-login-tour"]');
      if (await tour.isVisible({ timeout: 1500 }).catch(() => false)) {
        await tour.locator('button:has-text("Skip tour")').click();
        await expect(tour).toBeHidden();
      }
    };

    const statusRes = await page.request.get("/api/v1/setup/status");
    expect(statusRes.ok()).toBeTruthy();
    const initialized = ((await statusRes.json()).data?.initialized ?? false) as boolean;

    if (!initialized) {
      await page.goto("/setup");
      await page.waitForLoadState("networkidle");
      await page.fill('input[placeholder="Acme Cloud Corp"]', "Acme Fintech");
      await page.fill('input[placeholder="acme-cloud"]', `acme-${suffix}`);
      await page.fill('input[placeholder="Jane Doe"]', "Alice Admin");
      await page.fill('input[placeholder="admin@example.com"]', aliceEmail);
      await page.fill('input[placeholder="••••••••••••"]', alicePass);
      await page.click('button:has-text("Initialize Organization")');
      await expect(page).toHaveURL(/\/dashboard/, { timeout: 15000 });
    } else {
      await page.goto("/login");
      await page.waitForLoadState("networkidle");
      await page.fill('input[placeholder="you@company.com"]', aliceEmail);
      await page.fill('input[placeholder="••••••••••••"]', alicePass);
      await page.click('button:has-text("Sign In")');
      await expect(page).toHaveURL(/\/dashboard/, { timeout: 15000 });
    }
    await dismissTourIfPresent(page);

    const meData = (await (await page.request.get("/api/v1/auth/me")).json()).data;
    const aliceHeaders = {
      "X-CSRF-Token": meData.csrf_token as string,
      "Content-Type": "application/json",
    };

    const bobRes = await page.request.post("/api/v1/users", {
      headers: aliceHeaders,
      data: {
        email: bobEmail,
        full_name: "Bob Phase4 Lead",
        password: userPass,
        is_super_admin: true,
      },
    });
    expect(bobRes.ok()).toBeTruthy();
    const bob = (await bobRes.json()).data as { id: string };

    const teamRes = await page.request.post("/api/v1/teams", {
      headers: aliceHeaders,
      data: {
        name: `Payments Phase4 ${suffix}`,
        slug: `payments-p4-${suffix}`,
        description: "Phase 4 telemetry E2E squad",
      },
    });
    expect(teamRes.ok()).toBeTruthy();
    const team = (await teamRes.json()).data as { id: string };

    await page.request.post(`/api/v1/teams/${team.id}/members`, {
      headers: aliceHeaders,
      data: { user_id: meData.user.id, team_role: "MEMBER" },
    });
    await page.request.post(`/api/v1/teams/${team.id}/members`, {
      headers: aliceHeaders,
      data: { user_id: bob.id, team_role: "LEAD" },
    });

    const projectSlug = `core-p4-${suffix}`;
    const projRes = await page.request.post("/api/v1/projects", {
      headers: aliceHeaders,
      data: {
        name: `Core Banking P4 ${suffix}`,
        slug: projectSlug,
        description: "Phase 4 Runtime & Rollout E2E",
      },
    });
    expect(projRes.ok()).toBeTruthy();
    const project = (await projRes.json()).data as { id: string; slug: string };

    const envs = (
      await (await page.request.get(`/api/v1/projects/${project.id}/environments`)).json()
    ).data as Array<{ id: string; slug: string; name: string }>;
    const uatEnv = envs.find((e) => e.slug === "uat") || envs[0];

    await page.request.patch(`/api/v1/projects/${project.id}/environments/${uatEnv.id}`, {
      headers: aliceHeaders,
      data: { required_approvals: 1 },
    });

    const resCreate = await page.request.post(`/api/v1/projects/${project.id}/resources`, {
      headers: aliceHeaders,
      data: {
        environment_id: uatEnv.id,
        owner_team_id: team.id,
        slug: `payments-db-${suffix}`,
        name: "Payments DB",
        resource_type: "POSTGRES",
        connection_metadata: { host: "pg-uat.internal", port: 5432, database: "payments" },
      },
    });
    expect(resCreate.ok()).toBeTruthy();
    const paymentsDb = (await resCreate.json()).data as { id: string; slug: string };

    const svcSlug = `payment-service-${suffix}`;
    const svcRes = await page.request.post(`/api/v1/projects/${project.id}/services`, {
      headers: aliceHeaders,
      data: {
        owner_team_id: team.id,
        slug: svcSlug,
        name: "payment-service",
        description: "Core payment processor",
      },
    });
    expect(svcRes.ok()).toBeTruthy();
    const paymentSvc = (await svcRes.json()).data as { id: string; slug: string };

    const bindRes = await page.request.post(`/api/v1/projects/${project.id}/bindings`, {
      headers: aliceHeaders,
      data: {
        environment_id: uatEnv.id,
        service_id: paymentSvc.id,
        resource_id: paymentsDb.id,
        access_mode: "READ_WRITE",
      },
    });
    expect(bindRes.ok()).toBeTruthy();

    const patRes = await page.request.post("/api/v1/auth/tokens", {
      headers: aliceHeaders,
      data: { name: `p4-e2e-${suffix}`, expires_in_days: 7 },
    });
    expect(patRes.ok()).toBeTruthy();
    const patData = (await patRes.json()).data as { raw_token: string };
    const patHeaders = {
      Authorization: `Bearer ${patData.raw_token}`,
      "Content-Type": "application/json",
    };
    const sdkCtx = await browser.newContext();
    const sdkRequest = sdkCtx.request;

    const bobCtx = await browser.newContext();
    const bobPage = await bobCtx.newPage();
    await bobPage.goto("/login");
    await bobPage.fill('input[placeholder="you@company.com"]', bobEmail);
    await bobPage.fill('input[placeholder="••••••••••••"]', userPass);
    await bobPage.click('button:has-text("Sign In")');
    await expect(bobPage).toHaveURL(/\/dashboard/, { timeout: 15000 });
    await dismissTourIfPresent(bobPage);
    const bobMe = (await (await bobPage.request.get("/api/v1/auth/me")).json()).data;
    const bobHeaders = {
      "X-CSRF-Token": bobMe.csrf_token as string,
      "Content-Type": "application/json",
    };

    const submitAndApproveConfig = async (
      title: string,
      mutations: Array<{ config_key: string; value_type: string; config_value: string }>
    ) => {
      const crRes = await page.request.post(`/api/v1/projects/${project.id}/change-requests`, {
        headers: aliceHeaders,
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

      const approveRes = await bobPage.request.post(
        `/api/v1/projects/${project.id}/change-requests/${cr.id}/decisions`,
        { headers: bobHeaders, data: { decision: "APPROVED", comment: "Approved" } }
      );
      expect(approveRes.ok()).toBeTruthy();
      return cr.id;
    };

    const cr1Id = await submitAndApproveConfig(`Init Config v1 ${suffix}`, [
      { config_key: "PAYMENT_RETRY_COUNT", value_type: "NUMBER", config_value: "2" },
    ]);
    const apply1Res = await page.request.post(
      `/api/v1/projects/${project.id}/change-requests/${cr1Id}/apply`,
      { headers: aliceHeaders }
    );
    expect(apply1Res.ok()).toBeTruthy();

    const bundleRes1 = await sdkRequest.get(
      `/api/v1/runtime/bundle?project=${projectSlug}&service=${svcSlug}&env=${uatEnv.slug}&resolve_secrets=false`,
      { headers: { Authorization: `Bearer ${patData.raw_token}` } }
    );
    expect(bundleRes1.status()).toBe(200);
    const bundle1 = (await bundleRes1.json()).data as {
      etag: string;
      version_vector: {
        config_version: number;
        resource_versions: Record<string, number>;
        secret_versions: Record<string, number>;
      };
      flat_env: Record<string, string>;
    };
    expect(bundle1.version_vector.config_version).toBe(1);
    expect(bundle1.flat_env.PAYMENT_RETRY_COUNT).toBe("2");

    const bundleRes304 = await sdkRequest.get(
      `/api/v1/runtime/bundle?project=${projectSlug}&service=${svcSlug}&env=${uatEnv.slug}&resolve_secrets=false`,
      {
        headers: {
          Authorization: `Bearer ${patData.raw_token}`,
          "If-None-Match": `"${bundle1.etag}"`,
        },
      }
    );
    expect(bundleRes304.status()).toBe(304);

    const instances = [
      { id: `pod-pay-js-${suffix}`, host: "ip-10-0-1-11", clientType: "SDK_JS" },
      { id: `pod-pay-go-${suffix}`, host: "ip-10-0-1-12", clientType: "SDK_GO" },
      { id: `pod-pay-ja-${suffix}`, host: "ip-10-0-1-13", clientType: "SDK_JAVA" },
    ];

    const sendHeartbeat = async (
      inst: { id: string; host: string; clientType: string },
      bundle: typeof bundle1
    ) => {
      const hbRes = await sdkRequest.post("/api/v1/telemetry/heartbeat", {
        headers: patHeaders,
        data: {
          project: projectSlug,
          service: svcSlug,
          environment: uatEnv.slug,
          instance_id: inst.id,
          hostname: inst.host,
          client_type: inst.clientType,
          client_version: "1.0.0",
          deployment_version: "2.8.4",
          active_config_version: bundle.version_vector.config_version,
          active_resource_versions: bundle.version_vector.resource_versions,
          active_secret_versions: bundle.version_vector.secret_versions,
          bundle_checksum: bundle.etag,
        },
      });
      expect(hbRes.status()).toBe(200);
      return (await hbRes.json()).data as { drift_status: string; reload_required: boolean };
    };

    for (const inst of instances) {
      const hb = await sendHeartbeat(inst, bundle1);
      expect(hb.drift_status).toBe("IN_SYNC");
    }

    await page.goto(`/projects/${project.id}/services/${svcSlug}`);
    await page.locator('button:has-text("User Acceptance Testing")').first().click();
    await page.locator('button:has-text("Fleet & Drift (3)")').click();
    for (const inst of instances) {
      await expect(page.locator(`text=${inst.id}`)).toBeVisible({ timeout: 10000 });
    }
    await expect(page.locator("text=3 IN_SYNC").first()).toBeVisible();

    await page.locator('button:has-text("Connect CLI / SDK")').first().click();
    const drawer = page.locator('[aria-label="Connect CLI or SDK"]');
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText(`--project ${projectSlug}`);
    await drawer.locator('button:has-text("Node.js / TS")').click();
    await expect(drawer).toContainText("@iconfigly/sdk");
    await drawer.locator('button:has-text("Go")').click();
    await expect(drawer).toContainText("iconfigly-sdk-go");
    await drawer.locator('button:has-text("Java / Spring Boot")').click();
    await expect(drawer).toContainText("iconfigly-spring-boot-starter");
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();

    const cr2Id = await submitAndApproveConfig(`Bump Retry v2 ${suffix}`, [
      { config_key: "PAYMENT_RETRY_COUNT", value_type: "NUMBER", config_value: "5" },
    ]);

    await page.goto(`/projects/${project.id}/changes/${cr2Id}`);
    await page.click('button:has-text("Apply Change Now")');
    await expect(page.locator("text=APPLIED").first()).toBeVisible({ timeout: 10000 });

    await expect(page.locator("text=0 / 3 instances updated (0%)")).toBeVisible({
      timeout: 10000,
    });
    await expect(page.locator("text=3 DRIFTED").first()).toBeVisible();

    const bundleRes2 = await sdkRequest.get(
      `/api/v1/runtime/bundle?project=${projectSlug}&service=${svcSlug}&env=${uatEnv.slug}&resolve_secrets=false`,
      { headers: { Authorization: `Bearer ${patData.raw_token}` } }
    );
    expect(bundleRes2.status()).toBe(200);
    const bundle2 = (await bundleRes2.json()).data as typeof bundle1;
    expect(bundle2.version_vector.config_version).toBe(2);

    await sendHeartbeat(instances[0], bundle2);
    await sendHeartbeat(instances[1], bundle2);

    await expect(page.locator("text=2 / 3 instances updated (67%)")).toBeVisible({
      timeout: 12000,
    });
    await expect(page.locator("text=1 DRIFTED").first()).toBeVisible();
    await page.locator('button:has-text("Inspect 1 drifted instance")').click();
    await expect(page.locator(`text=${instances[2].id}`).first()).toBeVisible();
    await expect(page.locator("text=config_version 1 != expected 2").first()).toBeVisible();

    await sendHeartbeat(instances[2], bundle2);

    await expect(page.locator("text=3 / 3 instances updated (100%)")).toBeVisible({
      timeout: 12000,
    });
    await expect(page.locator("text=COMPLETED").first()).toBeVisible();

    await page.goto("/dashboard");
    await expect(page.locator("text=Fleet & Drift Status")).toBeVisible({ timeout: 10000 });

    for (const inst of instances) {
      const dereqRes = await sdkRequest.post("/api/v1/telemetry/deregister", {
        headers: patHeaders,
        data: {
          project: projectSlug,
          service: svcSlug,
          environment: uatEnv.slug,
          instance_id: inst.id,
        },
      });
      expect(dereqRes.status()).toBe(204);
    }

    await sdkCtx.close();
    await bobCtx.close();
  });
});
