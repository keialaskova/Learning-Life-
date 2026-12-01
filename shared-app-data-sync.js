/* Shared App Data Sync v2
   Account data is cloud-owned. Guest/local records are never migrated on sign-in.
   First sign-in on a device clears guest app keys, reloads, then downloads cloud data.
   Subsequent edits made while signed in are queued and synced. */
(() => {
  'use strict';
  const script = document.currentScript;
  const APP_ID = (script && script.dataset.app) || (location.pathname.toLowerCase().includes('lifelog') ? 'lifelog' : 'working-life');
  const TABLE = 'user_app_data';
  const client = window.sharedSupabase;
  if (!client) {
    console.error('App data sync not started: shared Supabase client is unavailable.');
    return;
  }

  const WORKING_LIFE_KEYS = [
    'learningLifeName', 'learningLifeTheme', 'learningLifeTextSize',
    'learningLifeMoneyV1', 'learningLifeDebtTrackerV1',
    'learningLifeNotesV1', 'learningLifeGoalsV1', 'learningLifeTasksV1',
    'learningLifeHabitsV1', 'learningLifeRemindersV1', 'learningLifeJournalV1',
    'learningLifeSavings', 'learningLifeSavingsTotal',
    'learningLifeCalendarEventsV1', 'learningLifeHealthLogsV1',
    'learningLifeBibleVerseDay', 'learningLifeBibleVerseIndex'
  ];
  const KEYS = APP_ID === 'lifelog' ? ['lifelog_v1_data'] : WORKING_LIFE_KEYS;
  const KEY_SET = new Set(KEYS);
  const OWNER_KEY = `__shared_app_data_owner_v2__:${APP_ID}`;
  const SIGNED_OUT_KEY = `__shared_app_data_signed_out_v2__:${APP_ID}`;
  const META_PREFIX = `__shared_app_data_meta_v2__:${APP_ID}:`;
  const LEGACY_ARCHIVE_PREFIX = `__shared_app_data_archive_v1__:${APP_ID}:`;
  let userId = null;
  let channel = null;
  let busy = false;
  let applying = false;
  let ready = false;
  let timer = null;
  let queued = new Set();
  let meta = { initialized: false, lastLocalAt: {}, lastSyncedAt: {} };
  let metaKey = '';

  const parse = raw => {
    if (raw == null) return null;
    try { return JSON.parse(raw); } catch { return raw; }
  };
  const readMeta = uid => {
    metaKey = META_PREFIX + uid;
    try {
      const value = JSON.parse(localStorage.getItem(metaKey) || '{}');
      meta = {
        initialized: value.initialized === true,
        lastLocalAt: value.lastLocalAt || {},
        lastSyncedAt: value.lastSyncedAt || {}
      };
    } catch { meta = { initialized: false, lastLocalAt: {}, lastSyncedAt: {} }; }
  };
  const saveMeta = () => {
    if (!metaKey) return;
    try { localStorage.setItem(metaKey, JSON.stringify(meta)); }
    catch (e) { console.warn('Could not save app-data sync metadata', e); }
  };

  const statusNode = () => {
    const card = document.getElementById('sharedAccountSettings');
    if (!card) return null;
    let node = document.getElementById('sharedAppDataSyncStatus');
    if (!node) {
      node = document.createElement('p');
      node.id = 'sharedAppDataSyncStatus';
      node.style.cssText = 'font-size:12px;line-height:1.4;margin:8px 0;color:#53665d;overflow-wrap:anywhere';
      const base = document.getElementById('sharedAccountSettingsStatus');
      if (base && base.parentNode === card) base.insertAdjacentElement('afterend', node);
      else card.appendChild(node);
    }
    let button = document.getElementById('sharedAppDataSyncNow');
    if (!button) {
      button = document.createElement('button');
      button.id = 'sharedAppDataSyncNow';
      button.type = 'button';
      button.className = 'secondary';
      button.textContent = 'Sync app data now';
      button.addEventListener('click', () => syncAll());
      card.appendChild(button);
    }
    button.hidden = !userId;
    button.disabled = !ready || busy;
    return node;
  };
  const say = message => { const node = statusNode(); if (node) node.textContent = message; };

  function clone(value) {
    if (value == null || typeof value !== 'object') return value;
    return JSON.parse(JSON.stringify(value));
  }
  function preparePayload(key, value) {
    const copy = clone(value);
    if (key === 'learningLifeMoneyV1' && copy && typeof copy === 'object') {
      delete copy.transactions; // Money transactions use shared_money_transactions.
    }
    if (key === 'lifelog_v1_data' && copy && typeof copy === 'object') {
      delete copy.transactions; // Money transactions use shared_money_transactions.
      delete copy.memories;     // Memory media remains device-local until Storage sync is added.
      delete copy.pin;          // Optional local privacy PIN remains device-local.
    }
    return copy;
  }
  function applyPayload(key, remoteValue) {
    if (remoteValue && typeof remoteValue === 'object' && remoteValue.__deleted === true) {
      localStorage.removeItem(key);
      return;
    }
    let next = clone(remoteValue);
    const current = (() => {
      try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
    })();
    if (key === 'learningLifeMoneyV1') {
      next = { ...(next && typeof next === 'object' ? next : {}), transactions: Array.isArray(current?.transactions) ? current.transactions : [] };
    }
    if (key === 'lifelog_v1_data') {
      next = {
        ...(next && typeof next === 'object' ? next : {}),
        transactions: Array.isArray(current?.transactions) ? current.transactions : [],
        memories: Array.isArray(current?.memories) ? current.memories : []
      };
      if (current && Object.prototype.hasOwnProperty.call(current, 'pin')) next.pin = current.pin;
    }
    localStorage.setItem(key, typeof next === 'string' ? next : JSON.stringify(next));
  }
  async function upsertKey(key, payload) {
    if (!userId || !ready) return;
    const now = new Date().toISOString();
    const { error } = await client.from(TABLE).upsert({
      user_id: userId,
      app_id: APP_ID,
      data_key: key,
      payload: payload === undefined ? { __deleted: true } : payload,
      updated_at: now
    }, { onConflict: 'user_id,app_id,data_key' });
    if (error) throw error;
    meta.lastSyncedAt[key] = Date.now();
    saveMeta();
  }
  async function pushKey(key) {
    if (!userId || !ready || !KEY_SET.has(key)) return;
    const raw = localStorage.getItem(key);
    const value = raw == null ? { __deleted: true } : preparePayload(key, parse(raw));
    await upsertKey(key, value);
  }
  function queueKey(key) {
    if (!userId || !ready || applying || !KEY_SET.has(key)) return;
    meta.lastLocalAt[key] = Date.now();
    saveMeta();
    queued.add(key);
    clearTimeout(timer);
    timer = setTimeout(flushQueued, 650);
  }
  async function flushQueued() {
    if (!userId || !ready || busy || !queued.size) return;
    const keys = [...queued];
    queued.clear();
    busy = true;
    try {
      for (const key of keys) await pushKey(key);
      say('Account app data is up to date.');
    } catch (e) {
      keys.forEach(k => queued.add(k));
      say('App data sync needs attention: ' + (e.message || 'Check your connection and Supabase permissions.'));
      console.error('App data sync failed:', e);
    } finally {
      busy = false;
      statusNode();
      if (queued.size) setTimeout(flushQueued, 900);
    }
  }
  function announceApplied(initialLoad) {
    window.__sharedAppDataApplying = true;
    window.dispatchEvent(new CustomEvent('shared-app-data-updated', {
      detail: { appId: APP_ID, keys: KEYS.slice(), initialLoad: !!initialLoad }
    }));
    window.__sharedAppDataApplying = false;
  }
  async function syncAll() {
    if (!userId || busy) return;
    busy = true;
    say('Loading your account data…');
    try {
      const syncingUser = userId;
      const firstAccountLoad = meta.initialized !== true;
      const { data: rows, error } = await client.from(TABLE)
        .select('data_key,payload,updated_at')
        .eq('user_id', syncingUser)
        .eq('app_id', APP_ID);
      if (error) throw error;
      if (userId !== syncingUser) return;

      const remoteByKey = new Map((rows || []).map(row => [row.data_key, row]));
      const push = [];
      applying = true;
      try {
        for (const key of KEYS) {
          const row = remoteByKey.get(key);
          const localRaw = localStorage.getItem(key);
          if (firstAccountLoad) {
            // First sync is download-only. Never upload pre-existing/local guest data.
            if (row) {
              applyPayload(key, row.payload);
              meta.lastSyncedAt[key] = Date.parse(row.updated_at) || Date.now();
            }
            continue;
          }

          const lastLocalAt = Number(meta.lastLocalAt[key] || 0);
          const lastSyncedAt = Number(meta.lastSyncedAt[key] || 0);
          if (row) {
            const cloudAt = Date.parse(row.updated_at) || 0;
            const localWasEditedAfterSync = localRaw != null && lastLocalAt > 0 && lastLocalAt > lastSyncedAt && lastLocalAt > cloudAt;
            if (localWasEditedAfterSync) push.push([key, preparePayload(key, parse(localRaw))]);
            else {
              applyPayload(key, row.payload);
              meta.lastSyncedAt[key] = cloudAt || Date.now();
            }
          } else if (localRaw != null && lastLocalAt > 0 && lastLocalAt > lastSyncedAt) {
            // A key without a cloud row is uploaded only after a post-login local edit.
            push.push([key, preparePayload(key, parse(localRaw))]);
          }
        }
      } finally { applying = false; }

      for (const [key, payload] of push) await upsertKey(key, payload);
      if (userId !== syncingUser) return;
      meta.initialized = true;
      saveMeta();
      announceApplied(firstAccountLoad);
      ready = true;
      say('Account app data is up to date.');
      statusNode();
      window.dispatchEvent(new CustomEvent('shared-app-data-ready', {
        detail: { appId: APP_ID, userId: syncingUser, initialLoad: firstAccountLoad }
      }));
    } catch (e) {
      ready = false;
      say('App data sync failed: ' + (e.message || 'Check the user_app_data table and access policies.'));
      console.error('App data sync failed:', e);
    } finally {
      applying = false;
      busy = false;
      statusNode();
      if (ready && queued.size) setTimeout(flushQueued, 300);
    }
  }
  async function receiveRemote(row) {
    if (!userId || !ready || !row || row.app_id !== APP_ID || !KEY_SET.has(row.data_key)) return;
    const key = row.data_key;
    const cloudAt = Date.parse(row.updated_at) || Date.now();
    const lastLocalAt = Number(meta.lastLocalAt[key] || 0);
    const lastSyncedAt = Number(meta.lastSyncedAt[key] || 0);
    if (lastLocalAt > lastSyncedAt && lastLocalAt > cloudAt) {
      queued.add(key);
      flushQueued();
      return;
    }
    applying = true;
    try {
      applyPayload(key, row.payload);
      meta.lastSyncedAt[key] = cloudAt;
      saveMeta();
    } finally { applying = false; }
    announceApplied(false);
  }
  function subscribe() {
    if (channel) client.removeChannel(channel);
    channel = client.channel(`app-data-${APP_ID}-${userId}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: TABLE, filter: 'user_id=eq.' + userId
      }, payload => {
        if (payload.eventType !== 'DELETE') receiveRemote(payload.new);
      })
      .subscribe(state => {
        if (state === 'SUBSCRIBED') say('Cloud data connected.');
        else if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT') say('Account data is saved; live updates need Realtime publication access.');
      });
  }
  function clearUnownedLocalData(nextUserId) {
    applying = true;
    try {
      for (const key of KEYS) localStorage.removeItem(key);
      // Remove legacy guest archives so a later account cannot restore them locally.
      const removeKeys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(LEGACY_ARCHIVE_PREFIX)) removeKeys.push(key);
      }
      removeKeys.forEach(key => localStorage.removeItem(key));
      localStorage.removeItem(META_PREFIX + nextUserId);
      localStorage.setItem(OWNER_KEY, nextUserId);
      localStorage.removeItem(SIGNED_OUT_KEY);
    } finally { applying = false; }
  }
  function handleAuthSession(session) {
    const nextUserId = session?.user?.id || null;
    if (!nextUserId) {
      if (channel) { client.removeChannel(channel); channel = null; }
      userId = null;
      ready = false;
      queued.clear();
      clearTimeout(timer);
      localStorage.setItem(SIGNED_OUT_KEY, '1');
      say('Sign in to load your own cloud records. Guest records are not uploaded.');
      statusNode();
      return;
    }
    if (nextUserId === userId && ready) return;
    if (channel) { client.removeChannel(channel); channel = null; }
    userId = nextUserId;
    ready = false;
    queued.clear();
    clearTimeout(timer);

    const currentOwner = localStorage.getItem(OWNER_KEY);
    const signedOutSinceLastSession = localStorage.getItem(SIGNED_OUT_KEY) === '1';
    if (currentOwner !== nextUserId || signedOutSinceLastSession) {
      clearUnownedLocalData(nextUserId);
      say('Guest records cleared from this device. Reopening to load this account…');
      // Reload resets each app's in-memory models before any money sync can run.
      setTimeout(() => location.reload(), 60);
      return;
    }

    readMeta(nextUserId);
    subscribe();
    syncAll();
  }

  // Observe only app-owned data keys. Writes before account data has loaded are not uploaded.
  const nativeSetItem = Storage.prototype.setItem;
  const nativeRemoveItem = Storage.prototype.removeItem;
  Storage.prototype.setItem = function(key, value) {
    nativeSetItem.call(this, key, value);
    if (this === localStorage && KEY_SET.has(String(key)) && !applying && !window.__sharedAppDataApplying) queueKey(String(key));
  };
  Storage.prototype.removeItem = function(key) {
    nativeRemoveItem.call(this, key);
    if (this === localStorage && KEY_SET.has(String(key)) && !applying && !window.__sharedAppDataApplying) queueKey(String(key));
  };

  window.addEventListener('shared-auth-change', event => handleAuthSession(event.detail?.session || null));
  window.addEventListener('focus', () => { if (userId && ready) syncAll(); });
  window.addEventListener('online', () => { if (userId && ready) syncAll(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && userId && ready) syncAll(); });
  window.addEventListener('pageshow', () => { if (userId && ready) syncAll(); });

  // Register listeners first, then read the persisted session so startup timing cannot miss it.
  client.auth.getSession().then(({ data, error }) => {
    if (error) console.error('Could not read Supabase session for app sync:', error);
    handleAuthSession(data?.session || null);
  }).catch(error => console.error('Could not initialize app data sync:', error));
})();
