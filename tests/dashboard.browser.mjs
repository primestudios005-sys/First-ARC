import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT_ROOT ?? ".", "package.json"))("playwright");
const site = process.env.PARTNERS_TEST_ORIGIN ?? "http://localhost:3193";
const fixture = "https://arc-fixture.test";
const userId = "00000000-0000-4000-8000-000000000001";
const user = { id: userId, email: "dashboard@example.invalid", aud: "authenticated", role: "authenticated" };
const expires_at = Math.floor(Date.now() / 1000) + 3600;
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const access_token = [encode({ alg: "HS256" }), encode({ sub: userId, exp: expires_at }), "fixture"].join(".");
const today = new Date().toISOString().slice(0, 10);
const activity = {
  id: "activity", title: "Read a chapter", status: "active", type: "task", goal_id: null,
  start_date: "2020-01-01", created_at: "2020-01-01T00:00:00Z", end_date: null, due_date: today,
  repeat_mode: null, weekdays: null, times_per_week: null, watched: false,
};
const headers = {
  "access-control-allow-origin": "*", "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET,OPTIONS",
};

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : undefined);
try {
  for (const width of [360, 390, 768, 1280]) {
    for (const colorScheme of ["light", "dark"]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme });
      let empty = false;
      await page.addInitScript((value) => localStorage.setItem("sb-arc-fixture-auth-token", JSON.stringify(value)), {
        user, access_token, expires_at, refresh_token: "fixture", token_type: "bearer",
      });
      await page.route(fixture + "/**", async (route) => {
        const request = route.request();
        if (request.method() === "OPTIONS") return route.fulfill({ headers, status: 204 });
        const resource = new URL(request.url()).pathname.split("/").at(-1);
        const result = {
          user,
          account_settings: { display_name: "Robin Rivera", time_zone: "UTC" },
          activities: empty ? [] : [activity],
          check_ins: empty ? [] : [{ activity_id: activity.id, local_date: today, status: "partly_done" }],
          goals: [], weekly_reviews: null, first_arc_onboarding_status: null,
        };
        return route.fulfill({ headers, json: result[resource] ?? null });
      });
      await page.goto(site + "/dashboard");
      assert.equal(new URL(page.url()).pathname, "/home");
      await page.getByRole("heading", { name: /^Good .*Robin$/ }).waitFor();
      await page.getByRole("img", { name: "1 of 1 covered, 0 done and 1 partly done" }).waitFor();
      assert.equal(await page.getByRole("button", { name: "Partly done" }).count(), 0);
      assert.equal(await page.getByRole("link", { name: "Check in" }).getAttribute("href"), "/today");
      const nav = page.getByRole("navigation", { name: "Planner" });
      assert.equal(await nav.getByRole("link").first().textContent(), "Home");
      assert.equal(await nav.getByRole("link", { name: "Home" }).getAttribute("aria-current"), "page");
      await page.getByRole("heading", { name: "Your goals, kept in sight." }).waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      if (width < 768) {
        for (const link of await nav.getByRole("link").all()) {
          assert.ok(await link.evaluate((node) => {
            const bounds = node.getBoundingClientRect();
            return bounds.width >= 44 && bounds.height >= 44 && node.scrollWidth <= node.clientWidth;
          }));
        }
      }
      if (width === 390 && colorScheme === "light") {
        await page.getByRole("link", { name: "New goal" }).click();
        await page.getByRole("heading", { name: "New goal" }).waitFor();
        await page.goto(site + "/home");
        await page.getByRole("link", { name: "New activity" }).click();
        await page.getByRole("heading", { name: "New activity" }).waitFor();
        await page.goto(site + "/sign-in");
        await page.waitForURL("**/home");
        empty = true;
        await page.goto(site + "/home");
        await page.getByRole("link", { name: "Add a goal" }).waitFor();
        await page.getByRole("img", { name: "No activities planned this week" }).waitFor();
      }
      await page.close();
      console.log(`Dashboard passed at ${width}px in ${colorScheme} mode`);
    }
  }
} finally {
  await browser.close();
}
