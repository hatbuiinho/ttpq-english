/* Service worker: chạy offline */
const SHELL = "shell-v27"; // đổi số này mỗi lần cập nhật app để máy người học tự lấy bản mới
const AUDIO = "audio-v1";
const SHELL_FILES = ["./", "index.html", "styles.css", "app.js", "data.js", "khoa-kinh.js", "audio-v2.js", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];

// Trả về một đoạn của file (HTTP 206) theo header Range, như máy chủ thật
async function rangeResponse(res, range) {
  const buf = await res.arrayBuffer();
  const size = buf.byteLength;
  const type = res.headers.get("Content-Type") || "audio/mpeg";
  const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!m || (m[1] === "" && m[2] === "")) {
    return new Response(buf, { status: 200, headers: { "Content-Type": type, "Content-Length": String(size), "Accept-Ranges": "bytes" } });
  }
  let start, end;
  if (m[1] === "") { start = Math.max(0, size - Number(m[2])); end = size - 1; } // dạng bytes=-500
  else { start = Number(m[1]); end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1); }
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  }
  return new Response(buf.slice(start, end + 1), {
    status: 206, statusText: "Partial Content",
    headers: { "Content-Type": type, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1), "Accept-Ranges": "bytes" },
  });
}

self.addEventListener("install", e => {
  // cache: "reload" để lấy bản mới từ máy chủ, không lấy lại bản cũ trong bộ nhớ đệm của trình duyệt
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES.map(u => new Request(u, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    const old = keys.filter(k => k !== SHELL && k !== AUDIO);
    const upgraded = old.some(k => k.startsWith("shell-")); // máy đang chạy bản app cũ
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    // tải lại các trang đang mở để dùng ngay bản mới (kể cả trang đang chạy app.js cũ)
    if (upgraded) for (const c of await self.clients.matchAll({ type: "window" })) c.navigate(c.url).catch(() => {});
  })());
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.includes("/audio/")) {
    // âm thanh: ưu tiên bộ nhớ đệm; chưa có thì tải NGUYÊN file (bỏ Range) rồi lưu lại.
    // Safari trên iPhone/iPad xin từng đoạn (Range: bytes=...), nên cắt đúng đoạn và trả mã 206.
    e.respondWith((async () => {
      const c = await caches.open(AUDIO);
      const key = "audio/" + url.pathname.split("/").pop();
      let res = await c.match(key);
      if (!res) {
        res = await fetch(new URL(key, self.registration.scope).href, { credentials: "same-origin" });
        if (res.status === 200) await c.put(key, res.clone());
      }
      const range = req.headers.get("range");
      return range && res.status === 200 ? rangeResponse(res, range) : res;
    })());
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
