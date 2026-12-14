import { createClient } from "@supabase/supabase-js";
import { deliveryEnabled, dispatchReminders, sendReminder, validReminderSignature } from "./dispatch";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  if (!deliveryEnabled(process.env.VERCEL_ENV, process.env.EMAIL_REMINDERS_ENABLED)) {
    return Response.json({ error: "Email delivery is disabled." }, { status: 404 });
  }

  const secret = process.env.EMAIL_REMINDER_CRON_SECRET;
  if (!secret || !validReminderSignature(request.headers, secret)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_REMINDER_FROM;
  let appUrl: URL | null;
  try {
    appUrl = new URL(process.env.EMAIL_REMINDER_APP_URL ?? "");
  } catch {
    appUrl = null;
  }
  if (!supabaseUrl || !serviceKey || !apiKey || !from || appUrl?.protocol !== "https:") {
    return Response.json({ error: "Email delivery is not configured." }, { status: 503 });
  }

  try {
    const client = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const result = await dispatchReminders(client, (email, deliveryId) => sendReminder(email, deliveryId, { apiKey, from, appUrl }));
    if (result.retry) console.warn("[First Arc] Email reminders awaiting retry", { count: result.retry });
    return Response.json(result);
  } catch {
    console.error("[First Arc] Could not claim email reminders");
    return Response.json({ error: "Could not run email reminders." }, { status: 503 });
  }
}
