import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT_ROOT ?? ".", "package.json"))("playwright");
const site = process.env.PARTNERS_TEST_ORIGIN ?? "http://localhost:3193";
const fixture = "https://arc-fixture.test";
const testCode = "ACDE3479";
const userId = "00000000-0000-4000-8000-000000000001";
const partner = {
  id: "test-connection",
  progress: {
    display_name: "Jordan", current_streak: 4, done: 3, partly_done: 1,
    skipped: 2, not_checked_in: 1, last_check_in: "2026-12-14",
  },
};

const browser = await chromium.launch(process.env.CHROMIUM_PATH
  ? { executablePath: process.env.CHROMIUM_PATH } : undefined);
try {
  const context = await browser.newContext({ viewport: { width: 320, height: 800 }, reducedMotion: "reduce" });
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: site });
  const page = await context.newPage();
  const expires_at = Math.floor(Date.now() / 1000) + 3600;
  const user = { id: userId, email: "partner-test@example.invalid", aud: "authenticated", role: "authenticated" };
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const access_token = [encode({ alg: "HS256" }), encode({ sub: userId, exp: expires_at }), "fake-signature"].join(".");
  await page.addInitScript((session) => {
    localStorage.setItem("sb-arc-fixture-auth-token", JSON.stringify(session));
  }, { user, expires_at, expires_in: 3600, access_token, refresh_token: "fixture", token_type: "bearer" });

  let invite = null;
  let connected = false;
  let sent = 0;
  let removeCalls = 0;
  const cheers = [
    { id: "new", connection_id: partner.id, preset: "Great streak!", sent_at: "2026-12-14T10:00:00Z" },
    { id: "old", connection_id: partner.id, preset: "Proud of you!", sent_at: "2026-12-13T10:00:00Z" },
  ];
  await page.route(`${fixture}/**`, async (route) => {
    const request = route.request();
    const name = new URL(request.url()).pathname.split("/").at(-1);
    const headers = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "GET,POST,OPTIONS",
    };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const respond = (json) => route.fulfill({ json, headers });
    switch (name) {
      case "user": return respond(user);
      case "get_first_arc_partners":
        return respond({ invite, partners: connected ? [partner] : [], cheers: connected ? cheers : [] });
      case "create_partner_invite":
        invite = { code: testCode, expires_at: "2099-01-01T00:00:00Z" };
        return respond(null);
      case "cancel_partner_invite":
        invite = null;
        return respond(null);
      case "accept_partner_invite":
        if (request.postDataJSON().p_code !== "CDFG3479" || connected) return respond("invalid");
        connected = true;
        return respond("connected");
      case "send_partner_cheer":
        assert.deepEqual(request.postDataJSON(), { p_connection_id: partner.id, p_preset: "Nice work this week!" });
        return respond(++sent > 3 ? "limited" : "sent");
      case "remove_partner":
        assert.equal(request.postDataJSON().p_connection_id, partner.id);
        removeCalls++;
        connected = false;
        return respond(null);
      default: return respond([]);
    }
  });

  await page.goto(`${site}/partners`);
  assert.equal(new URL(page.url()).pathname, "/friends");
  await page.getByRole("heading", { name: "Friends", exact: true }).waitFor();
  await page.getByText(/Your goals, activities, notes, reviews, settings, and email address are private/).waitFor();
  await page.locator("summary", { hasText: "Help with friends" }).click();
  await page.getByRole("link", { name: "Read more about friends" }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.equal(await page.getByRole("navigation", { name: "Planner" }).getByRole("link", { name: "Friends" }).getAttribute("aria-current"), "page");

  await page.getByRole("button", { name: "Create invite code" }).click();
  assert.equal(await page.getByLabel("Your invite code").inputValue(), testCode);
  await page.getByRole("button", { name: "Copy code" }).click();
  await page.getByText("Invite code copied.", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), testCode);
  await page.getByRole("button", { name: "Cancel invite" }).click();
  await page.getByRole("button", { name: "Create invite code" }).waitFor();
  assert.equal(invite, null);

  const input = page.getByLabel("Friend’s invite code");
  await input.fill("wrong");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await page.getByRole("alert").filter({ hasText: /expired, already used, cancelled, or typed incorrectly/ }).waitFor();
  await input.fill("cdfg3479");
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Jordan" }) });
  await card.getByText("Current streak: 4 days").waitFor();
  await card.getByText("Not checked in", { exact: true }).waitFor();
  assert.equal(await card.locator("time").getAttribute("datetime"), "2026-12-14");
  const received = page.getByRole("region", { name: "Received cheers" }).getByRole("listitem");
  assert.match(await received.first().innerText(), /^Great streak!/);
  assert.match(await received.last().innerText(), /^Proud of you!/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  await card.getByLabel("Choose a cheer").selectOption("Nice work this week!");
  for (let i = 0; i < 4; i++) await card.getByRole("button", { name: "Send cheer" }).click();
  await page.getByRole("alert").filter({ hasText: /after midnight UTC/ }).waitFor();
  await card.getByRole("button", { name: "Remove friend" }).click();
  await card.getByRole("button", { name: "Keep friend" }).click();
  assert.equal(removeCalls, 0);
  await card.getByRole("button", { name: "Remove friend" }).click();
  await card.getByRole("button", { name: "Confirm removal" }).click();
  await card.waitFor({ state: "detached" });
  assert.equal(removeCalls, 1);
  await page.getByText("No cheers yet.", { exact: true }).waitFor();

  await page.goto(`${site}/help#partners`);
  await page.getByText(/limit resets at midnight UTC/).waitFor();
  await page.getByRole("link", { name: "Replay the tour" }).click();
  for (const step of ["Today", "Goals", "Activities", "Week"]) {
    await page.getByRole("heading", { name: step, exact: true }).waitFor();
    await page.getByRole("button", { name: "Next", exact: true }).click();
  }
  await page.getByRole("heading", { name: "Friends", exact: true }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log("Partners passed on a 320px viewport: invite, copy, join, progress, cheers, removal, Help, and tour.");
} finally {
  await browser.close();
}
