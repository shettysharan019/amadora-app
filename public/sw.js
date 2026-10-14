/* Amadora service worker.
 *
 * Offline: every screen is the same static shell filled from the phone's own database, so the
 * shell and its scripts are cached and the app opens and runs a workout with no connection.
 * - Pages: network first (a deploy shows up on the next open), cached copy when offline.
 * - /_next/static, icons: cache first; their names change with every build.
 * - /api: never cached — sign-in, backup and push must be live.
 * Push: shows the daily reminder; a tap opens Today.
 */

const VERSION = "amadora-v1";
const SHELL = ["/today", "/history", "/progress", "/exercises", "/workout", "/settings", "/welcome", "/session", "/exercise", "/log"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(new Request(url, { cache: "reload" })))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) caches.open(VERSION).then((c) => c.put(req, res.clone()));
            return res;
          }),
      ),
    );
    return;
  }

  if (req.mode === "navigate" || req.headers.get("RSC") || url.searchParams.has("_rsc")) {
    // Query strings (?id=…) render the same shell; cache by path alone.
    const key = new Request(url.origin + url.pathname, { headers: req.headers });
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && req.mode === "navigate") caches.open(VERSION).then((c) => c.put(key, res.clone()));
          return res;
        })
        .catch(() => caches.match(key, { ignoreVary: true }).then((hit) => hit || caches.match("/today", { ignoreVary: true }))),
    );
  }
});

self.addEventListener("push", (event) => {
  if (!event.data) return;
  let data;
  try {
    data = event.data.json();
  } catch {
    data = { title: "Amadora", body: event.data.text() };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Amadora", {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      tag: data.tag,
      data: { url: data.url || "/today" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/today", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const win of windows) {
        if (win.url.startsWith(self.location.origin) && "focus" in win) {
          win.navigate(target);
          return win.focus();
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
