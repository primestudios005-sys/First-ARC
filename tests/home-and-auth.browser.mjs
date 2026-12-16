import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT_ROOT ?? ".", "package.json"))("playwright");
const site = process.env.PARTNERS_TEST_ORIGIN ?? "http://localhost:3193";
const fixture = "https://arc-fixture.test";
const userId = "00000000-0000-4000-8000-000000000001";
const user = { id: userId, email: "home-test@example.invalid", aud: "authenticated", role: "authenticated" };
const expires_at = Math.floor(Date.now() / 1000) + 3600;
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const access_token = [encode({ alg: "HS256" }), encode({ sub: userId, exp: expires_at }), "fixture"].join(".");
const session = { user, expires_at, expires_in: 3600, access_token, refresh_token: "fixture", token_type: "bearer" };

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : undefined);
try {
  for (const width of [360, 390, 1280]) {
    for (const theme of ["light", "dark"]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: "reduce" });
      const plannerRequests = [];
      const authRequests = [];
      await page.route(`${fixture}/**`, async (route) => {
        const request = route.request();
        const { pathname } = new URL(request.url());
        const headers = {
          "access-control-allow-origin": "*",
          "access-control-allow-headers": "*",
          "access-control-allow-methods": "GET,POST,OPTIONS",
        };
        if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
        if (pathname.startsWith("/rest/v1/")) plannerRequests.push(pathname);
        if (pathname.endsWith("/otp")) {
          authRequests.push(["otp", request.postDataJSON()]);
          return route.fulfill({ headers, json: {} });
        }
        if (pathname.endsWith("/verify")) {
          authRequests.push(["verify", request.postDataJSON()]);
          return route.fulfill({ headers, json: session });
        }
        if (pathname.endsWith("/logout")) {
          authRequests.push(["logout", new URL(request.url()).searchParams.get("scope")]);
          return route.fulfill({ headers, status: 204 });
        }
        if (pathname.endsWith("/user")) return route.fulfill({ headers, json: user });
        if (pathname.endsWith("/account_settings") || pathname.endsWith("/first_arc_onboarding_status")) {
          return route.fulfill({ headers, json: null });
        }
        return route.fulfill({ headers, json: [] });
      });
      await page.goto(site);
      await page.getByRole("heading", { name: "Your goals, kept in sight." }).waitFor();
      assert.equal(await page.getByRole("link", { name: "Get started" }).count(), 2);
      assert.equal(await page.locator('meta[property="og:image"]').getAttribute("content"), "http://localhost:3000/brand/first-arc.png");
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), "Skip to content");
      await page.keyboard.press("Enter");
      assert.equal(await page.evaluate(() => document.activeElement.id), "main-content");
      if (width < 768) await page.locator("summary", { hasText: "Menu" }).click();
      const menu = page.getByRole("navigation", { name: "Home" });
      for (const name of ["How it works", "Features", "Quotes"]) await menu.getByRole("link", { name }).waitFor();
      await menu.getByRole("link", { name: "Quotes" }).click();
      await page.waitForURL("**/#quotes");
      await page.getByText("Missing a day is information, not failure.", { exact: true }).waitFor();
      assert.deepEqual(plannerRequests, []);
      assert.deepEqual(authRequests, []);
      if (theme === "light" && width === 390) {
        for (const path of ["/today", "/goals", "/activities", "/week", "/partners", "/settings", "/reminders", "/welcome"]) {
          await page.goto(site + path);
          await page.waitForURL("**/sign-in");
          await page.getByRole("heading", { name: "Sign in", exact: true }).waitFor();
        }
        assert.deepEqual(plannerRequests, [], "Signed-out guards must redirect before loading planner data.");
        await page.goto(site);
        await page.getByRole("link", { name: "Get started" }).first().click();
        await page.waitForURL("**/sign-in");
        await page.getByRole("button", { name: "Email me a code instead" }).click();
        await page.getByLabel("Email address").fill(user.email);
        await page.getByRole("button", { name: "Send code" }).click();
        await page.getByLabel("Email code").fill("123456");
        await page.getByRole("button", { name: "Verify code" }).click();
        await page.waitForURL("**/today");
        assert.equal(authRequests[0][1].email, user.email);
        const [endpoint, { email, token, type }] = authRequests[1];
        assert.deepEqual([endpoint, email, token, type], ["verify", user.email, "123456", "email"]);
        plannerRequests.length = 0;
        await page.goto(site);
        await page.getByRole("link", { name: "Open Today", exact: true }).first().waitFor();
        assert.deepEqual(plannerRequests, [], "Signed-in home must not query planner data.");
        await page.goto(site + "/sign-in");
        await page.waitForURL("**/today");
        await page.goto(site + "/settings");
        await page.getByRole("button", { name: "Sign out", exact: true }).click();
        await page.waitForURL("**/sign-in");
        assert.deepEqual(authRequests.at(-1), ["logout", "local"]);
      }
      await page.close();
      console.log(`Public home passed at ${width}px in ${theme} mode.`);
    }
  }
  console.log("Protected redirects, email-code flow using a Supabase fixture, existing session, and sign-out passed.");
} finally {
  await browser.close();
}
