/* 一建通信刷题器 · 离线缓存（加密题库版） */
const CACHE = "yjt-tongxin-v29";
const ASSET = "yjt-assets-v1";
const CORE = ["index.html", "manifest.webmanifest", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "revoked.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks
    .filter(k => (k.indexOf("yjt-tongxin-") === 0 && k !== CACHE) || (k.indexOf("yjt-assets-") === 0 && k !== ASSET))
    .map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* 资产（图片/题库）：先用缓存，后台静默更新，下次打开生效 */
function assetFirst(req){
  return caches.open(ASSET).then(c => c.match(req).then(hit => {
    const net = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
}
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.indexOf("/api/") >= 0) return;

  if (url.pathname.endsWith("bank.enc")) { e.respondWith(assetFirst(req)); return; }
  if (url.pathname.indexOf("/figures/") >= 0) { e.respondWith(assetFirst(req)); return; }

  /* 页面（导航请求）走“网络优先、4 秒超时回退缓存”，避免手机上一直用旧页面 */
  if (req.mode === "navigate" || url.pathname === "/" || url.pathname.endsWith("index.html")) {
    e.respondWith(new Promise(resolve => {
      let done = false;
      const fallback = () => {
        if (done) return; done = true;
        caches.match(req).then(r => r || caches.match("index.html")).then(r => resolve(r || new Response("离线且无缓存", { status: 503 })));
      };
      const timer = setTimeout(fallback, 4000);
      fetch(req, { cache: "no-store" }).then(res => {
        if (done) return;
        done = true; clearTimeout(timer);
        if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
        resolve(res);
      }).catch(() => { clearTimeout(timer); fallback(); });
    }));
    return;
  }
  e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
    if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
    return res;
  })));
});
