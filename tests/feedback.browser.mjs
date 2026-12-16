import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT_ROOT ?? ".", "package.json"))("playwright");
const site = process.env.PARTNERS_TEST_ORIGIN ?? "http://localhost:3193";
const user = { id: "00000000-0000-4000-8000-000000000001", email: "feedback@example.invalid", aud: "authenticated", role: "authenticated" };
const expires_at = Math.floor(Date.now() / 1000) + 3600;
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const access_token = [encode({ alg: "HS256" }), encode({ sub: user.id, exp: expires_at }), "fixture"].join(".");
const session = { user, expires_at, expires_in: 3600, access_token, refresh_token: "fixture", token_type: "bearer" };

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : undefined);
try {
  for (const width of [360, 390, 1280]) {
    for (const theme of ["light", "dark"]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme });
      const submissions = [];
      let result = "sent";
      await page.addInitScript((data) => localStorage.setItem("sb-arc-fixture-auth-token", JSON.stringify(data)), session);
      await page.route("https://arc-fixture.test/**", async (route) => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        const headers = {
          "access-control-allow-origin": "*",
          "access-control-allow-headers": "*",
          "access-control-allow-methods": "GET,POST,OPTIONS",
        };
        if (request.method() === "OPTIONS") return route.fulfill({ headers, status: 204 });
        if (path.endsWith("/send_first_arc_feedback")) {
          submissions.push(request.postDataJSON());
          if (result === "error") return route.fulfill({ headers, status: 500, json: { message: "Fixture failure" } });
          return route.fulfill({ headers, json: result });
        }
        return route.fulfill({ headers, json: path.endsWith("/user") ? user : null });
      });

      const source = theme === "light" ? "settings" : "help";
      await page.goto(site + "/" + source);
      await page.getByRole("link", { name: "Send feedback", exact: true }).click();
      await page.getByRole("heading", { name: "Send feedback", exact: true }).waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

      const message = page.getByLabel("Message", { exact: true });
      const submit = page.getByRole("button", { name: "Send feedback", exact: true });
      const permission = page.getByRole("checkbox", { name: /You can contact me/ });
      const category = page.getByRole("combobox", { name: /^Category/ });
      await message.fill("   ");
      await submit.click();
      await page.getByRole("alert").filter({ hasText: "Please enter a message." }).waitFor();
      await message.fill("x".repeat(2001));
      await page.getByText("2,001 / 2,000 characters").waitFor();
      await submit.click();
      await page.getByRole("alert").filter({ hasText: "Please keep your message to 2,000 characters." }).waitFor();
      assert.equal(submissions.length, 0);

      await category.selectOption("idea");
      await permission.check();
      await message.fill("A tester suggestion");
      result = "error";
      await submit.click();
      await page.getByRole("alert").filter({ hasText: /Your message is still here/ }).waitFor();
      assert.equal(await message.inputValue(), "A tester suggestion");
      assert.equal(await permission.isChecked(), true);
      result = "rate_limited";
      await submit.click();
      await page.getByRole("alert").filter({ hasText: /feedback limit/ }).waitFor();
      assert.equal(await message.inputValue(), "A tester suggestion");
      result = "sent";
      await submit.click();
      await page.getByRole("status").filter({ hasText: "Thanks for helping us improve First Arc." }).waitFor();
      assert.equal(await message.inputValue(), "");
      assert.equal(await permission.isChecked(), false);
      assert.equal(await category.inputValue(), "broken");
      assert.deepEqual(submissions.at(-1), {
        p_category: "idea", p_message: "A tester suggestion", p_page: "/" + source,
        p_app_version: "feedback-test-deployment", p_contact_permission: true,
      });
      await page.close();
      console.log(`Feedback verified at ${width}px in ${theme} mode.`);
    }
  }
} finally {
  await browser.close();
}
