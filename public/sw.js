/* The worker never writes to Cache Storage. Only failed page navigations get a fallback. */
const offline = `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>You’re offline | First Arc</title>
<main style="max-width:32rem;margin:4rem auto;padding:0 1.25rem;font:1rem system-ui;color:CanvasText">
<h1>You’re offline</h1>
<p>Reconnect to the internet, then reload to use First Arc.</p>
<p><a href="/today">Try again</a></p>
</main></html>`;

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || request.mode !== "navigate" ||
    url.origin !== self.location.origin || url.pathname === "/api" || url.pathname.startsWith("/api/")) return;

  event.respondWith(fetch(request, { cache: "no-store" }).catch(() => new Response(offline, {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  })));
});
