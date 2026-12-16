import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT_ROOT ?? ".", "package.json"))("playwright");
const site = process.env.PARTNERS_TEST_ORIGIN ?? "http://localhost:3193";
const id = "df000000-0000-4000-8000-000000000001";
const email = "password-fixture@example.invalid";
const user = { id, email, aud: "authenticated", role: "authenticated", identities: [{ provider: "google" }] };
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

function session() {
  const expires_at = Math.floor(Date.now() / 1000) + 3600;
  const access_token = [encode({ alg: "HS256" }), encode({ sub: id, exp: expires_at }), "fixture"].join(".");
  return { user, expires_at, expires_in: 3600, access_token, refresh_token: "fixture", token_type: "bearer" };
}

async function checkPasswordRules(page, field, submit) {
  const input = page.getByLabel(field, { exact: true });
  const button = page.getByRole("button", { name: submit, exact: true });
  for (const [value, missing] of [
    ["Aa1!", "At least 8 characters"], ["AAAAAAA1!", "A lowercase letter"],
    ["aaaaaaa1!", "An uppercase letter"], ["Aaaaaaaa!", "A number"], ["Aaaaaaaa1", "A symbol"],
  ]) {
    await input.fill(value);
    await page.getByRole("list", { name: "Password rules" }).getByRole("listitem").filter({ hasText: "Not met:" }).filter({ hasText: missing }).waitFor({ state: "attached" });
    assert.equal(await button.isEnabled(), false);
  }
  await input.fill("NewPass1!");
  assert.equal(await button.isEnabled(), true);
}

async function enterRecovery(page, code) {
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("8-digit reset code").fill(code);
  await page.getByLabel("New password", { exact: true }).fill("NewPass1!");
  await page.getByRole("button", { name: "Save password" }).click();
}

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : undefined);
try {
  for (const width of [360, 390, 1280]) {
    for (const theme of ["light", "dark"]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme });
      const page = await context.newPage();
      const events = [];
      let hasPassword = false;
      const acceptedCodes = new Set();
      async function mockAuth(route) {
        const req = route.request();
        const url = new URL(req.url());
        const path = url.pathname.split("/").at(-1);
        const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*",
          "access-control-allow-methods": "GET,POST,PUT,OPTIONS" };
        if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
        const json = (body, status = 200) => route.fulfill({ headers, json: body, status });
        if (["signup", "resend", "recover", "verify", "token", "logout", "delete_first_arc_account"].includes(path)
          || path === "user" && req.method() === "PUT") {
          events.push({ path, query: url.searchParams, body: req.postDataJSON() });
        }
        if (path === "signup" || path === "resend") return json(user);
        if (path === "recover") return req.postDataJSON().email === email ? json({}) : json({ message: "Absent" }, 400);
        if (path === "verify") {
          const { type, token, email: address } = req.postDataJSON();
          if (type === "recovery") {
            assert.equal(address, email);
            if (token === "00000000" || acceptedCodes.has(token)) return json({ error_code: "otp_expired", msg: "Expired" }, 403);
            acceptedCodes.add(token);
          }
          return json(session());
        }
        if (path === "token") {
          const body = req.postDataJSON();
          if (body.password === "wrong-password") return json({ error_code: "invalid_credentials", msg: "Invalid login" }, 400);
          return json(session());
        }
        if (path === "user" && req.method() === "PUT") {
          if (req.postDataJSON().email === "occupied@example.invalid") return json({ error_code: "email_exists", msg: "Already registered" }, 422);
          if (req.postDataJSON().password) hasPassword = true;
          return json(user);
        }
        if (path === "user") return json(user);
        if (path === "logout") return route.fulfill({ status: 204, headers });
        if (path === "first_arc_has_password") return json(hasPassword);
        if (path === "delete_first_arc_account") return json(true);
        return json(path === "account_settings" || path === "first_arc_onboarding_status" ? null : []);
      }
      await context.route("https://arc-fixture.test/**", mockAuth);
      const goto = async (path) => {
        await page.goto(site + path);
        assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      };
      await goto("/sign-in");
      await page.getByRole("button", { name: "Sign in with password" }).waitFor();
      await page.getByRole("button", { name: "Continue with Google" }).waitFor();
      await page.getByRole("button", { name: "Email me a code instead" }).waitFor();
      await page.getByRole("button", { name: "Show password" }).click();
      assert.equal(await page.getByLabel("Password", { exact: true }).getAttribute("type"), "text");
      await goto("/forgot-password");
      await page.getByRole("button", { name: "Send reset code" }).waitFor();
      await goto("/reset-password");
      await page.getByLabel("New password", { exact: true }).waitFor();

      if (width === 390 && theme === "light") {
        await page.clock.install();
        await goto("/sign-in");
        await page.getByRole("button", { name: "Create an account" }).click();
        await page.getByLabel("Email address").fill(email);
        await checkPasswordRules(page, "Password", "Create account");
        await page.getByLabel("Password", { exact: true }).fill("Fixture1!");
        await page.getByRole("button", { name: "Create account", exact: true }).click();
        await page.getByRole("heading", { name: "Check your email" }).waitFor();
        assert.ok(events.find((event) => event.path === "signup").query.get("redirect_to").startsWith(site + "/auth/email"));
        assert.equal(await page.getByRole("button", { name: "Resend available shortly" }).isEnabled(), false);
        assert.ok(!events.some((event) => event.path === "resend"));
        await page.clock.fastForward(60_001);
        await page.getByRole("button", { name: "Resend confirmation email" }).click();
        await page.getByText(/check your email for a new link/).waitFor();
        assert.equal(events.filter((event) => event.path === "resend").length, 1);
        assert.equal(await page.getByRole("button", { name: "Resend available shortly" }).isEnabled(), false);
        await goto("/auth/email#token_hash=fixture&type=signup");
        await page.getByRole("button", { name: "Confirm email" }).click();
        await page.getByRole("link", { name: "Continue to First Arc" }).click();
        await page.waitForURL("**/home");
        await goto("/settings");
        await page.getByRole("link", { name: "Set a password" }).waitFor();
        await page.getByRole("button", { name: "Sign out", exact: true }).click();
        await page.waitForURL("**/sign-in");

        await page.getByLabel("Email address").fill(email);
        await page.getByLabel("Password", { exact: true }).fill("wrong-password");
        await page.getByRole("button", { name: "Sign in with password" }).click();
        await page.getByRole("alert").filter({ hasText: "That email and password didn’t work." }).waitFor();

        for (const address of [email, "absent@example.invalid"]) {
          await goto("/forgot-password");
          await page.getByLabel("Email address").fill(address);
          await page.getByRole("button", { name: "Send reset code" }).click();
          await page.getByText("If that address has a First Arc account, we’ll send an 8-digit code to set a password.", { exact: true }).waitFor();
        }
        assert.ok(events.filter((event) => event.path === "recover").every((event) =>
          event.query.get("redirect_to").startsWith(site + "/reset-password")));
        await goto("/forgot-password");
        await page.getByLabel("Email address").fill(email);
        await page.getByRole("button", { name: "Send reset code" }).click();
        await page.getByRole("status").waitFor();
        await goto("/reset-password");
        await enterRecovery(page, "00000000");
        await page.getByRole("alert").filter({ hasText: /has expired/ }).waitFor();

        await goto("/forgot-password");
        await page.getByLabel("Email address").fill(email);
        await page.getByRole("button", { name: "Send reset code" }).click();
        await page.getByRole("status").waitFor();
        const before = events.filter(({ path }) => path === "verify").length;
        const otherBrowser = await browser.newContext();
        try {
          await otherBrowser.route("https://arc-fixture.test/**", mockAuth);
          const scanner = await otherBrowser.newPage();
          await scanner.goto(site + "/reset-password");
          await scanner.getByLabel("8-digit reset code").waitFor();
          assert.equal(events.filter(({ path }) => path === "verify").length, before);
          await scanner.close();
          const otherPage = await otherBrowser.newPage();
          await otherPage.goto(site + "/reset-password");
          await otherPage.getByLabel("Email address").fill(email);
          await otherPage.getByLabel("8-digit reset code").fill("12345678");
          await checkPasswordRules(otherPage, "New password", "Save password");
          await enterRecovery(otherPage, "12345678");
          await otherPage.getByText(/Password saved/).waitFor();
        } finally {
          await otherBrowser.close();
        }
        await goto("/reset-password");
        await enterRecovery(page, "12345678");
        await page.getByRole("alert").filter({ hasText: /already been used/ }).waitFor();
        await goto("/reset-password");
        await enterRecovery(page, "87654321");
        await page.getByText(/Password saved/).waitFor();
        assert.ok(events.some(({ path, query }) => path === "logout" && query.get("scope") === "others"));
        await goto("/settings");
        await page.locator("summary", { hasText: "Change email" }).click();
        await page.getByLabel("New email address").fill("changed@example.invalid");
        await page.getByRole("button", { name: "Request email change" }).click();
        await page.getByRole("status").filter({ hasText: /Your current address stays active until/ }).waitFor();
        assert.ok(events.some(({ path, query, body }) => path === "user" && body?.email === "changed@example.invalid"
          && query.get("redirect_to").startsWith(site + "/auth/email")));
        await page.getByLabel("New email address").fill("occupied@example.invalid");
        await page.getByRole("button", { name: "Request email change" }).click();
        await page.getByRole("status").filter({ hasText: /Your current address stays active until/ }).waitFor();
        assert.equal(await page.getByText(/Already registered/).count(), 0);
        await goto("/auth/email#token_hash=fixture&type=email_change");
        await page.getByRole("button", { name: "Confirm email" }).click();
        await page.getByText("Email confirmed.", { exact: true }).waitFor();

        await goto("/settings");
        await page.locator("summary", { hasText: "Change password" }).click();
        await page.getByLabel("Current password", { exact: true }).fill("NewPass1!");
        await checkPasswordRules(page, "New password", "Save new password");
        await page.getByLabel("New password", { exact: true }).fill("Different2!");
        await page.getByRole("button", { name: "Save new password" }).click();
        await page.getByText(/Password saved/).waitFor();
        assert.ok(events.some(({ path, body }) => path === "user" && body?.current_password === "NewPass1!"));
        await page.locator("summary", { hasText: "Delete my account" }).click();
        await page.getByLabel("Type DELETE to confirm").fill("DELETE");
        await page.getByRole("button", { name: "Permanently delete account" }).click();
        await page.waitForURL("**/sign-in");
        assert.ok(events.some(({ path, body }) => path === "delete_first_arc_account" && body.p_expected_user === id));
      }
      await goto("/auth/email#token_hash=fixture&type=signup");
      await page.getByRole("button", { name: "Confirm email" }).waitFor();
      await page.evaluate((data) => localStorage.setItem("sb-arc-fixture-auth-token", JSON.stringify(data)), session());
      hasPassword = true;
      await goto("/settings");
      await page.locator("summary", { hasText: "Change email" }).click();
      await page.locator("summary", { hasText: "Change password" }).click();
      await page.getByLabel("New email address").waitFor();
      await page.getByLabel("Current password", { exact: true }).waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await context.close();
      console.log(`Password and recovery screens checked at ${width}px in ${theme} mode.`);
    }
  }
} finally {
  await browser.close();
}
