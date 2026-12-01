/* Working Life service worker: independent app cache, offline media precache, and byte-range video support. */
const CACHE_PREFIX = "learning-life-";
const CACHE_NAME = "learning-life-media-v6";
const CORE = ["./", "./index.html", "./styles.css", "./app.js", "./stickers.html", "./supabase-auth.js", "./supabase-auth.css", "./shared-money-sync.js", "./manifest.webmanifest"];
const MEDIA_AND_IMAGE_ASSETS = [
  "./assets/.getkeep",
  "./assets/Icons/getkeep",
  "./assets/Icons/icon-192.png",
  "./assets/Icons/icon-512.png",
  "./assets/bubu-dudu-beach.jpg",
  "./assets/stickers/.getkeep",
  "./assets/stickers/01_bubu_dudu_hug.png",
  "./assets/stickers/02_beach_hat_bears.png",
  "./assets/stickers/03_bubu_reading.png",
  "./assets/stickers/04_dudu_piggy_bank.png",
  "./assets/stickers/05_beach_travel_bears.png",
  "./assets/stickers/06_dudu_sleeping.png",
  "./assets/stickers/07_bears_cooking.png",
  "./assets/stickers/08_bears_sandcastle.png",
  "./assets/stickers/09_target.png",
  "./assets/stickers/10_clouds.png",
  "./assets/stickers/11_hearts.png",
  "./assets/stickers/12_starfish_and_shell.png",
  "./assets/stickers/13_beach_plants_and_stones.png",
  "./assets/stickers/14_ocean_wave.png",
  "./assets/stickers/15_sand_shell_and_star.png",
  "./assets/stickers/16_palm_tree_island.png",
  "./assets/video/.getkeep",
  "./assets/video/bubu-dudu-cooking.mp4",
  "./assets/video/greeting-bears-animation.mp4",
  "./assets/video/greeting-bears-transparent.webp",
  "./assets/video/header-bears-animation.mp4",
  "./assets/video/header-bears-transparent.webp"
];

async function putFullResponse(cache, url) {
  try {
    const response = await fetch(url, { cache: "reload" });
    if (response && response.ok && response.status === 200) {
      await cache.put(url, response.clone());
    }
  } catch (error) {
    // Non-fatal: the app can still install; online requests will retry later.
  }
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE);
    await Promise.all(MEDIA_AND_IMAGE_ASSETS.map(url => putFullResponse(cache, url)));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    // CacheStorage is shared across GitHub Pages projects on the same origin.
    // Delete only older versions of THIS app, never the sibling app's cache.
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function cachedVideoResponse(cache, request, cached) {
  const range = request.headers.get("range");
  if (!range) return cached;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  if (!match) return new Response(null, { status: 416, headers: { "Accept-Ranges": "bytes" } });
  const bytes = await cached.arrayBuffer();
  const total = bytes.byteLength;
  let start = match[1] ? Number(match[1]) : null;
  let end = match[2] ? Number(match[2]) : null;
  if (start === null) {
    const suffixLength = end || 0;
    if (!suffixLength) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
    start = Math.max(0, total - suffixLength);
    end = total - 1;
  } else {
    if (end === null || end >= total) end = total - 1;
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= total || end < start) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
  }
  const headers = new Headers(cached.headers);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Content-Range", `bytes ${start}-${end}/${total}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(bytes.slice(start, end + 1), { status: 206, statusText: "Partial Content", headers });
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const pageUrl = new URL("./index.html", self.registration.scope).href;
          await cache.put(pageUrl, response.clone());
        }
        return response;
      } catch (error) {
        const pageUrl = new URL("./index.html", self.registration.scope).href;
        return (await cache.match(pageUrl)) || (await cache.match(new URL("./", self.registration.scope).href)) || Response.error();
      }
    })());
    return;
  }

  const assetRoot = new URL("./assets/", self.registration.scope).pathname;
  const isAsset = url.pathname.startsWith(assetRoot);
  const isVideo = /\.(mp4|webm|ogv)$/i.test(url.pathname);
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Use a clean GET key so Range headers do not create partial cache entries.
    const key = new Request(url.href, { method: "GET" });
    const cached = await cache.match(key, { ignoreSearch: true });
    if (cached) return isVideo ? cachedVideoResponse(cache, request, cached) : cached;

    try {
      const response = await fetch(request);
      // Only full 200 responses are safe to store as reusable media files.
      if (response && response.ok && response.status === 200 && !request.headers.has("range")) {
        await cache.put(key, response.clone());
      }
      return response;
    } catch (error) {
      return Response.error();
    }
  })());
});
