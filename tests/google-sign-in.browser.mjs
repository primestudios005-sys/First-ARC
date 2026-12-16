import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT_ROOT ?? ".", "package.json"))("playwright");
const site = process.env.PARTNERS_TEST_ORIGIN ?? "http://localhost:3193";
const fixture = "https://arc-fixture.test";
const email = "google-fixture@example.invalid";
const existingId = "00000000-0000-4000-8000-000000000001";
const newId = "00000000-0000-4000-8000-000000000002";
const ownGoal = "My existing goal";
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

function session(userId, provider) {
  const expires_at = Math.floor(Date.now() / 1000) + 3600;
  const access_token = [encode({ alg: "HS256" }), encode({ sub: userId, exp: expires_at }), "fixture"].join(".");
  return {
    expires_at, expires_in: 3600, access_token, refresh_token: "fixture", token_type: "bearer",
    user: { id: userId, email, aud: "authenticated", role: "authenticated", app_metadata: { provider } },
  };
}

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : undefined);
try {
  for (const width of [360, 390, 1280]) {
    for (const theme of ["light", "dark"]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme });
      let mode = "cancel";
      let userId = existingId;
      let signedInProvider = "email";
      let exchanges = 0;
      let sameOwnerReads = 0;
      let deletedUser;
      await page.route(`${fixture}/**`, async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        const path = url.pathname;
        const headers = {
          "access-control-allow-origin": "*",
          "access-control-allow-headers": "*",
          "access-control-allow-methods": "GET,POST,OPTIONS",
        };
        if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
        const json = (body, status = 200) => route.fulfill({ headers, json: body, status });
        if (path.endsWith("/authorize")) {
          assert.equal(url.searchParams.get("provider"), "google");
          assert.equal(url.searchParams.get("redirect_to"), site + "/auth/callback");
          assert.equal(url.searchParams.get("code_challenge_method"), "s256");
          assert.ok(url.searchParams.get("code_challenge"));
          const query = mode === "cancel" ? "error=access_denied&error_description=Provider+details"
            : mode === "provider-fail" ? "error=server_error" : "code=fixture-code";
          return route.fulfill({ status: 302, headers: { ...headers, location: site + "/auth/callback?" + query } });
        }
        if (path.endsWith("/token")) {
          if (url.searchParams.get("grant_type") === "password") {
            assert.equal(request.postDataJSON().email, email);
            return json(session(userId, signedInProvider));
          }
          exchanges++;
          assert.equal(url.searchParams.get("grant_type"), "pkce");
          const body = request.postDataJSON();
          assert.equal(body.auth_code, "fixture-code");
          assert.ok(body.code_verifier);
          if (mode === "exchange-fail") return json({ error_code: "bad_code_verifier", msg: "Invalid code" }, 400);
          signedInProvider = "google";
          return json(session(userId, signedInProvider));
        }
        if (path.endsWith("/otp")) return json({});
        if (path.endsWith("/verify")) {
          assert.equal(request.postDataJSON().email, email);
          signedInProvider = "email";
          return json(session(userId, signedInProvider));
        }
        if (path.endsWith("/logout")) return route.fulfill({ status: 204, headers });
        if (path.endsWith("/user")) return json(session(userId, signedInProvider).user);
        if (path.endsWith("/first_arc_onboarding_status")) {
          return json(userId === newId ? { welcome: "pending", tour: "pending", empty: true } : null);
        }
        if (path.endsWith("/goals")) {
          assert.equal(url.searchParams.get("user_id"), "eq." + userId);
          if (url.searchParams.get("select")?.includes("reason")) sameOwnerReads++;
          return json([{ id: "00000000-0000-4000-8000-000000000010", user_id: userId,
            title: ownGoal, reason: "", target_date: null, status: "active", milestones: [] }]);
        }
        if (path.endsWith("/account_settings")) {
          assert.equal(request.method(), "GET", "Sign-in must not write account settings");
          return json(userId === existingId ? { display_name: "My saved name", time_zone: "UTC" } : null);
        }
        if (path.endsWith("/email_reminder_preferences")) {
          if (request.method() === "GET") return json(null);
          const body = request.postDataJSON();
          assert.equal(body.user_id, newId);
          assert.equal(body.enabled, true);
          return json(body);
        }
        if (path.endsWith("/get_first_arc_partners")) {
          const payload = request.headers().authorization.split(".")[1];
          assert.equal(JSON.parse(Buffer.from(payload, "base64url").toString()).sub, newId);
          return json({ invite: null, partners: [], cheers: [] });
        }
        if (path.endsWith("/export_first_arc_data")) return json({ user_id: newId, goals: [], partner_connections: [] });
        if (path.endsWith("/delete_first_arc_account")) {
          const { p_expected_user, p_confirmation } = request.postDataJSON();
          assert.deepEqual([p_expected_user, p_confirmation], [newId, "DELETE"]);
          deletedUser = p_expected_user;
          return json(true);
        }
        return json([]);
      });
      await page.goto(site + "/sign-in");
      const google = page.getByRole("button", { name: "Continue with Google", exact: true });
      await google.waitFor();
      assert.ok(await google.locator("svg").count());
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.getByRole("button", { name: "Email me a code instead" }).waitFor();

      if (width === 390 && theme === "light") {
        await google.click();
        await page.getByText("Google sign-in was cancelled. Try again or use an email code.").waitFor();
        assert.equal(exchanges, 0);

        mode = "provider-fail";
        await google.click();
        await page.getByText("Could not complete Google sign-in. Try again or use an email code.").waitFor();
        assert.equal(exchanges, 0);
        mode = "exchange-fail";
        await google.click();
        await page.waitForURL("**/sign-in?google=failed");
        assert.equal(exchanges, 1);
        await page.goto(site + "/auth/callback");
        await page.waitForURL("**/sign-in?google=failed");
        assert.equal(exchanges, 1);

        await page.getByRole("button", { name: "Email me a code instead" }).click();
        await page.getByLabel("Email address").fill(email);
        await page.getByRole("button", { name: "Send code", exact: true }).click();
        await page.getByLabel("Email code").fill("123456");
        await page.getByRole("button", { name: "Verify code", exact: true }).click();
        await page.waitForURL("**/home");
        await page.goto(site + "/goals");
        await page.getByText(ownGoal, { exact: true }).waitFor();
        await page.goto(site + "/settings");
        await page.getByRole("button", { name: "Sign out", exact: true }).click();
        await page.waitForURL("**/sign-in");

        mode = "success";
        await google.click();
        await page.waitForURL("**/home");
        assert.equal(exchanges, 2, "one code exchange per callback");
        await page.goto(site + "/goals");
        await page.getByText(ownGoal, { exact: true }).waitFor();
        assert.equal(sameOwnerReads, 2);
        await page.goto(site + "/settings");
        await page.getByRole("button", { name: "Sign out", exact: true }).click();
        await page.waitForURL("**/sign-in");

        await page.getByLabel("Email address").fill(email);
        await page.getByLabel("Password", { exact: true }).fill("fixture-password");
        await page.getByRole("button", { name: "Sign in with password" }).click();
        await page.waitForURL("**/home");
        await page.goto(site + "/goals");
        await page.getByText(ownGoal, { exact: true }).waitFor();
        assert.equal(sameOwnerReads, 3, "Email code, Google, and password read the same owner’s goals");
        await page.goto(site + "/settings");
        await page.getByRole("button", { name: "Sign out", exact: true }).click();
        await page.waitForURL("**/sign-in");

        userId = newId;
        await google.click();
        await page.getByRole("heading", { name: "Welcome to First Arc" }).waitFor();
        assert.equal(exchanges, 3);

        await page.goto(site + "/partners");
        await page.getByText("No cheers yet.").waitFor();
        await page.goto(site + "/reminders");
        await page.getByLabel("Send me a daily email reminder").check();
        await page.getByRole("button", { name: "Save preferences" }).click();
        await page.getByText("Email reminders are on.", { exact: true }).waitFor();

        await page.goto(site + "/settings");
        const downloaded = page.waitForEvent("download");
        await page.getByRole("button", { name: "Download my data" }).click();
        assert.equal((await downloaded).suggestedFilename(), "first-arc-export.json");
        await page.locator("summary", { hasText: "Delete my account" }).click();
        await page.getByLabel("Type DELETE to confirm").fill("DELETE");
        await page.getByRole("button", { name: "Permanently delete account" }).click();
        await page.waitForURL("**/sign-in");
        assert.equal(deletedUser, newId);
      }
      await page.close();
      console.log(`Google and email options passed at ${width}px in ${theme} mode.`);
    }
  }
  console.log("Google callback, email fallback, same Auth user on both paths, and new user welcome and account features passed with the Supabase fixture.");
} finally {
  await browser.close();
}
