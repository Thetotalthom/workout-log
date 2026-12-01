// Offline support: keep a copy of the app and every workout so it works with no signal at the gym.
const CACHE = "workoutlog-v4";
const CORE = ["./", "index.html", "manifest.webmanifest", "icon.svg", "icon-180.png", "icon-512.png", "config.js", "sync.js", "workouts/index.json"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(CORE);
    try {
      const ix = await (await fetch("workouts/index.json")).json();
      await c.addAll(ix.workouts.map(w => "workouts/" + w.id + ".json"));
    } catch (err) {}
  }).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Network first, fall back to the saved copy.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  // Only cache this site and its fonts. Never touch Google sign-in or Sheets traffic.
  if (url.origin !== self.location.origin && !/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return;
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok || res.type === "opaque") { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, {ignoreSearch: e.request.mode === "navigate"}))
  );
});
