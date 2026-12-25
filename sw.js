const VERSION="skyline-16c071dbbd5e24",FILES=["./app-192.png","./app-512.png","./index.html","./manifest.webmanifest","./icons/cloud.svg","./icons/moon.svg","./icons/partly-cloudy.svg","./icons/rain.svg","./icons/snow.svg","./icons/storm.svg","./icons/sun.svg","./sky-assets/charts-ZrluNxgE.js","./sky-assets/index-63pOZIxK.js","./sky-assets/index-CjRy9e50.css","./sky-assets/motion-N3tEHH1a.js","./sky-assets/Radar-CIGW-MKW.css","./sky-assets/Radar-D_mo6H8f.js","./sky-assets/react-CgAsef98.js"];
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
