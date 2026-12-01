/* Shared App Data Sync v1.0
   Uses public.user_app_data. Works alongside shared-money-sync.js.
   Existing local data is retained and merged on the first sign-in. */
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
  const OWNER_KEY = `__shared_app_data_owner__:${APP_ID}`;
  const META_PREFIX = `__shared_app_data_meta_v1__:${APP_ID}:`;
  const ARCHIVE_PREFIX = `__shared_app_data_archive_v1__:${APP_ID}:`;
  let userId = null;
  let channel = null;
  let busy = false;
  let applying = false;
  let timer = null;
  let queued = new Set();
  let meta = { lastLocalAt: {}, lastSyncedAt: {} };
  let metaKey = '';

  const parse = raw => {
    if (raw == null) return null;
    try { return JSON.parse(raw); } catch { return raw; }
  };
  const readLocal = key => parse(localStorage.getItem(key));
  const readMeta = uid => {
    metaKey = META_PREFIX + uid;
    try {
      const value = JSON.parse(localStorage.getItem(metaKey) || '{}');
      meta = { lastLocalAt: value.lastLocalAt || {}, lastSyncedAt: value.lastSyncedAt || {} };
    } catch { meta = { lastLocalAt: {}, lastSyncedAt: {} }; }
  };
  const saveMeta = () => { try { localStorage.setItem(metaKey, JSON.stringify(meta)); } catch (e) { console.warn('Could not save sync metadata', e); } };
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
      delete copy.transactions; // Transactions sync through shared_money_transactions.
    }
    if (key === 'lifelog_v1_data' && copy && typeof copy === 'object') {
      delete copy.transactions; // Transactions sync through shared_money_transactions.
      delete copy.memories;     // Media files stay in this device's IndexedDB for now.
      delete copy.pin;          // Keep the optional local app lock private to this device.
    }
    return copy;
  }
  function applyPayload(key, remoteValue) {
    if (remoteValue && typeof remoteValue === 'object' && remoteValue.__deleted === true) {
      localStorage.removeItem(key);
      return;
    }
    let next = clone(remoteValue);
    const current = readLocal(key);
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
  function itemIdentity(value) {
    if (value && typeof value === 'object') {
      if (value.id != null) return 'id:' + String(value.id);
      if (value.name != null) return 'name:' + String(value.name).toLowerCase();
      if (value.title != null) return 'title:' + String(value.title).toLowerCase();
    }
    return 'value:' + JSON.stringify(value);
  }
  function mergeValues(localValue, cloudValue) {
    if (Array.isArray(localValue) && Array.isArray(cloudValue)) {
      const map = new Map();
      for (const item of localValue) map.set(itemIdentity(item), clone(item));
      for (const item of cloudValue) {
        const key = itemIdentity(item);
        const previous = map.get(key);
        map.set(key, previous && item && typeof item === 'object' ? mergeValues(previous, item) : clone(item));
      }
      return [...map.values()];
    }
    if (localValue && cloudValue && typeof localValue === 'object' && typeof cloudValue === 'object' && !Array.isArray(localValue) && !Array.isArray(cloudValue)) {
      const result = { ...clone(localValue) };
      for (const [key, value] of Object.entries(cloudValue)) {
        result[key] = key in result ? mergeValues(result[key], value) : clone(value);
      }
      return result;
    }
    return clone(cloudValue);
  }
  async function upsertKey(key, payload) {
    if (!userId) return;
    const now = new Date().toISOString();
    const { error } = await client.from(TABLE).upsert({
      user_id: userId, app_id: APP_ID, data_key: key,
      payload: payload === undefined ? { __deleted: true } : payload,
      updated_at: now
    }, { onConflict: 'user_id,app_id,data_key' });
    if (error) throw error;
    meta.lastSyncedAt[key] = Date.now();
    saveMeta();
  }
  async function pushKey(key) {
    if (!userId || !KEY_SET.has(key)) return;
    const raw = localStorage.getItem(key);
    const value = raw == null ? { __deleted: true } : preparePayload(key, parse(raw));
    await upsertKey(key, value);
  }
  function queueKey(key) {
    if (!userId || applying || !KEY_SET.has(key)) return;
    meta.lastLocalAt[key] = Date.now();
    saveMeta();
    queued.add(key);
    clearTimeout(timer);
    timer = setTimeout(flushQueued, 650);
  }
  async function flushQueued() {
    if (!userId || busy || !queued.size) return;
    const keys = [...queued]; queued.clear(); busy = true;
    try {
      for (const key of keys) await pushKey(key);
      say('Cloud sync is up to date.');
    } catch (e) {
      keys.forEach(k => queued.add(k));
      say('App data sync needs attention: ' + (e.message || 'Check your connection and Supabase permissions.'));
      console.error('App data sync failed:', e);
    } finally {
      busy = false;
      if (queued.size) setTimeout(flushQueued, 900);
    }
  }
  async function syncAll() {
    if (!userId || busy) return;
    busy = true; say('Checking cloud records…');
    try {
      const { data: rows, error } = await client.from(TABLE).select('data_key,payload,updated_at').eq('user_id', userId).eq('app_id', APP_ID);
      if (error) throw error;
      const remoteByKey = new Map((rows || []).map(row => [row.data_key, row]));
      const push = [];
      applying = true;
      try {
        for (const key of KEYS) {
          const localRaw = localStorage.getItem(key);
          const localValue = localRaw == null ? null : preparePayload(key, parse(localRaw));
          const row = remoteByKey.get(key);
          if (!row) {
            if (localRaw != null) push.push([key, localValue]);
            continue;
          }
          if (localRaw == null) {
            applyPayload(key, row.payload);
            meta.lastSyncedAt[key] = Date.parse(row.updated_at) || Date.now();
            continue;
          }
          const cloudAt = Date.parse(row.updated_at) || 0;
          const lastLocalAt = Number(meta.lastLocalAt[key] || 0);
          const lastSyncedAt = Number(meta.lastSyncedAt[key] || 0);
          if (lastSyncedAt && lastLocalAt > lastSyncedAt && lastLocalAt > cloudAt) {
            push.push([key, localValue]);
          } else if (!lastSyncedAt) {
            const merged = mergeValues(localValue, row.payload);
            applyPayload(key, merged);
            push.push([key, merged]);
          } else {
            applyPayload(key, row.payload);
            meta.lastSyncedAt[key] = cloudAt || Date.now();
          }
        }
      } finally { applying = false; }
      if (push.length) {
        for (const [key, payload] of push) await upsertKey(key, payload);
      }
      saveMeta();
      window.__sharedAppDataApplying = true;
      window.dispatchEvent(new CustomEvent('shared-app-data-updated', { detail: { appId: APP_ID, keys: KEYS.slice() } }));
      setTimeout(() => { window.__sharedAppDataApplying = false; }, 0);
      say('Cloud sync is up to date.');
    } catch (e) {
      say('App data sync failed: ' + (e.message || 'Check the Supabase table and access policies.'));
      console.error('App data sync failed:', e);
    } finally {
      applying = false; busy = false;
      if (queued.size) setTimeout(flushQueued, 300);
    }
  }
  async function receiveRemote(row) {
    if (!userId || !row || row.app_id !== APP_ID || !KEY_SET.has(row.data_key)) return;
    const key = row.data_key;
    const cloudAt = Date.parse(row.updated_at) || Date.now();
    const lastLocalAt = Number(meta.lastLocalAt[key] || 0);
    const lastSyncedAt = Number(meta.lastSyncedAt[key] || 0);
    if (lastLocalAt > lastSyncedAt && lastLocalAt > cloudAt) {
      queued.add(key); flushQueued(); return;
    }
    applying = true;
    try {
      applyPayload(key, row.payload);
      meta.lastSyncedAt[key] = cloudAt; saveMeta();
    } finally { applying = false; }
    window.__sharedAppDataApplying = true;
    window.dispatchEvent(new CustomEvent('shared-app-data-updated', { detail: { appId: APP_ID, keys: [key] } }));
    setTimeout(() => { window.__sharedAppDataApplying = false; }, 0);
  }
  function subscribe() {
    if (channel) client.removeChannel(channel);
    channel = client.channel(`app-data-${APP_ID}-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLE, filter: 'user_id=eq.' + userId }, payload => {
        if (payload.eventType !== 'DELETE') receiveRemote(payload.new);
      }).subscribe(state => {
        if (state === 'SUBSCRIBED') say('Cloud sync connected.');
        else if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT') say('Cloud sync is connected to your account; live updates need Realtime publication access.');
      });
  }
  function switchLocalOwner(nextUserId) {
    const currentOwner = localStorage.getItem(OWNER_KEY);
    applying = true;
    try {
      if (currentOwner && currentOwner !== nextUserId) {
        const archive = {};
        for (const key of KEYS) {
          const value = localStorage.getItem(key);
          if (value != null) archive[key] = value;
          localStorage.removeItem(key);
        }
        try { localStorage.setItem(ARCHIVE_PREFIX + currentOwner, JSON.stringify(archive)); } catch (e) { console.warn('Could not archive prior local app data', e); }
      }
      if (currentOwner !== nextUserId) {
        const saved = parse(localStorage.getItem(ARCHIVE_PREFIX + nextUserId));
        if (saved && typeof saved === 'object') {
          for (const [key, value] of Object.entries(saved)) if (KEY_SET.has(key) && typeof value === 'string') localStorage.setItem(key, value);
          localStorage.removeItem(ARCHIVE_PREFIX + nextUserId);
        }
        localStorage.setItem(OWNER_KEY, nextUserId);
      }
    } finally { applying = false; }
  }

  // Observe only the app's own whitelisted records; auth/session and sync metadata are excluded.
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

  window.addEventListener('shared-auth-change', event => {
    const next = event.detail?.session?.user?.id || null;
    if (next === userId) return;
    if (channel) { client.removeChannel(channel); channel = null; }
    userId = next;
    if (!userId) { say('Sign in to sync this app across your devices. Your local records remain on this device.'); return; }
    switchLocalOwner(userId);
    readMeta(userId);
    subscribe();
    syncAll();
  });
  window.addEventListener('focus', () => { if (userId) syncAll(); });
  window.addEventListener('online', () => { if (userId) syncAll(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && userId) syncAll(); });
  window.addEventListener('pageshow', () => { if (userId) syncAll(); });
})();
