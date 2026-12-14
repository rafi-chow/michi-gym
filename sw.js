const CACHE = "michi-gym-v10";
const ASSETS = [
  ".", "index.html", "app.js", "logic.js", "styles.css",
  "routine-kriti.json", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png",
  "assets/michi-press-down.webp", "assets/michi-press-up.webp",
  "assets/michi-rest-butterfly.webp",
  "assets/michi-done.webp", "assets/smith.webp", "assets/dumbbell-bench.webp",
  "assets/hip-abduction.webp", "assets/lat-pulldown.webp", "assets/cable-station.webp",
  "assets/split-squat-bench.webp", "assets/leg-curl.webp", "assets/chest-press.webp",
  "assets/pec-deck.webp", "assets/leg-press.webp", "assets/seated-row.webp",
  "assets/captains-chair.webp", "assets/bicep-curl-machine.webp",
  "assets/ab-crunch-machine.webp", "assets/smith-split-squat.webp",
  "assets/tricep-extension-machine.webp",
  "assets/onboarding-narration.mp3",
  "assets/assisted-pullup-machine.webp", "assets/lateral-raise-machine.webp",
  "assets/shoulder-press-machine.webp"
];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(
      (hit) => hit || fetch(e.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
    )
  );
});
