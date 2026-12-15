import { deepEqual, equal, match } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { appColors, appManifest, appleTouchIcon } from "../app/pwa/config.ts";

const root = new URL("../public/", import.meta.url);

function pngSize(path) {
  const icon = readFileSync(new URL(path.slice(1), root));
  equal(icon.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  return [icon.readUInt32BE(16), icon.readUInt32BE(20)];
}

test("manifest opens Today in a full-screen First Arc app with the shared theme", () => {
  equal(appManifest.name, "First Arc");
  equal(appManifest.short_name, "First Arc");
  equal(appManifest.start_url, "/today");
  equal(appManifest.scope, "/");
  equal(appManifest.display, "fullscreen");
  equal(appManifest.theme_color, appColors.light.theme);
  equal(appManifest.background_color, appColors.light.background);
});

test("declares real PNGs for standard, maskable, and Apple icons", () => {
  deepEqual(appManifest.icons.map(({ sizes, purpose }) => [sizes, purpose]), [
    ["192x192", "any"], ["512x512", "any"], ["512x512", "maskable"],
  ]);
  for (const { src, sizes, type } of appManifest.icons) {
    equal(type, "image/png");
    deepEqual(pngSize(src), sizes.split("x").map(Number));
  }
  deepEqual(pngSize(appleTouchIcon), [180, 180]);
  deepEqual(pngSize("/icons/favicon.png"), [32, 32]);
});

test("dark manifest keeps the same install identity and artwork", () => {
  const dark = JSON.parse(readFileSync(new URL("manifest-dark.webmanifest", root), "utf8"));
  deepEqual(dark, { ...appManifest, theme_color: appColors.dark.theme, background_color: appColors.dark.background });
});

function worker(fetch) {
  const handlers = new Map();
  runInNewContext(readFileSync(new URL("sw.js", root), "utf8"), {
    self: { location: { origin: "https://first-arc.test" }, addEventListener: (kind, handler) => handlers.set(kind, handler) },
    fetch, URL, Response,
    caches: new Proxy({}, { get() { throw new Error("The service worker must never use Cache Storage."); } }),
  });
  return (partial) => {
    let response;
    handlers.get("fetch")({
      request: { method: "GET", mode: "navigate", url: "https://first-arc.test/today", ...partial },
      respondWith: (result) => { response = result; },
    });
    return response;
  };
}

test("worker never handles API, auth, fetch requests, or outbound writes", () => {
  const handle = worker(() => { throw new Error("Unexpected intercepted request."); });
  for (const partial of [
    { url: "https://first-arc.test/api/email-reminders" },
    { url: "https://first-arc.test/api" },
    { url: "https://first-arc.test/goals", mode: "cors" },
    { url: "https://database.test/auth/v1/token" },
    { method: "POST" },
  ]) equal(handle(partial), undefined);
});

test("worker returns network pages unchanged and only shows a non-cacheable offline fallback on failure", async () => {
  const live = new Response("Live page");
  equal(await worker(async (_request, options) => {
    equal(options.cache, "no-store");
    return live;
  })({}), live);
  const offline = await worker(async () => { throw new Error("Offline"); })({});
  equal(offline.headers.get("cache-control"), "no-store");
  match(await offline.text(), /You’re offline/);
});
