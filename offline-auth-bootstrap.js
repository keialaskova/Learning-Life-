/* Offline-first account startup for Learning Life and LifeLog.
   Cloud authentication is attempted only during online startup. Offline mode
   unlocks only a previously saved, app-specific Supabase identity and never fabricates
   a cloud session or runs cloud writes. */
(() => {
  'use strict';
  const current = document.currentScript;
  const appId = current?.dataset.app === 'lifelog' ? 'lifelog' : 'working-life';
  const appName = appId === 'lifelog' ? 'LifeLog' : 'Learning Life';
  const storageKey = appId === 'lifelog' ? 'lifelog_auth_v1' : 'working_life_auth_v1';
  const appOwnerKey = `__shared_app_data_owner_v2__:${appId}`;
  const globalOwnerKey = '__shared_account_owner_v3__';
  const signedOutKey = `__shared_app_data_signed_out_v2__:${appId}`;
  const forcedReauthKey = `__shared_forced_reset_reauth_v1__:${appId}`;
  const metaKey = `__shared_app_data_meta_v2__:${appId}:`;
  const APP_DATA_KEYS = appId === 'lifelog'
    ? ['lifelog_v1_data']
    : [
        'learningLifeName', 'learningLifeTextSize', 'learningLifeMoneyV1',
        'learningLifeDebtTrackerV1', 'learningLifeNotesV1', 'learningLifeGoalsV1',
        'learningLifeTasksV1', 'learningLifeHabitsV1', 'learningLifeRemindersV1',
        'learningLifeJournalV1', 'learningLifeSavings', 'learningLifeSavingsTotal',
        'learningLifeLevelUpSettingsV1', 'learningLifeCalendarEventsV1',
        'learningLifeHealthLogsV1', 'learningLifeBibleVerseDay',
        'learningLifeBibleVerseIndex', 'learningLifeBibleReflectionsV1',
        'learningLifeBiblePrayersV1', 'learningLifeBibleSavedVersesV1',
        'learningLifeBiblePlanV1', 'learningLifeBibleDevotionalNotesV1',
        'learningLifeBibleVersion'
      ];

  function decodeStoredValue(raw) {
    if (!raw) return null;
    try {
      if (raw.startsWith('base64-')) {
        const binary = atob(raw.slice(7));
        const bytes = Uint8Array.from(binary, ch => ch.charCodeAt(0));
        raw = new TextDecoder().decode(bytes);
      }
      return JSON.parse(raw);
    } catch { return null; }
  }

  function getSavedUser() {
    const stored = decodeStoredValue(localStorage.getItem(storageKey));
    const session = stored?.currentSession || stored?.session || stored;
    const user = session?.user;
    if (!user || typeof user.id !== 'string' || !user.id ||
        !(session.access_token || session.refresh_token)) return null;

    // Never unlock one account's cached app data using another account's saved token.
    const appOwner = localStorage.getItem(appOwnerKey);
    const globalOwner = localStorage.getItem(globalOwnerKey);
    if (appOwner !== user.id || globalOwner !== user.id) return null;
    if (localStorage.getItem(signedOutKey) === '1') return null;
    if (localStorage.getItem(forcedReauthKey) === user.id) return null;
    return user;
  }

  let preflightSavedUser = null;
  try { preflightSavedUser = getSavedUser(); } catch {}
  window.__offlineAuthAvailable = !!preflightSavedUser;

  function showBanner(message, buttonText, action) {
    document.getElementById('offlineAuthNotice')?.remove();
    const bar = document.createElement('aside');
    bar.id = 'offlineAuthNotice';
    bar.setAttribute('role', 'status');
    bar.style.cssText = [
      'position:fixed', 'z-index:100001', 'top:env(safe-area-inset-top,0px)',
      'left:10px', 'right:10px', 'max-width:760px', 'margin:0 auto',
      'display:flex', 'align-items:center', 'justify-content:space-between',
      'gap:10px', 'padding:9px 12px', 'border:1px solid #e7cdbb',
      'border-radius:14px', 'background:#fff8ee', 'color:#654638',
      'box-shadow:0 5px 18px rgba(70,45,30,.12)',
      'font:600 12px/1.35 system-ui,sans-serif'
    ].join(';');
    const text = document.createElement('span');
    text.textContent = message;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = buttonText;
    button.style.cssText = 'flex:none;border:0;border-radius:999px;padding:8px 11px;background:#df8291;color:#fff;font:700 12px system-ui,sans-serif';
    button.addEventListener('click', action);
    bar.append(text, button);
    document.body.append(bar);
  }

  function showOfflineGate(message) {
    document.getElementById('offlineAuthGate')?.remove();
    const gate = document.createElement('section');
    gate.id = 'offlineAuthGate';
    gate.setAttribute('role', 'dialog');
    gate.setAttribute('aria-modal', 'true');
    gate.style.cssText = 'position:fixed;inset:0;z-index:100002;display:grid;place-items:center;overflow:auto;padding:24px;background:linear-gradient(180deg,#b8e9fb,#ffeedf 48%,#ffe9d8);color:#55372c;font:15px/1.5 system-ui,sans-serif;text-align:center';
    const card = document.createElement('div');
    card.style.cssText = 'width:min(100%,390px);padding:28px 22px;border:1px solid #e5cabb;border-radius:24px;background:#fffaf3;box-shadow:0 14px 35px #79503420';
    const title = document.createElement('h1');
    title.textContent = 'Internet connection needed ♡';
    title.style.cssText = 'margin:0 0 8px;font-size:24px';
    const body = document.createElement('p');
    body.textContent = message;
    body.style.margin = '0 0 16px';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Try again';
    retry.style.cssText = 'border:0;border-radius:999px;padding:13px 24px;background:#e67d8e;color:white;font-weight:800';
    retry.addEventListener('click', () => location.reload());
    card.append(title, body, retry);
    gate.append(card);
    document.body.append(gate);
  }

  function enableOfflineMode(reason) {
    window.__offlineMode = true;
    window.__authInitialized = true;
    document.getElementById('accountLoginGate')?.remove();
    document.getElementById('supabaseClientFallback')?.remove();
    // Re-read storage here so a sign-out/reset marker written during startup
    // cannot be bypassed by an earlier preflight snapshot.
    let user = null;
    try { user = getSavedUser(); } catch {}
    if (!user) {
      showOfflineGate('This device does not have a usable saved sign-in for this app. Connect to the internet and sign in once before using it offline.');
      return;
    }
    const offlineSession = { user, offline: true, access_token: null, refresh_token: null };
    window.__offlineAccount = user;
    window.__offlineSession = offlineSession;
    window.__sharedSession = offlineSession;
    window.dispatchEvent(new CustomEvent('shared-auth-change', { detail: { session: offlineSession, app: appId, offline: true } }));
    showBanner(`${appName} offline · Showing this device’s saved data. Changes stay here until sync reconnects.`, 'Reconnect', () => location.reload());
    installOfflineChangeTracking(user.id);
    loadScript('./shared-task-sync.js?v=20261209-offline-auth-v2', { app: appId }, 3500).catch(error => console.warn('Offline task cache could not be opened:', error));
    console.info(`${appName} opened in local-only offline mode.`, reason || '');
  }

  function installOfflineChangeTracking(userId) {
    const flag = `__offlineStorageTrackingInstalled:${appId}`;
    if (window[flag]) return;
    window[flag] = true;
    const nativeSet = Storage.prototype.setItem;
    const nativeRemove = Storage.prototype.removeItem;
    function markChanged(key) {
      if (!APP_DATA_KEYS.includes(String(key))) return;
      try {
        const storageMetaKey = metaKey + userId;
        const meta = JSON.parse(localStorage.getItem(storageMetaKey) || '{}');
        meta.lastLocalAt = meta.lastLocalAt || {};
        meta.offlineChangedAt = meta.offlineChangedAt || {};
        const stamp = Date.now();
        meta.lastLocalAt[key] = stamp;
        meta.offlineChangedAt[key] = stamp;
        meta.pendingOffline = true;
        nativeSet.call(localStorage, storageMetaKey, JSON.stringify(meta));
      } catch (error) {
        console.warn('Could not mark an offline change for later synchronization:', error);
      }
    }
    Storage.prototype.setItem = function(key, value) {
      nativeSet.call(this, key, value);
      if (this === localStorage) markChanged(key);
    };
    Storage.prototype.removeItem = function(key) {
      nativeRemove.call(this, key);
      if (this === localStorage) markChanged(key);
    };
  }

  function loadScript(src, options = {}, timeoutMs = 6500) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = false;
      if (options.app) script.dataset.app = options.app;
      let settled = false;
      const finish = (ok, error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (!ok) script.remove();
        ok ? resolve() : reject(error || new Error(`Could not load ${src}`));
      };
      const timer = setTimeout(() => finish(false, new Error(`Timed out loading ${src}`)), timeoutMs);
      script.onload = () => finish(true);
      script.onerror = () => finish(false, new Error(`Failed to load ${src}`));
      document.head.append(script);
    });
  }

  function waitForAuth(timeoutMs = 4500) {
    return new Promise(resolve => {
      const started = Date.now();
      const poll = () => {
        if (window.__authNetworkError) return resolve(false);
        // Wait for getSession() itself, not INITIAL_SESSION auth events. The SDK
        // can emit INITIAL_SESSION before a network refresh has actually finished.
        if (window.__authSessionCheckComplete === true) return resolve(true);
        if (Date.now() - started >= timeoutMs) return resolve(false);
        setTimeout(poll, 60);
      };
      poll();
    });
  }

  async function loadCloudScripts() {
    const common = [
      ['./shared-money-sync.js?v=20261209-offline-auth-v1', {}],
      ['./shared-app-data-sync.js?v=20261209-offline-auth-v1', { app: appId }],
      ['./shared-task-sync.js?v=20261209-offline-auth-v2', { app: appId }],
      ['./shared-wallet-sync.js?v=20261209-offline-auth-v1', { app: appId }],
      ['./shared-work-sessions-sync.js?v=20261209-offline-auth-v1', { app: appId }],
      ['./level-up.js?v=20261209-offline-auth-v1', { app: appId }],
      ['./support-chat.js?v=20261209-offline-auth-v1', {}]
    ];
    for (const [src, options] of common) {
      try { await loadScript(src, options, 5000); }
      catch (error) { console.warn('Optional cloud module was not loaded:', src, error); }
    }
  }

  async function startOnline() {
    try {
      await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', {}, 5500);
      await loadScript(`./supabase-auth.js?v=20261209-offline-auth-v1`, { app: appId }, 5000);
      const ready = await waitForAuth(4500);
      if (!ready) {
        enableOfflineMode(window.__authNetworkError || 'The account check did not finish in time.');
        return;
      }
      await loadCloudScripts();
    } catch (error) {
      enableOfflineMode(error.message || 'The account service is not reachable.');
    }
  }

  window.addEventListener('online', () => {
    const wasNetworkOffline = !!window.__networkOffline;
    window.__networkOffline = false;
    if (window.__offlineMode) {
      showBanner('Internet detected · Reconnect to synchronize your saved changes.', 'Reconnect', () => location.reload());
    } else if (wasNetworkOffline) {
      showBanner('Connection restored · Saved changes can sync again.', 'Reload', () => location.reload());
    }
  });
  window.addEventListener('offline', () => {
    window.__networkOffline = true;
    if (!window.__offlineMode) {
      showBanner('You are offline · New changes will stay on this device until you reconnect.', 'Retry', () => location.reload());
    }
  });

  if (!navigator.onLine) enableOfflineMode('The device is offline.');
  else startOnline();
})();
