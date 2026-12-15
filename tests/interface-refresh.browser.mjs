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
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "dark", reducedMotion: "reduce" });
    const page = await context.newPage();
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
      if (name === "first_arc_onboarding_status" || name === "account_settings") {
        return route.fulfill({ headers, json: null });
      }
      if (name === "get_first_arc_partners") return route.fulfill({ headers, json: { invite: null, partners: [], cheers: [] } });
      return route.fulfill({ headers, json: [] });
    });

    await page.goto(site);
    await page.getByRole("heading", { name: "Sign in", exact: true }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "dark");
    assert.equal(await page.evaluate(() => window.firstTheme), "dark");
    await page.getByRole("button", { name: "Switch to light theme" }).click();
    assert.equal(await page.evaluate(() => localStorage.getItem("first-arc-theme")), "light");

    await page.evaluate((data) => localStorage.setItem("sb-arc-fixture-auth-token", JSON.stringify(data)), session);
    for (const theme of ["light", "dark"]) {
      await page.goto(`${site}/settings`);
      await page.getByLabel("Theme", { exact: true }).selectOption(theme);
      for (const path of ["/", "/today", "/goals", "/activities", "/week", "/partners", "/help", "/settings", "/welcome", "/tour"]) {
        await page.goto(site + path);
        await page.locator("h1").first().waitFor();
        assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme, path);
        assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), theme, path);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, path);
        assert.equal(await page.evaluate(() => window.firstTheme), theme, path);
      }

      await page.goto(`${site}/partners`);
      await page.getByText("No cheers yet.").waitFor();
      const nav = page.getByRole("navigation", { name: "Planner" });
      assert.equal(await nav.getByRole("link").count(), width < 768 ? 5 : 6);
      assert.equal(await nav.getByRole("link", { name: "Partners" }).getAttribute("aria-current"), "page");
      const logo = page.locator(`.arc-logo-${theme}`);
      await logo.waitFor({ state: "visible" });
      assert.ok(await logo.evaluate((image) => image.complete && image.naturalWidth > 0));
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
