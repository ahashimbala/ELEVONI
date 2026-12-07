self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data?.text?.() || "You have an Elevoni review update." }; }
  event.waitUntil(self.registration.showNotification(typeof data.title === "string" ? data.title : "Elevoni admin update", {
    body: typeof data.body === "string" ? data.body : "There is a new vendor or listing update.",
    icon: "/favicon.png",
    tag: typeof data.tag === "string" ? data.tag : "elevoni-admin-update",
    data: { url: typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/vendors" },
    renotify: false
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/vendors", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) { if ("focus" in client) { await client.focus(); if ("navigate" in client) await client.navigate(target); return; } }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});
