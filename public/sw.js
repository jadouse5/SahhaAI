// SahhaAI service worker — makes the app fully usable offline.
// Strategy: cache the app shell; model weights are cached by the browser's
// Cache Storage via transformers.js. After the first online load, the whole
// app + models run with the network OFF (desert / power-cut / no-SIM clinics).
const CACHE = "sahha-v1";
const SHELL = ["/", "/manifest.json"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET") return;
  // Never cache Next.js build chunks — their hashes change on every build and
  // a stale cached chunk causes ChunkLoadError. Let them go straight to network.
  if (new URL(request.url).pathname.startsWith("/_next/")) return;
  // Cache-first for everything; fall back to network, then cache the result.
  e.respondWith(
    caches.match(request).then(
      (hit) =>
        hit ||
        fetch(request)
          .then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
            return res;
          })
          .catch(() => hit)
    )
  );
});
