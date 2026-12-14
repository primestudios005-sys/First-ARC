import { deepEqual, equal, match, rejects } from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { describeTodayError, loadToday } from "../app/today/load-today.ts";

const owner = "00000000-0000-4000-8000-000000000001";
const goalId = "00000000-0000-4000-8000-000000000002";
const date = "2027-01-04";
const row = {
  id: "00000000-0000-4000-8000-000000000003", title: "Read", goal_id: goalId,
  type: "task", status: "active", start_date: date, due_date: date,
  end_date: null, repeat_mode: null, weekdays: null, times_per_week: null, watched: false,
};

function makeClient(fetch) {
  return createClient("https://first-arc.test", "test-fixture", {
    global: { fetch },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

test("Today reads activities even when PostgREST cannot embed the goal relationship", async () => {
  const client = makeClient(async (input) => {
    const url = new URL(input);
    equal(url.searchParams.get("user_id"), `eq.${owner}`);
    if (url.pathname.endsWith("/activities")) {
      const select = url.searchParams.get("select");
      if (select.includes("(")) {
        return Response.json({ code: "PGRST200", message: "Could not find a relationship in the schema cache" }, { status: 400 });
      }
      equal(url.searchParams.get("status"), "eq.active");
      equal(url.searchParams.get("start_date"), `lte.${date}`);
      match(select, /\bgoal_id\b/);
      return Response.json([row, { ...row, id: "standalone", goal_id: null }]);
    }
    match(url.pathname, /\/goals$/);
    equal(url.searchParams.get("id"), `in.(${goalId})`);
    return Response.json([{ id: goalId, title: "Learn" }]);
  });

  const result = await loadToday(client, owner, date, new AbortController().signal);
  deepEqual(result.activities.map((activity) => activity.goalTitle), ["Learn", null]);
  equal(result.goalError, undefined);
});

test("Today keeps the activity list when a goal lookup fails", async () => {
  const client = makeClient(async (input) => new URL(input).pathname.endsWith("/activities")
    ? Response.json([row])
    : Response.json({ code: "42501", message: "permission denied for table goals" }, { status: 403 }));
  const result = await loadToday(client, owner, date, new AbortController().signal);
  equal(result.activities[0].title, row.title);
  equal(result.activities[0].goalTitle, null);
  equal(result.goalError.code, "42501");
});

test("Today forwards the real activity error and formats a safe diagnostic", async () => {
  const body = { code: "42501", message: "permission denied for table activities at https://example.test/?apikey=secret" };
  const client = makeClient(async () => Response.json(body, { status: 403 }));
  await rejects(loadToday(client, owner, date, new AbortController().signal), (error) => {
    deepEqual(describeTodayError(error, "activities"), {
      resource: "activities", code: "42501",
      message: "permission denied for table activities at [URL redacted]",
      reason: "Access was denied. Sign out and sign in again.",
    });
    return true;
  });
});

test("a 404 for the plain Activities table identifies a database setup problem", async () => {
  const client = makeClient(async () => Response.json({
    code: "PGRST205", message: "Could not find the table 'public.activities' in the schema cache",
  }, { status: 404 }));
  await rejects(loadToday(client, owner, date, new AbortController().signal), (error) => {
    const diagnostic = describeTodayError(error, "activities");
    equal(diagnostic.code, "PGRST205");
    match(diagnostic.reason, /cannot find the Activities table/);
    match(diagnostic.reason, /migration/);
    return true;
  });
});
