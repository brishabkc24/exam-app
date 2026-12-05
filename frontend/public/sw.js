// The service worker. It makes the site installable and keeps its shell for a
// weak connection, so an installed app opens to its own "no connection" note
// rather than a browser error page.
//
// The API always goes to the network. Hashed build files under /assets/ never
// change, so they are served from the cache once seen. Everything else is
// fetched fresh, with the cache as the fallback, so a new deploy takes effect
// at the next load.

const VERSION = "exam-shell-v1";
const SHELL = ["/", "/manifest.webmanifest", "/favicon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, "/")); // every page is the same shell
  } else if (url.pathname.startsWith("/assets/")) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(networkFirst(request));
  }
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(VERSION);
    cache.put(request, response.clone());
  }
  return response;
}

async function networkFirst(request, shellKey) {
  const cache = await caches.open(VERSION);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(shellKey ?? request, response.clone());
    return response;
  } catch (error) {
    const cached = (await cache.match(request)) ?? (shellKey ? await cache.match(shellKey) : undefined);
    if (cached) return cached;
    throw error;
  }
}
