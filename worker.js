self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(VERSION)
      .then((c) => c.addAll(FILES))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("skyline-") && k !== VERSION)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (
    e.request.method !== "GET" ||
    !url.href.startsWith(self.registration.scope)
  )
    return;
  const root = new URL("index.html", self.registration.scope).href;
  if (e.request.mode === "navigate") {
    e.respondWith(
      fetch(e.request).catch(async () =>
        (await caches.open(VERSION)).match(root),
      ),
    );
    return;
  }
  if (FILES.some((f) => new URL(f, self.registration.scope).href === url.href))
    e.respondWith(
      caches
        .open(VERSION)
        .then(async (c) => (await c.match(e.request)) || fetch(e.request)),
    );
});
