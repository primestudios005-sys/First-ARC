import { deepEqual, equal, match, rejects } from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { deliveryEnabled, dispatchReminders, sendReminder, validReminderSignature } from "../app/api/email-reminders/dispatch.ts";
import { loadPreferences, savePreferences } from "../app/reminders/preferences.ts";

function fakeClient(fetch) {
  return createClient("https://first-arc.test", "test-fixture", {
    global: { fetch },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

test("delivery is disabled outside explicitly enabled production", () => {
  equal(deliveryEnabled("preview", "true"), false);
  equal(deliveryEnabled(undefined, "true"), false);
  equal(deliveryEnabled("production", "false"), false);
  equal(deliveryEnabled("production", "true"), true);
});

test("scheduler requests require a valid, recent signature", () => {
  const now = 1_800_000_000_000;
  const secret = "only-a-test-signing-secret";
  const timestamp = String(now / 1000);
  const signature = createHmac("sha256", secret).update(`first-arc-email-reminders:${timestamp}`).digest("hex");
  const headers = new Headers({ "x-reminder-timestamp": timestamp, "x-reminder-signature": signature });
  equal(validReminderSignature(headers, secret, now), true);
  equal(validReminderSignature(headers, secret, now + 301_000), false);
  equal(validReminderSignature(headers, "different-secret", now), false);
  headers.set("x-reminder-signature", "malformed");
  equal(validReminderSignature(headers, secret, now), false);
});

test("preference changes keep the owner, chosen local time, and time zone together", async () => {
  const enabled = { enabled: true, remind_at: "08:30", time_zone: "America/Los_Angeles" };
  let saved = null;
  const client = fakeClient(async (input, options) => {
    const url = new URL(input);
    equal(url.pathname, "/rest/v1/email_reminder_preferences");
    if (options.method === "GET") {
      equal(url.searchParams.get("user_id"), "eq.owner");
      return Response.json(saved ? [saved] : []);
    }
    equal(url.searchParams.get("on_conflict"), "user_id");
    const { user_id, ...preference } = JSON.parse(options.body);
    equal(user_id, "owner");
    saved = { ...preference, remind_at: preference.remind_at + ":00" };
    return Response.json(saved, { status: 201 });
  });
  const signal = new AbortController().signal;
  equal(await loadPreferences(client, "owner", signal), null);
  deepEqual(await savePreferences(client, "owner", enabled), enabled);
  deepEqual(await loadPreferences(client, "owner", signal), enabled);
  await savePreferences(client, "owner", { ...enabled, enabled: false });
  equal((await loadPreferences(client, "owner", signal)).enabled, false);
});

test("dispatcher skips an opted-out recipient and leaves failures eligible for retry", async () => {
  const finished = [];
  const tried = [];
  const client = fakeClient(async (input, options) => {
    const fn = new URL(input).pathname.split("/").at(-1);
    if (fn === "claim_email_reminders") {
      return Response.json(["off", "accepted", "retry"].map((delivery_id) => ({ delivery_id, token: "lease" })));
    }
    const { p_delivery_id, p_token } = JSON.parse(options.body);
    equal(p_token, "lease");
    if (fn === "email_reminder_recipient") {
      return Response.json(p_delivery_id === "off" ? null : p_delivery_id + "@example.test");
    }
    equal(fn, "finish_email_reminder");
    finished.push(p_delivery_id);
    return Response.json(true);
  });
  const result = await dispatchReminders(client, async (email, id) => {
    tried.push(email);
    if (id === "retry") throw new Error("Provider unavailable");
  }, async () => {});
  deepEqual(tried, ["accepted@example.test", "retry@example.test"]);
  deepEqual(finished, ["accepted"]);
  deepEqual(result, { sent: 1, skipped: 1, retry: 1 });
});

test("provider retries send the same idempotency key and include the opt-out settings link", async () => {
  const keys = [];
  const request = async (input, options) => {
    equal(input, "https://api.resend.com/emails");
    keys.push(new Headers(options.headers).get("idempotency-key"));
    const message = JSON.parse(options.body);
    deepEqual(message.to, ["recipient@example.test"]);
    match(message.text, /https:\/\/first-arc\.test\/today/);
    match(message.text, /https:\/\/first-arc\.test\/settings#email-reminders/);
    return new Response(null, { status: keys.length === 1 ? 429 : 200 });
  };
  const config = { apiKey: "fixture", from: "First Arc <test@example.test>", appUrl: new URL("https://first-arc.test") };
  await rejects(sendReminder("recipient@example.test", "same-delivery", config, request), /429/);
  await sendReminder("recipient@example.test", "same-delivery", config, request);
  deepEqual(keys, ["first-arc-reminder/same-delivery", "first-arc-reminder/same-delivery"]);
});

test("a malformed claim response cannot trigger email delivery", async () => {
  const client = fakeClient(async () => Response.json([{ delivery_id: "bad-claim" }]));
  let sent = 0;
  await rejects(dispatchReminders(client, async () => { sent++; }), /Invalid email reminder claims/);
  equal(sent, 0);
});
