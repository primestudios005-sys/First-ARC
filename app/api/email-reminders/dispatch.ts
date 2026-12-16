import { createHmac, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

type Reminder = { delivery_id: string; token: string };

function isReminder(value: unknown): value is Reminder {
  return !!value && typeof value === "object"
    && "delivery_id" in value && typeof value.delivery_id === "string"
    && "token" in value && typeof value.token === "string";
}

export function deliveryEnabled(environment: string | undefined, enabled: string | undefined) {
  return environment === "production" && enabled === "true";
}

export function validReminderSignature(headers: Headers, secret: string, now = Date.now()) {
  const timestamp = headers.get("x-reminder-timestamp");
  const signature = headers.get("x-reminder-signature");
  if (!timestamp || !/^\d{10,12}$/.test(timestamp) || !signature || !/^[a-f\d]{64}$/.test(signature)) return false;
  if (Math.abs(Math.floor(now / 1000) - Number(timestamp)) > 300) return false;

  const expected = createHmac("sha256", secret).update(`first-arc-email-reminders:${timestamp}`).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}

export async function sendReminder(
  email: string,
  deliveryId: string,
  config: { apiKey: string; from: string; appUrl: URL },
  request: typeof fetch = fetch,
) {
  const today = new URL("/today", config.appUrl);
  const preferences = new URL("/settings#email-reminders", config.appUrl);
  const response = await request("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `first-arc-reminder/${deliveryId}`,
    },
    body: JSON.stringify({
      from: config.from,
      to: [email],
      subject: "Your First Arc reminder",
      text: `Take a moment to look at your plan and check in when you’re ready.\n\nOpen Today: ${today}\n\nChange or turn off email reminders: ${preferences}`,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Email provider returned ${response.status}.`);
}

export async function dispatchReminders(
  client: SupabaseClient,
  send: (email: string, deliveryId: string) => Promise<void>,
  pause = () => new Promise<void>((resolve) => setTimeout(resolve, 600)),
) {
  const { data, error } = await client.rpc("claim_email_reminders");
  if (error) throw error;
  if (!Array.isArray(data) || !data.every(isReminder)) throw new Error("Invalid email reminder claims.");
  const result = { sent: 0, skipped: 0, retry: 0 };
  let attempted = false;

  for (const { delivery_id, token } of data) {
    const args = { p_delivery_id: delivery_id, p_token: token };
    try {
      if (attempted) await pause();
      const recipient = await client.rpc("email_reminder_recipient", args);
      if (recipient.error) throw recipient.error;
      if (typeof recipient.data !== "string" || !recipient.data) {
        result.skipped++;
        continue;
      }

      attempted = true;
      await send(recipient.data, delivery_id);
      const finished = await client.rpc("finish_email_reminder", args);
      if (finished.error || finished.data !== true) throw new Error("Could not record reminder delivery.");
      result.sent++;
    } catch {
      // The lease expires so a later run can retry. The provider key is stable across attempts.
      result.retry++;
    }
  }
  return result;
}
