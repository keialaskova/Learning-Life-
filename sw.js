/* Learning Life service worker: isolated cache + fresh code on every online update. */
const CACHE_NAME = "learning-life-offline-auth-v29-20261209";
const LEGACY_PREFIXES = ["learning-life-", "learninglife-", "working-life-"];
const APP_SHELL = ["./", "./index.html", "./offline-auth-bootstrap.js?v=20261209-offline-auth-v2", "./supabase-auth.css", "./manifest.webmanifest", "./assets/bubu-dudu-beach.jpg", "./assets/video/bubu-dudu-cooking.mp4", "./assets/video/greeting-bears-transparent.webp", "./assets/video/header-bears-transparent.webp", "./assets/video/header-bears-animation.mp4", "./assets/video/greeting-bears-animation.mp4", "./assets/stickers/04_dudu_piggy_bank.png", "./assets/stickers/15_sand_shell_and_star.png", "./assets/stickers/10_clouds.png", "./assets/stickers/07_bears_cooking.png", "./assets/stickers/01_bubu_dudu_hug.png", "./assets/stickers/09_target.png", "./assets/stickers/06_dudu_sleeping.png", "./assets/stickers/11_hearts.png", "./assets/stickers/02_beach_hat_bears.png", "./assets/stickers/03_bubu_reading.png", "./assets/stickers/16_palm_tree_island.png", "./assets/stickers/13_beach_plants_and_stones.png", "./assets/stickers/14_ocean_wave.png", "./assets/stickers/05_beach_travel_bears.png", "./assets/stickers/08_bears_sandcastle.png", "./assets/stickers/12_starfish_and_shell.png", "./assets/Icons/icon-512.png", "./assets/Icons/icon-192.png", "./styles.css?v=20261208-phase2-theme-responsive-v16", "./app.js?v=20261208-phase2-preferences-v18", "./supabase-auth.js?v=20261205-password-recovery-v18", "./shared-money-sync.js?v=20261208-local-date-v13", "./shared-app-data-sync.js?v=20261208-reset-scope-v16", "./shared-task-sync.js?v=20261209-offline-auth-v2", "./shared-wallet-sync.js?v=20261205-chat-v12", "./shared-work-sessions-sync.js?v=20261208-validation-v1", "./level-up.js?v=20261205-levelup-v13", "./support-chat.js?v=20261205-levelup-v14"];
const FRESH_FILES = /\/(?:index\.html|styles\.css|app\.js|supabase-auth\.js|shared-money-sync\.js|shared-app-data-sync\.js|shared-task-sync\.js|shared-wallet-sync\.js|shared-work-sessions-sync\.js|support-chat\.js|level-up\.js|offline-auth-bootstrap\.js)$/i;

self.addEventListener("install", event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE_NAME);
  await Promise.all(APP_SHELL.map(async path => {
    try {
      const url = new URL(path, self.registration.scope);
      const response = await fetch(url.href, { cache: "no-store" });
      if (response && response.ok) await cache.put(url.href, response.clone());
    } catch (error) { /* A missing optional illustration must not block the app update. */ }
  }));
  await self.skipWaiting();
})()));

self.addEventListener("activate", event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(name => name !== CACHE_NAME && LEGACY_PREFIXES.some(prefix => name.startsWith(prefix))).map(name => caches.delete(name)));
  await self.clients.claim();
})()));

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const isFreshFile = FRESH_FILES.test(url.pathname) || request.mode === "navigate";
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (isFreshFile) {
      try {
        const response = await fetch(request, { cache: "no-store" });
        if (response && response.ok) await cache.put(request, response.clone());
        return response;
      } catch (error) {
        return (await cache.match(request)) || Response.error();
      }
    }
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok) await cache.put(request, response.clone());
      return response;
    } catch (error) {
      return Response.error();
    }
  })());
});
