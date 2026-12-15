import { deepEqual, equal, rejects } from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { loadAccountSettings, saveAccountSettings, exportAccount, deleteAccount } from "../app/settings/account-data.ts";

function client(fetch) {
  return createClient("https://first-arc.test", "fixture", {
    global: { fetch }, auth: { persistSession: false, autoRefreshToken: false },
  });
}

test("loads and writes the signed-in user's profile", async () => {
  const api = client(async (input, options) => {
    const url = new URL(input);
    equal(url.pathname, "/rest/v1/account_settings");
    if (options.method === "GET") {
      equal(url.searchParams.get("user_id"), "eq.owner");
      return Response.json([]);
    }
    equal(url.searchParams.get("on_conflict"), "user_id");
    deepEqual(JSON.parse(options.body), { user_id: "owner", display_name: "Alex", time_zone: "Africa/Lagos" });
    return Response.json({ display_name: "Alex", time_zone: "Africa/Lagos" });
  });
  equal(await loadAccountSettings(api, "owner", new AbortController().signal), null);
  deepEqual(await saveAccountSettings(api, "owner", { display_name: " Alex ", time_zone: "Africa/Lagos" }),
    { display_name: "Alex", time_zone: "Africa/Lagos" });
});

test("never downloads an export for a different account", async () => {
  const api = client(async () => Response.json({ user_id: "owner", goals: [] }));
  deepEqual(await exportAccount(api, "owner"), { user_id: "owner", goals: [] });
  await rejects(exportAccount(api, "different"), /Account changed/);
});

test("deletion binds the confirmation to the expected account", async () => {
  const api = client(async (input, options) => {
    equal(new URL(input).pathname, "/rest/v1/rpc/delete_first_arc_account");
    deepEqual(JSON.parse(options.body), { p_expected_user: "owner", p_confirmation: "DELETE" });
    return Response.json(true);
  });
  await deleteAccount(api, "owner", "DELETE");
});
