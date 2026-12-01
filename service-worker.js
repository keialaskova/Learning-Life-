/* LifeLog service worker: same-origin only, small critical shell, safe offline fallback. */
const CACHE = "lifelog-display-v11-home-gif-preserve-loader";
const CORE = ['./', './index.html', './supabase-auth.js', './supabase-auth.css', './shared-money-sync.js', './manifest.webmanifest', './assets/bubu-home-poster.jpg', './assets/bubu-home-transparent.gif', './assets/bubu-empty.mp4', './assets/bubu-loading.mp4', './assets/bubu-home.mp4', './assets/bubu-home-alpha.webm', './assets/bubu-empty-alpha.webm', './assets/bubu-loading-alpha.webm', './assets/bubu-dudu/stickers/46_note_journal_white.png', './assets/bubu-dudu/stickers/26_task_todo_brown.png', './assets/bubu-dudu/stickers/32_study_brown.png', './assets/bubu-dudu/stickers/04_wake_up_white.png', './assets/bubu-dudu/stickers/31_study_white.png', './assets/bubu-dudu/stickers/52_daily_log_white.png', './assets/bubu-dudu/stickers/37_shopping_white.png', './assets/bubu-dudu/stickers/17_cash_out_brown.png', './assets/bubu-dudu/stickers/51_goal_plan_both.png', './assets/bubu-dudu/stickers/39_shopping_both.png', './assets/bubu-dudu/stickers/01_sleep_rest_white.png', './assets/bubu-dudu/stickers/35_exercise_brown.png', './assets/bubu-dudu/stickers/38_shopping_brown.png', './assets/bubu-dudu/stickers/22_income_white.png', './assets/bubu-dudu/stickers/43_leisure_white.png', './assets/bubu-dudu/stickers/14_cash_in_brown.png', './assets/bubu-dudu/stickers/21_expense_both.png', './assets/bubu-dudu/stickers/53_daily_log_brown.png', './assets/bubu-dudu/stickers/05_wake_up_brown.png', './assets/bubu-dudu/stickers/11_travel_ride_brown.png', './assets/bubu-dudu/stickers/12_travel_ride_both.png', './assets/bubu-dudu/stickers/02_sleep_rest_brown.png', './assets/bubu-dudu/stickers/45_leisure_both.png', './assets/bubu-dudu/stickers/47_note_journal_brown.png', './assets/bubu-dudu/stickers/13_cash_in_white.png', './assets/bubu-dudu/stickers/15_cash_in_both.png', './assets/bubu-dudu/stickers/27_task_todo_both.png', './assets/bubu-dudu/stickers/30_work_job_both.png', './assets/bubu-dudu/stickers/06_wake_up_both.png', './assets/bubu-dudu/stickers/10_travel_ride_white.png', './assets/bubu-dudu/stickers/16_cash_out_white.png', './assets/bubu-dudu/stickers/09_meal_eat_both.png', './assets/bubu-dudu/stickers/34_exercise_white.png', './assets/bubu-dudu/stickers/40_health_meds_white.png', './assets/bubu-dudu/stickers/19_expense_white.png', './assets/bubu-dudu/stickers/07_meal_eat_white.png', './assets/bubu-dudu/stickers/25_task_todo_white.png', './assets/bubu-dudu/stickers/49_goal_plan_white.png', './assets/bubu-dudu/stickers/29_work_job_brown.png', './assets/bubu-dudu/stickers/23_income_brown.png', './assets/bubu-dudu/stickers/03_sleep_rest_both.png', './assets/bubu-dudu/stickers/36_exercise_both.png', './assets/bubu-dudu/stickers/18_cash_out_both.png', './assets/bubu-dudu/stickers/33_study_both.png', './assets/bubu-dudu/stickers/50_goal_plan_brown.png', './assets/bubu-dudu/stickers/20_expense_brown.png', './assets/bubu-dudu/stickers/44_leisure_brown.png', './assets/bubu-dudu/stickers/48_note_journal_both.png', './assets/bubu-dudu/stickers/24_income_both.png', './assets/bubu-dudu/stickers/54_daily_log_both.png', './assets/bubu-dudu/stickers/08_meal_eat_brown.png', './assets/bubu-dudu/stickers/42_health_meds_both.png', './assets/bubu-dudu/stickers/41_health_meds_brown.png', './assets/bubu-dudu/stickers/28_work_job_white.png', './assets/bubu-dudu/stickers/24_income_both.png', './assets/bubu-dudu/stickers/52_daily_log_white.png', './assets/bubu-dudu/stickers/51_goal_plan_both.png', './assets/bubu-dudu/stickers/45_leisure_both.png', './assets/bubu-dudu/stickers/54_daily_log_both.png'];
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE);
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('lifelog-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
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
          const cache = await caches.open(CACHE);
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
        const cache = await caches.open(CACHE);
        await cache.put(req, response.clone());
      }
      return response;
    } catch (err) {
      return Response.error();
    }
  })());
});
