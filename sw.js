/* Working Life service worker: same-origin cache with safe network-first navigation. */
const CACHE_NAME = "learning-life-iphone-icon-v9";
const APP_SHELL = ['./', './index.html', './styles.css', './app.js', './supabase-auth.js', './supabase-auth.css', './shared-money-sync.js', './manifest.webmanifest', './assets/bubu-dudu-beach.jpg', './assets/video/bubu-dudu-cooking.mp4', './assets/video/greeting-bears-transparent.webp', './assets/video/header-bears-transparent.webp', './assets/video/header-bears-animation.mp4', './assets/video/greeting-bears-animation.mp4', './assets/stickers/04_dudu_piggy_bank.png', './assets/stickers/15_sand_shell_and_star.png', './assets/stickers/10_clouds.png', './assets/stickers/07_bears_cooking.png', './assets/stickers/01_bubu_dudu_hug.png', './assets/stickers/09_target.png', './assets/stickers/06_dudu_sleeping.png', './assets/stickers/11_hearts.png', './assets/stickers/02_beach_hat_bears.png', './assets/stickers/03_bubu_reading.png', './assets/stickers/16_palm_tree_island.png', './assets/stickers/13_beach_plants_and_stones.png', './assets/stickers/14_ocean_wave.png', './assets/stickers/05_beach_travel_bears.png', './assets/stickers/08_bears_sandcastle.png', './assets/stickers/12_starfish_and_shell.png', './assets/Icons/icon-512.png', './assets/Icons/icon-192.png', './apple-touch-icon.png', './apple-touch-icon-180.png'];
self.addEventListener("install", event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(APP_SHELL);
  await self.skipWaiting();
})()));
self.addEventListener("activate", event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith('learning-life-') && k !== CACHE_NAME).map(k => caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(req);
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put("./index.html", response.clone());
        }
        return response;
      } catch (err) {
        return (await caches.match("./index.html")) || Response.error();
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const cached = await caches.match(req);
    if (cached) return cached;
    try {
      const response = await fetch(req);
      if (response && response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(req, response.clone());
      }
      return response;
    } catch (err) {
      return Response.error();
    }
  })());
});
