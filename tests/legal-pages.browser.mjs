import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT_ROOT ?? ".", "package.json"))("playwright");
const site = process.env.PARTNERS_TEST_ORIGIN ?? "http://localhost:3193";
const authOrigin = "https://arc-fixture.test";
const pages = [
  ["/privacy", "Privacy Policy"],
  ["/terms", "Terms of Service"],
];

async function checkLinks(page, container) {
  const scope = container ? page.getByRole("navigation", { name: container, exact: true }) : page.getByRole("contentinfo");
  for (const [label, href] of [["Privacy", "/privacy"], ["Terms", "/terms"]]) {
    const link = scope.getByRole("link", { name: label, exact: true });
    await link.waitFor();
    assert.equal(await link.getAttribute("href"), href);
  }
}

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : undefined);
try {
  for (const width of [360, 390, 1280]) {
    for (const theme of ["light", "dark"]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme });
      for (const [path, heading] of pages) {
        const response = await page.goto(site + path);
        assert.equal(response.status(), 200);
        assert.equal(response.request().redirectedFrom(), null);
        await page.getByRole("heading", { name: heading, level: 1, exact: true }).waitFor();
        assert.equal(new URL(page.url()).pathname, path);
        assert.equal(await page.title(), `${heading} | First Arc`);
        assert.ok(await page.locator('meta[name="description"]').getAttribute("content"));
        await page.getByText("Last updated: 15 December 2026").waitFor();
        assert.equal(await page.getByRole("link", { name: "First Arc home" }).getAttribute("href"), "/");
        assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme);
        assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), theme);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      if (width === 390 && theme === "light") {
        await page.goto(site);
        await checkLinks(page, "Footer");
        await page.goto(site + "/sign-in");
        await checkLinks(page);
        await page.goto(site + "/help");
        await checkLinks(page, "Legal");

        const user = { id: "00000000-0000-4000-8000-000000000001", email: "legal-test@example.invalid", aud: "authenticated", role: "authenticated" };
        const expires_at = Math.floor(Date.now() / 1000) + 3600;
        const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
        const access_token = [encode({ alg: "HS256" }), encode({ sub: user.id, exp: expires_at }), "fixture"].join(".");
        const session = { user, expires_at, expires_in: 3600, access_token, refresh_token: "fixture", token_type: "bearer" };
        await page.evaluate((data) => localStorage.setItem("sb-arc-fixture-auth-token", JSON.stringify(data)), session);
        await page.route(`${authOrigin}/**`, async (route) => {
          const request = route.request();
          const headers = {
            "access-control-allow-origin": "*",
            "access-control-allow-headers": "*",
            "access-control-allow-methods": "GET,POST,OPTIONS",
          };
          if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
          return route.fulfill({ headers, json: new URL(request.url()).pathname.endsWith("/user") ? user : null });
        });
        await page.goto(site + "/settings");
        await checkLinks(page, "Legal");
      }
      await page.close();
      console.log(`Public legal pages passed at ${width}px in ${theme} mode.`);
    }
  }
  console.log("Privacy and Terms links passed on the home page, sign-in page, signed-in Settings, and Help.");
} finally {
  await browser.close();
}
