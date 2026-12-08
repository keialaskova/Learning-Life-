/* Shared Money Sync v3 — account/reset-marker guarded shared transactions. */
(() => {
  'use strict';
  const TABLE = 'shared_money_transactions';
  const APP_DATA_TABLE = 'user_app_data';
  const RESET_KEY = '__account_reset_marker_v1__';
  const RESET_APPLIED_PREFIX = '__shared_app_reset_applied_v1__:';
  const client = window.sharedSupabase;
  const adapter = window.moneySyncAdapter;
  if (!client || !adapter) {
    console.error('Shared money sync could not start: app adapter or Supabase client missing.');
    return;
  }
  let authUserId = null;
  let appDataReadyUserId = null;
  let activeUserId = null;
  let channel = null;
  let busy = false;
  let queued = false;
  let applying = false;
  let accountReady = false;
  let resetting = false;

  const localDate = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const status = message => {
    const el = document.getElementById('sharedAccountSettingsStatus');
    if (el) el.textContent = message;
  };
  const toRow = (t, uid) => ({
    user_id: uid,
    origin_app: adapter.app,
    reset_marker_id: localStorage.getItem(RESET_APPLIED_PREFIX + adapter.app + ':' + uid) || null,
    origin_transaction_id: String(t.originId || t.id),
    kind: t.kind,
    description: t.description || '',
    amount: Number(t.amount || 0),
    wallet: t.wallet || '',
    from_wallet: t.from || '',
    to_wallet: t.to || '',
    transaction_date: t.date || localDate(),
    updated_at: t.updatedAt || new Date().toISOString(),
    is_deleted: !!t.isDeleted
  });

  async function getResetMarkers(uid) {
    const { data, error } = await client.from(APP_DATA_TABLE)
      .select('app_id,payload,updated_at')
      .eq('user_id', uid)
      .eq('data_key', RESET_KEY);
    if (error) throw error;
    const markers = {};
    for (const row of (data || [])) {
      const marker = row.payload && typeof row.payload === 'object' ? row.payload : {};
      if (marker.id) markers[row.app_id] = {
        id: String(marker.id),
        at: Date.parse(marker.createdAt || row.updated_at) || 0,
        deviceId: marker.deviceId ? String(marker.deviceId) : ''
      };
    }
    return markers;
  }
  function markerApplied(appId, uid, marker) {
    return !marker || localStorage.getItem(RESET_APPLIED_PREFIX + appId + ':' + uid) === marker.id;
  }
  async function syncNow() {
    if (!activeUserId || !accountReady || resetting || window.__cloudResetInProgress) return;
    if (busy) { queued = true; return; }
    const syncingUser = activeUserId;
    busy = true;
    queued = false;
    try {
      const markers = await getResetMarkers(syncingUser);
      if (activeUserId !== syncingUser || resetting || window.__cloudResetInProgress) return;
      const localDeviceId = localStorage.getItem('__shared_device_id_v1__') || '';
      let completedResetIds = [];
      try { const v = JSON.parse(localStorage.getItem('__shared_remote_reset_session_done_v1__:' + syncingUser) || '[]'); if (Array.isArray(v)) completedResetIds = v.map(String); } catch {}
      const doneSet = new Set(completedResetIds);
      const hasPendingRemoteReset = Object.entries(markers).some(([appId, marker]) =>
        marker.deviceId && marker.deviceId !== localDeviceId && !markerApplied(appId, syncingUser, marker) && !doneSet.has(marker.id)
      );
      if (hasPendingRemoteReset) {
        resetting = true;
        window.dispatchEvent(new CustomEvent('shared-remote-reset-session-revoked', { detail: { userId: syncingUser, markers } }));
        return;
      }
      // Do not upload any local money while an app's reset marker has not been applied locally.
      const ownMarker = markers[adapter.app];
      if (ownMarker && !markerApplied(adapter.app, syncingUser, ownMarker)) {
        window.dispatchEvent(new CustomEvent('shared-app-reset-detected', { detail: { appId: adapter.app, marker: ownMarker, userId: syncingUser } }));
        return;
      }
      const local = adapter.getTransactions().filter(t => t.originApp === adapter.app && !t.isSyncedCopy);
      if (local.length) {
        const rows = local.map(t => toRow(t, syncingUser));
        if (activeUserId !== syncingUser || resetting || window.__cloudResetInProgress) return;
        const { error } = await client.from(TABLE).upsert(rows, {
          onConflict: 'user_id,origin_app,origin_transaction_id'
        });
        if (error) throw error;
      }
      const { data, error } = await client.from(TABLE).select('*').eq('user_id', syncingUser);
      if (error) throw error;
      if (activeUserId !== syncingUser || resetting || window.__cloudResetInProgress) return;
      // Ignore transactions created before an account-wide or app-specific reset marker.
      const visibleRows = (data || []).filter(row => {
        const marker = markers[row.origin_app];
        return !marker || (Date.parse(row.updated_at) || 0) > marker.at;
      });
      applying = true;
      adapter.applyRemote(visibleRows);
      applying = false;
      status('Signed in · Money sync is up to date.');
    } catch (e) {
      applying = false;
      console.error('Shared money sync failed:', e);
      status('Signed in · Money sync needs attention: ' + (e.message || 'Check Supabase setup.'));
    } finally {
      busy = false;
      if (queued && activeUserId && accountReady && !resetting) syncNow();
    }
  }
  function stopSync() {
    accountReady = false;
    activeUserId = null;
    queued = false;
    if (channel) { client.removeChannel(channel); channel = null; }
  }
  function startSync(uid) {
    if (!uid || uid !== authUserId || resetting || window.__cloudResetInProgress) return;
    if (activeUserId === uid && accountReady) return;
    stopSync();
    activeUserId = uid;
    accountReady = true;
    channel = client.channel('shared-money-' + uid)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: TABLE, filter: 'user_id=eq.' + uid
      }, payload => {
        if (activeUserId !== uid) return;
        // Re-fetch after inserts, updates, and deletes; adapters reconcile stale synced copies.
        syncNow();
      })
      .subscribe();
    syncNow();
  }

  window.addEventListener('local-money-changed', () => {
    if (!applying && activeUserId && accountReady) syncNow();
  });
  window.addEventListener('shared-cloud-reset-start', () => {
    resetting = true;
    stopSync();
  });
  window.addEventListener('shared-cloud-reset-failed', () => {
    resetting = false;
    if (authUserId && appDataReadyUserId === authUserId) startSync(authUserId);
  });
  window.addEventListener('shared-app-reset-detected', () => {
    // app-data-sync will apply the marker and reload the page; do not upload in the meantime.
    resetting = true;
    stopSync();
  });
  window.addEventListener('shared-auth-change', event => {
    authUserId = event.detail?.session?.user?.id || null;
    if (!authUserId) {
      appDataReadyUserId = null;
      stopSync();
      status('Not signed in. Sign in to sync money between both apps.');
    } else {
      if (activeUserId && activeUserId !== authUserId) stopSync();
      if (appDataReadyUserId === authUserId) startSync(authUserId);
    }
  });
  window.addEventListener('shared-app-data-ready', event => {
    const detail = event.detail || {};
    if (detail.appId !== adapter.app || !detail.userId) return;
    appDataReadyUserId = detail.userId;
    resetting = false;
    if (detail.userId === authUserId) startSync(detail.userId);
  });

  client.auth.getSession().then(({ data, error }) => {
    if (error) console.error('Could not read session for money sync:', error);
    authUserId = data?.session?.user?.id || null;
    if (!authUserId) { appDataReadyUserId = null; stopSync(); }
    else if (appDataReadyUserId === authUserId) startSync(authUserId);
  }).catch(error => console.error('Could not initialize money sync:', error));
})();
