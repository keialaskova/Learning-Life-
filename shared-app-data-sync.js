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
    'learningLifeName', 'learningLifeTextSize',
    'learningLifeMoneyV1', 'learningLifeDebtTrackerV1',
    'learningLifeNotesV1', 'learningLifeGoalsV1', 'learningLifeTasksV1',
    'learningLifeHabitsV1', 'learningLifeRemindersV1', 'learningLifeJournalV1',
    'learningLifeSavings', 'learningLifeSavingsTotal', 'learningLifeLevelUpSettingsV1',
    'learningLifeCalendarEventsV1', 'learningLifeHealthLogsV1',
    'learningLifeBibleVerseDay', 'learningLifeBibleVerseIndex',
    'learningLifeBibleReflectionsV1', 'learningLifeBiblePrayersV1',
    'learningLifeBibleSavedVersesV1', 'learningLifeBiblePlanV1',
    'learningLifeBibleDevotionalNotesV1', 'learningLifeBibleVersion'
  ];
  const KEYS = APP_ID === 'lifelog' ? ['lifelog_v1_data'] : WORKING_LIFE_KEYS;
  const KEY_SET = new Set(KEYS);
  const OWNER_KEY = `__shared_app_data_owner_v2__:${APP_ID}`;
  const GLOBAL_OWNER_KEY = '__shared_account_owner_v3__';
  const RESET_DATA_KEY = '__account_reset_marker_v1__';
  const DEVICE_ID_KEY = '__shared_device_id_v1__';
  const FORCED_RESET_REAUTH_KEY = '__shared_forced_reset_reauth_v1__:' + APP_ID;
  const RESET_APPLIED_PREFIX = `__shared_app_reset_applied_v1__:${APP_ID}:`;
  const SIGNED_OUT_KEY = `__shared_app_data_signed_out_v2__:${APP_ID}`;
  const META_PREFIX = `__shared_app_data_meta_v2__:${APP_ID}:`;
  const LEGACY_ARCHIVE_PREFIX = `__shared_app_data_archive_v1__:${APP_ID}:`;
  let userId = null;
  let channel = null;
  let busy = false;
  let applying = false;
  let ready = false;
  let switchingOwner = false;
  let timer = null;
  let queued = new Set();
  let meta = { initialized: false, lastLocalAt: {}, lastSyncedAt: {}, offlineChangedAt: {}, pendingOffline: false };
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
        lastSyncedAt: value.lastSyncedAt || {},
        offlineChangedAt: value.offlineChangedAt || {},
        pendingOffline: value.pendingOffline === true
      };
    } catch { meta = { initialized: false, lastLocalAt: {}, lastSyncedAt: {}, offlineChangedAt: {}, pendingOffline: false }; }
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
  function applyPayload(key, remoteValue, options = {}) {
    if (remoteValue && typeof remoteValue === 'object' && remoteValue.__deleted === true) {
      localStorage.removeItem(key);
      return;
    }
    let next = clone(remoteValue);
    const current = (() => {
      try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
    })();
    const preserveLocalCentral = options.preserveLocalCentral === true;
    if (key === 'learningLifeMoneyV1') {
      const incoming = next && typeof next === 'object' ? next : {};
      next = {
        ...incoming,
        // Transactions are reconciled by shared_money_transactions, not by this snapshot.
        transactions: Array.isArray(current?.transactions) ? current.transactions : [],
        ...(preserveLocalCentral && Array.isArray(current?.deletedTransactions) ? { deletedTransactions: current.deletedTransactions } : {}),
        ...(preserveLocalCentral && Array.isArray(current?.wallets) ? { wallets: current.wallets } : {}),
        ...(preserveLocalCentral && Array.isArray(current?.deletedWallets) ? { deletedWallets: current.deletedWallets } : {})
      };
    }
    if (key === 'lifelog_v1_data') {
      const incoming = next && typeof next === 'object' ? next : {};
      next = {
        ...incoming,
        // Money, wallet-directory, and work-session tables reconcile these central records.
        transactions: Array.isArray(current?.transactions) ? current.transactions : [],
        memories: Array.isArray(current?.memories) ? current.memories : [],
        ...(preserveLocalCentral && Array.isArray(current?.deletedTransactions) ? { deletedTransactions: current.deletedTransactions } : {}),
        ...(preserveLocalCentral && Array.isArray(current?.wallets) ? { wallets: current.wallets } : {}),
        ...(preserveLocalCentral && Array.isArray(current?.walletDirectory) ? { walletDirectory: current.walletDirectory } : {}),
        ...(preserveLocalCentral && typeof current?.walletDirectoryLoaded === 'boolean' ? { walletDirectoryLoaded: current.walletDirectoryLoaded } : {}),
        ...(preserveLocalCentral && Array.isArray(current?.workSessions) ? { workSessions: current.workSessions } : {})
      };
      if (current && Object.prototype.hasOwnProperty.call(current, 'pin')) next.pin = current.pin;
    }
    localStorage.setItem(key, typeof next === 'string' ? next : JSON.stringify(next));
  }
  function localResetAppliedKey(uid) { return RESET_APPLIED_PREFIX + uid; }
  function clearLifeLogMediaDatabase() {
    if (APP_ID !== 'lifelog' || !('indexedDB' in window)) return;
    try { const request = indexedDB.deleteDatabase('lifelog_media_v2'); request.onerror = () => console.warn('Could not clear local LifeLog media database.'); }
    catch (e) { console.warn('Could not clear local LifeLog media database:', e); }
  }
  function readCompletedRemoteResetIds(uid) {
    try {
      const value = JSON.parse(localStorage.getItem('__shared_remote_reset_session_done_v1__:' + uid) || '[]');
      return new Set(Array.isArray(value) ? value.map(String) : []);
    } catch { return new Set(); }
  }
  function forceSignOutForRemoteReset(uid, markerIds = []) {
    ready = false;
    queued.clear();
    clearTimeout(timer);
    const completed = readCompletedRemoteResetIds(uid);
    const newIds = markerIds.map(String).filter(id => id && !completed.has(id));
    markerIds.map(String).filter(Boolean).forEach(id => completed.add(id));
    try { localStorage.setItem('__shared_remote_reset_session_done_v1__:' + uid, JSON.stringify([...completed])); } catch {}
    // Session revocation applies to the shared account across both app pages.
    for (const appId of ['working-life', 'lifelog']) {
      localStorage.setItem('__shared_forced_reset_reauth_v1__:' + appId, uid);
    }
    if (!newIds.length) {
      setTimeout(() => location.reload(), 350);
      return;
    }
    say('This account was reset from another device. Signing out…');
    client.auth.signOut({ scope: 'local' }).then(() => location.reload()).catch(error => {
      console.warn('Could not sign out this device after remote reset:', error);
      say('Account data was cleared, but sign-out needs attention. Please sign out and sign in again.');
      setTimeout(() => location.reload(), 300);
    });
  }
  function reloadAfterReset(marker, uid) {
    ready = false;
    const resetDeviceId = marker?.deviceId ? String(marker.deviceId) : '';
    const localDeviceId = localStorage.getItem(DEVICE_ID_KEY) || '';
    if (resetDeviceId && localDeviceId && resetDeviceId !== localDeviceId) {
      // The reset started on another device. Require fresh authentication here.
      forceSignOutForRemoteReset(uid, [marker.id]);
    } else {
      setTimeout(() => location.reload(), 80);
    }
  }

  function applyResetLocally(marker, uid) {
    if (!marker || !marker.id || !uid) return false;
    const appliedKey = localResetAppliedKey(uid);
    if (localStorage.getItem(appliedKey) === String(marker.id)) return false;
    applying = true;
    try {
      if (APP_ID === 'lifelog') {
        let current = {};
        try { current = JSON.parse(localStorage.getItem('lifelog_v1_data') || '{}') || {}; } catch {}
        const reset = {
          name: current.name || '', theme: current.theme || 'light',
          textSize: current.textSize || 'medium',
          animationsEnabled: current.animationsEnabled !== false,
          categories: Array.isArray(current.categories) ? current.categories : undefined,
          wallets: Array.isArray(current.wallets) ? current.wallets : ['Cash','GCash','MariBank','Maya'],
          walletDirectory: Array.isArray(current.walletDirectory) ? current.walletDirectory : [],
          walletDirectoryLoaded: current.walletDirectoryLoaded === true || (Array.isArray(current.walletDirectory) && current.walletDirectory.length > 0),
          records: [], transactions: [], reminders: [], memories: [], workSessions: []
        };
        if (Object.prototype.hasOwnProperty.call(current, 'pin')) reset.pin = current.pin;
        if (current.walletOpening && typeof current.walletOpening === 'object') reset.walletOpening = {};
        if (!reset.categories) delete reset.categories;
        localStorage.setItem('lifelog_v1_data', JSON.stringify(reset));
        // A LifeLog reset must also discard offline task completions created before the reset.
        try { localStorage.removeItem('lifelog_task_pending_' + uid); } catch {}
        clearLifeLogMediaDatabase();
      } else {
        for (const key of KEYS) {
          if (['learningLifeName','learningLifeTheme','learningLifeTextSize'].includes(key)) continue;
          if (key === 'learningLifeMoneyV1') {
            let current = {};
            try { current = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch {}
            const wallets = Array.isArray(current.wallets) ? current.wallets.map(w => ({...w, balance: 0})) : undefined;
            localStorage.setItem(key, JSON.stringify({ ...(wallets ? {wallets} : {}), transactions: [] }));
          } else {
            localStorage.removeItem(key);
          }
        }
      }
      // Learning Life owns task definitions and legacy task/habit import backups.
      // Keep them intact for a LifeLog-only reset; clear them only for a Learning Life
      // or full-account reset.
      if (APP_ID === 'working-life' && (marker.scope === 'working-life' || marker.scope === 'both')) {
        try { localStorage.removeItem('working_life_shared_tasks_cache_v1:' + uid); } catch {}
        try {
          const prefixes = [
            '__shared_task_legacy_backup_v1__:' + uid + ':',
            '__shared_task_legacy_import_v1__:' + uid
          ];
          const remove = [];
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && prefixes.some(prefix => key.startsWith(prefix))) remove.push(key);
          }
          remove.forEach(key => localStorage.removeItem(key));
        } catch {}
      }
      localStorage.setItem(appliedKey, String(marker.id));
      localStorage.setItem(OWNER_KEY, uid);
      localStorage.setItem(GLOBAL_OWNER_KEY, uid);
      readMeta(uid);
      meta.initialized = false;
      meta.lastLocalAt = {};
      meta.lastSyncedAt = {};
      saveMeta();
      queued.clear();
      clearTimeout(timer);
    } finally { applying = false; }
    return true;
  }
  function clearUnownedLocalData(nextUserId) {
    applying = true;
    try {
      for (const key of KEYS) localStorage.removeItem(key);
      const removeKeys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(LEGACY_ARCHIVE_PREFIX)) removeKeys.push(key);
      }
      removeKeys.forEach(key => localStorage.removeItem(key));
      localStorage.removeItem(META_PREFIX + nextUserId);
      localStorage.setItem(OWNER_KEY, nextUserId);
      localStorage.setItem(GLOBAL_OWNER_KEY, nextUserId);
      localStorage.removeItem(SIGNED_OUT_KEY);
    } finally { applying = false; }
    // Device-local media blobs are not part of account sync. Keep them on account switch;
    // a deliberate LifeLog data reset removes them on the device where it is applied.
  }

  async function upsertKey(key, payload) {
    if (!userId || !ready) return;
    const now = new Date().toISOString();
    const { error } = await client.from(TABLE).upsert({
      user_id: userId,
      app_id: APP_ID,
      data_key: key,
      payload: payload === undefined ? { __deleted: true } : payload,
      reset_marker_id: localStorage.getItem(localResetAppliedKey(userId)) || null,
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
    const offlineAt = Number(meta.offlineChangedAt?.[key] || 0);
    await upsertKey(key, value);
    if (offlineAt && Number(meta.offlineChangedAt?.[key] || 0) === offlineAt) {
      delete meta.offlineChangedAt[key];
      meta.pendingOffline = Object.keys(meta.offlineChangedAt || {}).length > 0;
      saveMeta();
    }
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
    if (!userId || !ready || busy || !queued.size || window.__cloudResetInProgress) return;
    const keys = [...queued];
    queued.clear();
    busy = true;
    try {
      const guard = await client.from(TABLE).select('payload,updated_at')
        .eq('user_id', userId).eq('app_id', APP_ID).eq('data_key', RESET_DATA_KEY).maybeSingle();
      if (guard.error) throw guard.error;
      const marker = guard.data?.payload && typeof guard.data.payload === 'object' ? guard.data.payload : null;
      if (marker?.id && applyResetLocally(marker, userId)) {
        reloadAfterReset(marker, userId);
        return;
      }
      if (window.__cloudResetInProgress || !ready) return;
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
      const firstAccountLoad = meta.initialized !== true && meta.pendingOffline !== true;
      const { data: rows, error } = await client.from(TABLE)
        .select('data_key,payload,updated_at')
        .eq('user_id', syncingUser)
        .eq('app_id', APP_ID);
      if (error) throw error;
      if (userId !== syncingUser) return;

      const allRows = rows || [];
      const resetRow = allRows.find(row => row.data_key === RESET_DATA_KEY);
      const resetMarker = resetRow?.payload && typeof resetRow.payload === 'object' ? resetRow.payload : null;
      if (resetMarker?.id && applyResetLocally(resetMarker, syncingUser)) {
        say('Account data was reset. Refreshing this app…');
        reloadAfterReset(resetMarker, syncingUser);
        return;
      }
      const resetAt = resetMarker?.createdAt ? (Date.parse(resetMarker.createdAt) || 0) : 0;
      const currentRows = resetAt ? allRows.filter(row => row.data_key === RESET_DATA_KEY || (Date.parse(row.updated_at) || 0) > resetAt) : allRows;
      const remoteByKey = new Map(currentRows.filter(row => row.data_key !== RESET_DATA_KEY).map(row => [row.data_key, row]));
      const push = [];
      applying = true;
      try {
        for (const key of KEYS) {
          const row = remoteByKey.get(key);
          const localRaw = localStorage.getItem(key);
          if (firstAccountLoad) {
            // A genuinely new account/device remains download-only. A device with an
            // account-owned, explicitly tracked offline edit must reconcile that edit.
            const offlineAt = Number(meta.offlineChangedAt?.[key] || 0);
            if (row) {
              const cloudAt = Date.parse(row.updated_at) || 0;
              if (offlineAt > cloudAt) {
                push.push([key, localRaw == null ? { __deleted: true } : preparePayload(key, parse(localRaw)), offlineAt]);
              } else {
                applyPayload(key, row.payload, { preserveLocalCentral: false });
                meta.lastSyncedAt[key] = cloudAt || Date.now();
                delete meta.offlineChangedAt[key];
              }
            } else if (offlineAt > 0) {
              push.push([key, localRaw == null ? { __deleted: true } : preparePayload(key, parse(localRaw)), offlineAt]);
            }
            continue;
          }

          const lastLocalAt = Number(meta.lastLocalAt[key] || 0);
          const lastSyncedAt = Number(meta.lastSyncedAt[key] || 0);
          const offlineAt = Number(meta.offlineChangedAt?.[key] || 0);
          if (row) {
            const cloudAt = Date.parse(row.updated_at) || 0;
            const localWasEditedAfterSync = offlineAt > cloudAt || (localRaw != null && lastLocalAt > 0 && lastLocalAt > lastSyncedAt && lastLocalAt > cloudAt);
            if (localWasEditedAfterSync) {
              push.push([key, localRaw == null ? { __deleted: true } : preparePayload(key, parse(localRaw)), offlineAt]);
            } else {
              applyPayload(key, row.payload, { preserveLocalCentral: true });
              meta.lastSyncedAt[key] = cloudAt || Date.now();
              delete meta.offlineChangedAt[key];
            }
          } else if (offlineAt > 0 || (localRaw != null && lastLocalAt > 0 && lastLocalAt > lastSyncedAt)) {
            push.push([key, localRaw == null ? { __deleted: true } : preparePayload(key, parse(localRaw)), offlineAt]);
          }

        }
      } finally { applying = false; }

      for (const [key, payload, offlineAt] of push) {
        await upsertKey(key, payload);
        if (offlineAt && Number(meta.offlineChangedAt?.[key] || 0) === offlineAt) delete meta.offlineChangedAt[key];
      }
      meta.pendingOffline = Object.keys(meta.offlineChangedAt || {}).length > 0;
      saveMeta();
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
    if (!userId || !ready || !row || row.app_id !== APP_ID) return;
    if (row.data_key === RESET_DATA_KEY) {
      if (window.__cloudResetInProgress) return;
      syncAll();
      return;
    }
    if (!KEY_SET.has(row.data_key)) return;
    const key = row.data_key;
    const cloudAt = Date.parse(row.updated_at) || Date.now();
    const lastLocalAt = Number(meta.lastLocalAt[key] || 0);
    const lastSyncedAt = Number(meta.lastSyncedAt[key] || 0);
    const offlineAt = Number(meta.offlineChangedAt?.[key] || 0);
    if (offlineAt > cloudAt || (lastLocalAt > lastSyncedAt && lastLocalAt > cloudAt)) {
      queued.add(key);
      flushQueued();
      return;
    }
    if (offlineAt) {
      delete meta.offlineChangedAt[key];
      meta.pendingOffline = Object.keys(meta.offlineChangedAt || {}).length > 0;
      saveMeta();
    }
    applying = true;
    try {
      applyPayload(key, row.payload, { preserveLocalCentral: true });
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
    if (switchingOwner) return;
    if (nextUserId === userId && ready) return;
    if (channel) { client.removeChannel(channel); channel = null; }
    userId = nextUserId;
    ready = false;
    queued.clear();
    clearTimeout(timer);

    const currentOwner = localStorage.getItem(OWNER_KEY);
    const globalOwner = localStorage.getItem(GLOBAL_OWNER_KEY);
    const signedOutSinceLastSession = localStorage.getItem(SIGNED_OUT_KEY) === '1';
    const resetReauthUser = localStorage.getItem(FORCED_RESET_REAUTH_KEY);
    const reauthAfterRemoteReset = resetReauthUser === nextUserId && currentOwner === nextUserId && globalOwner === nextUserId;
    if (reauthAfterRemoteReset) {
      localStorage.removeItem(FORCED_RESET_REAUTH_KEY);
      localStorage.removeItem(SIGNED_OUT_KEY);
      localStorage.setItem(OWNER_KEY, nextUserId);
      localStorage.setItem(GLOBAL_OWNER_KEY, nextUserId);
      readMeta(nextUserId);
      subscribe();
      syncAll();
      return;
    }
    if (currentOwner !== nextUserId || (globalOwner && globalOwner !== nextUserId) || signedOutSinceLastSession) {
      switchingOwner = true;
      clearUnownedLocalData(nextUserId);
      say('Previous account data cleared from this device. Reopening to load the selected account…');
      // Reload resets each app's in-memory models before any money sync can run.
      setTimeout(() => location.reload(), 60);
      return;
    }

    localStorage.setItem(GLOBAL_OWNER_KEY, nextUserId);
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

  window.addEventListener('shared-remote-reset-session-revoked', event => {
    const detail = event.detail || {};
    if (!userId || detail.userId !== userId) return;
    const marker = detail.markers && detail.markers[APP_ID];
    if (marker?.id && applyResetLocally(marker, userId)) {
      reloadAfterReset(marker, userId);
      return;
    }
    // Even when this app was not in the reset scope, other sessions are revoked.
    // Preserve its account data and settings, but require a new sign-in.
    const localDeviceId = localStorage.getItem(DEVICE_ID_KEY) || '';
    const remoteIds = Object.values(detail.markers || {})
      .filter(m => m?.id && m.deviceId && m.deviceId !== localDeviceId)
      .map(m => String(m.id));
    forceSignOutForRemoteReset(userId, remoteIds);
  });

  window.addEventListener('shared-app-reset-detected', event => {
    const detail = event.detail || {};
    if (detail.appId !== APP_ID || !detail.marker || !userId) return;
    if (applyResetLocally(detail.marker, userId)) {
      reloadAfterReset(detail.marker, userId);
    }
  });
  window.addEventListener('shared-cloud-reset-start', () => {
    ready = false;
    queued.clear();
    clearTimeout(timer);
  });
  window.addEventListener('shared-cloud-reset-failed', () => {
    if (userId) syncAll();
  });
  window.addEventListener('storage', event => {
    if (event.key !== '__shared_reset_notice_v1__' || !event.newValue) return;
    try {
      const notice = JSON.parse(event.newValue);
      if (Array.isArray(notice.apps) && notice.apps.includes(APP_ID) && notice.userId === userId) syncAll();
    } catch {}
  });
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
