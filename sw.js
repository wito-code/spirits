"use strict";

const CACHE_NAME = "spirits-shell-v22";
const APP_SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./manifest.json",
  "./fonts/eb-garamond-latin.woff2",
  "./fonts/newsreader-latin.woff2",
  "./vendor/supabase-js-2.121.0.min.js",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-192-maskable.png",
  "./icon-512-maskable.png",
  "./apple-touch-icon.png",
  "./favicon.png",
  "./favicon.ico"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith("spirits-shell-") && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    await Promise.allSettled(clients.map((client) => {
      if (typeof client.navigate !== "function") return undefined;
      return Promise.resolve(client.navigate(client.url)).catch(() => undefined);
    }));
  })());
});

async function cachedThenRefresh(request, event) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request, { ignoreSearch: request.mode === "navigate" });
  const refresh = fetch(request).then(async (response) => {
    if (response.ok && response.type === "basic") {
      await cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  });
  if (cached) {
    // Serve the cached shell immediately and refresh it in the background for the next launch.
    event.waitUntil(refresh.then(() => undefined, () => undefined));
    return cached;
  }
  try {
    return await refresh;
  } catch {
    if (request.mode === "navigate") {
      const shell = await cache.match("./index.html");
      if (shell) return shell;
    }
    throw new Error(`Offline resource unavailable: ${request.url}`);
  }
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;
  // Stale-while-revalidate for every same-origin asset: launch from cache, refresh for next time.
  event.respondWith(cachedThenRefresh(event.request, event));
});
