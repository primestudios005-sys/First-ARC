import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT_ROOT ?? ".", "package.json"))("playwright");
const site = process.env.PARTNERS_TEST_ORIGIN ?? "http://localhost:3193";
const fixture = "https://arc-fixture.test";
const userId = "00000000-0000-4000-8000-000000000001";
const user = { id: userId, email: "interface-test@example.invalid", aud: "authenticated", role: "authenticated" };
const expires_at = Math.floor(Date.now() / 1000) + 3600;
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const access_token = [encode({ alg: "HS256" }), encode({ sub: userId, exp: expires_at }), "fixture"].join(".");
const session = { user, expires_at, expires_in: 3600, access_token, refresh_token: "fixture", token_type: "bearer" };

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : undefined);
try {
  for (const width of [360, 390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "dark", reducedMotion: "reduce" });
    const page = await context.newPage();
    let newAccount = false;
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    await page.addInitScript(() => {
      window.firstTheme = new Promise((resolve) => requestAnimationFrame(() => resolve(document.documentElement?.dataset.theme)));
    });
    await page.route(`${fixture}/**`, async (route) => {
      const request = route.request();
      const name = new URL(request.url()).pathname.split("/").at(-1);
      const headers = {
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "*",
        "access-control-allow-methods": "GET,POST,OPTIONS",
      };
      if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
      if (name === "user") return route.fulfill({ headers, json: user });
      if (name === "first_arc_onboarding_status" && newAccount) {
        return route.fulfill({ headers, json: { welcome: "pending", tour: "pending", empty: true } });
      }
      if (name === "first_arc_onboarding_status" || name === "account_settings") {
        return route.fulfill({ headers, json: null });
      }
      if (name === "activities") return route.fulfill({ headers, json: [{
        id: "activity", title: "Read a chapter", goal_id: null, type: "habit", status: "active",
        start_date: "2020-01-01", created_at: "2020-01-01T00:00:00Z", end_date: null, due_date: null,
        repeat_mode: "daily", weekdays: null, times_per_week: null,
      }] });
      if (name === "email_reminder_preferences") return route.fulfill({ headers, json: {
        enabled: true, remind_at: "09:00", time_zone: "UTC",
      } });
      if (name === "get_first_arc_partners") return route.fulfill({ headers, json: { invite: null, partners: [], cheers: [] } });
      return route.fulfill({ headers, json: [] });
    });

    await page.goto(site + "/sign-in");
    await page.getByRole("heading", { name: "Sign in", exact: true }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "dark");
    assert.equal(await page.evaluate(() => window.firstTheme), "dark");
    await page.getByRole("button", { name: "Switch to light theme" }).click();
    assert.equal(await page.evaluate(() => localStorage.getItem("first-arc-theme")), "light");

    await page.evaluate((data) => localStorage.setItem("sb-arc-fixture-auth-token", JSON.stringify(data)), session);
    for (const theme of ["light", "dark"]) {
      await page.goto(`${site}/settings`);
      await page.getByLabel("Theme", { exact: true }).selectOption(theme);
      await page.evaluate(() => localStorage.removeItem("sb-arc-fixture-auth-token"));
      await page.goto(site + "/sign-in");
      await page.getByRole("heading", { name: "Sign in", exact: true }).waitFor();
      await page.getByLabel("Email address").waitFor();
      await page.evaluate((data) => localStorage.setItem("sb-arc-fixture-auth-token", JSON.stringify(data)), session);
      for (const path of ["/", "/today", "/goals", "/activities", "/week", "/friends", "/help", "/settings", "/welcome", "/tour"]) {
        newAccount = path === "/welcome";
        await page.goto(site + path);
        if (newAccount) await page.getByRole("heading", { name: "Welcome to First Arc" }).waitFor();
        await page.locator("h1").first().waitFor();
        if (path === "/week") {
          const matrix = page.getByRole("table");
          await matrix.getByRole("row", { name: /Read a chapter/ }).waitFor();
          assert.equal(await matrix.getByRole("columnheader").count(), 8);
          assert.equal(await matrix.getByText("Planned, no check-in", { exact: true }).count(), 7);
        }
        if (path === "/settings") {
          const reminders = page.locator("#email-reminders");
          const checkbox = reminders.getByLabel("Send me a daily email reminder");
          await checkbox.waitFor();
          assert.equal(await checkbox.isChecked(), true);
          assert.equal(await reminders.getByLabel("Reminder time").inputValue(), "09:00");
        }
        if (path === "/today") {
          assert.equal(await page.getByRole("link", { name: "Email reminders" }).count(), 0);
        }
        assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme, path);
        assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), theme, path);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, path);
        assert.equal(await page.evaluate(() => window.firstTheme), theme, path);
      }

      newAccount = false;
      await page.goto(`${site}/goals`);
      await page.getByRole("button", { name: "Add goal" }).click();
      const date = page.getByLabel("Target date");
      assert.equal(await date.getAttribute("type"), "date");
      assert.equal(await date.evaluate((node) => getComputedStyle(node).colorScheme), theme);
      await page.getByRole("button", { name: "Cancel", exact: true }).click();

      await page.goto(`${site}/activities`);
      await page.getByRole("button", { name: "Add activity" }).click();
      const activityType = page.locator("form").getByRole("combobox", { name: /^Type/ });
      await activityType.waitFor();
      assert.equal(await activityType.evaluate((node) => getComputedStyle(node).colorScheme), theme);

      await page.goto(`${site}/settings`);
      await page.locator("summary", { hasText: "Delete my account" }).click();
      assert.equal(await page.getByRole("button", { name: "Permanently delete account" }).isEnabled(), false);

      await page.goto(`${site}/friends`);
      const ratios = await page.evaluate(() => {
        const css = getComputedStyle(document.documentElement);
        function luminance(token) {
          const hex = css.getPropertyValue("--arc-" + token).trim().slice(1);
          const bytes = hex.length === 3 ? Array.from(hex, (digit) => digit.repeat(2)) : hex.match(/../g);
          const components = bytes.map((pair) => {
            const value = parseInt(pair, 16) / 255;
            return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
          });
          return components[0] * 0.2126 + components[1] * 0.7152 + components[2] * 0.0722;
        }
        function contrast(foreground, background) {
          const a = luminance(foreground), b = luminance(background);
          return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        }
        return ["surface", "background"].flatMap((background) =>
          ["text", "muted", "accent-ink", "done", "partly", "skipped"].map((foreground) =>
            [foreground + " on " + background, contrast(foreground, background)]))
          .concat([["button text", contrast("on-fill", "fill")], ["hover button text", contrast("on-fill", "hover")]]);
      });
      for (const [pair, ratio] of ratios) assert.ok(ratio >= 4.5, `${theme} ${pair}: ${ratio}`);

      await page.getByText("No cheers yet.").waitFor();
      const nav = page.getByRole("navigation", { name: "Planner" });
      assert.equal(await nav.getByRole("link").count(), width < 768 ? 5 : 6);
      assert.equal(await nav.getByRole("link", { name: "Friends" }).getAttribute("aria-current"), "page");
      const logo = page.locator(`.arc-logo-${theme}`);
      await logo.waitFor({ state: "visible" });
      await page.waitForFunction((name) => {
        const image = document.querySelector(".arc-logo-" + name);
        return image?.complete && image.naturalWidth > 0;
      }, theme);
      if (width < 768) {
        await page.locator("summary", { hasText: "Account" }).click();
        await page.getByRole("link", { name: "Help", exact: true }).waitFor();
      }
      const manifest = await page.locator('link[rel="manifest"]').getAttribute("href");
      assert.match(manifest, theme === "dark" ? /manifest-dark\.webmanifest$/ : /manifest\.webmanifest$/);
    }

    await page.goto(`${site}/settings`);
    await page.getByLabel("Theme", { exact: true }).selectOption("system");
    await page.emulateMedia({ colorScheme: "light" });
    await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
    await page.emulateMedia({ colorScheme: "dark" });
    await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`${width}px: light/dark routes, first paint, theme persistence, logo, manifest, and responsive navigation passed.`);
  }
} finally {
  await browser.close();
}
