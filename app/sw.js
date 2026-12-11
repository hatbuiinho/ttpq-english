/* Service worker: chạy offline */
const SHELL = "shell-v3";
const AUDIO = "audio-v1";
const SHELL_FILES = ["./", "index.html", "styles.css", "app.js", "data.js", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== SHELL && k !== AUDIO).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.includes("/audio/")) {
    // âm thanh: ưu tiên bộ nhớ đệm, chưa có thì tải rồi lưu lại
    e.respondWith(caches.open(AUDIO).then(async c => {
      const key = "audio/" + url.pathname.split("/").pop();
      const hit = await c.match(key);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok && res.status === 200) c.put(key, res.clone());
      return res;
    }));
    return;
  }
  // khung app: có mạng thì lấy bản mới nhất (tối đa chờ 3 giây), mất mạng thì dùng bản đã lưu
  e.respondWith(caches.open(SHELL).then(async c => {
    const key = req.mode === "navigate" ? "index.html" : req;
    const hit = await c.match(key, { ignoreSearch: true });
    const net = fetch(req, { cache: "no-cache" }).then(res => { if (res.ok) c.put(key, res.clone()); return res; });
    if (!hit) return net;
    const timeout = new Promise(r => setTimeout(() => r(hit), 3000));
    return Promise.race([net.catch(() => hit), timeout]);
  }));
});
