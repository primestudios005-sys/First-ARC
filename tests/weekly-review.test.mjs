import { deepEqual, equal, match } from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { loadReview, saveReview } from "../app/week/reviews.ts";

const owner = "00000000-0000-4000-8000-000000000001";
const second = "00000000-0000-4000-8000-000000000002";
const monday = "2027-01-04";
const previousMonday = "2026-12-28";
const answers = { went_well: "Finished a draft", got_in_the_way: "", change_next_week: "Block focus time" };

function makeClient(fetch) {
  return createClient("https://first-arc.test", "test-fixture", {
    global: { fetch },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

test("reads the chosen Monday for the signed-in owner and treats a missing review as new", async () => {
  const client = makeClient(async (input) => {
    const url = new URL(input);
    equal(url.pathname, "/rest/v1/weekly_reviews");
    equal(url.searchParams.get("user_id"), `eq.${owner}`);
    equal(url.searchParams.get("select"), "went_well,got_in_the_way,change_next_week");
    const week = url.searchParams.get("week_start");
    if (week === `eq.${monday}`) return Response.json([answers]);
    equal(week, `eq.${previousMonday}`);
    return Response.json([]);
  });
  const signal = new AbortController().signal;
  deepEqual(await loadReview(client, owner, monday, signal), answers);
  equal(await loadReview(client, owner, previousMonday, signal), null);
});

test("saves and edits the same week with one owner-scoped upsert and trims answers", async () => {
  const saved = new Map();
  const client = makeClient(async (input, options) => {
    const url = new URL(input);
    equal(options.method, "POST");
    equal(url.searchParams.get("on_conflict"), "user_id,week_start");
    match(new Headers(options.headers).get("prefer"), /resolution=merge-duplicates/);
    const { user_id, week_start, ...body } = JSON.parse(options.body);
    saved.set(`${user_id}:${week_start}`, body);
    return Response.json(body, { status: 201 });
  });

  deepEqual(await saveReview(client, owner, monday, { ...answers, went_well: "  Finished a draft  " }), answers);
  const update = { ...answers, got_in_the_way: "Interrupted mornings" };
  deepEqual(await saveReview(client, owner, monday, update), update);
  await saveReview(client, owner, previousMonday, answers);
  await saveReview(client, second, monday, answers);
  equal(saved.size, 3);
  deepEqual(saved.get(`${owner}:${monday}`), update);
  deepEqual(saved.get(`${owner}:${previousMonday}`), answers);
  deepEqual(saved.get(`${second}:${monday}`), answers);
});
