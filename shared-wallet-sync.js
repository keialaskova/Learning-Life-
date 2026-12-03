/* Shared Wallet Directory v1
   Learning Life is the writer. LifeLog is a read-only consumer.
   Requires shared_wallets SQL setup and the existing shared Supabase auth flow. */
(() => {
  'use strict';
  const TABLE = 'shared_wallets';
  const APP_DATA_TABLE = 'user_app_data';
  const RESET_KEY = '__account_reset_marker_v1__';
  const RESET_APPLIED_PREFIX = '__shared_app_reset_applied_v1__:';
  const client = window.sharedSupabase;
  const adapter = window.walletSyncAdapter;
  if (!client || !adapter) {
    console.error('Wallet sync not started: Supabase client or wallet adapter is missing.');
    return;
  }

  let authUserId = null;
  let appDataReadyUserId = null;
  let activeUserId = null;
  let channel = null;
  let busy = false;
  let queued = false;
  let resetting = false;
  let accountReady = false;

  function status(message) {
    const node = document.getElementById('sharedWalletSyncStatus');
    if (node) node.textContent = message;
  }
  async function getResetMarkers(uid) {
    const { data, error } = await client.from(APP_DATA_TABLE)
      .select('app_id,payload,updated_at').eq('user_id', uid).eq('data_key', RESET_KEY);
    if (error) throw error;
    const markers = {};
    for (const row of data || []) {
      const marker = row.payload && typeof row.payload === 'object' ? row.payload : {};
      if (marker.id) markers[row.app_id] = {
        id: String(marker.id),
        at: Date.parse(marker.createdAt || row.updated_at) || 0,
        deviceId: String(marker.deviceId || '')
      };
    }
    return markers;
  }
  function markerApplied(appId, uid, marker) {
    return !marker || localStorage.getItem(RESET_APPLIED_PREFIX + appId + ':' + uid) === marker.id;
  }
  function asRow(wallet, uid) {
    return {
      user_id: uid,
      wallet_id: String(wallet.id),
      name: String(wallet.name || '').trim(),
      icon: String(wallet.icon || '👛'),
      status: wallet.status === 'deleted' ? 'deleted' : (wallet.status === 'archived' ? 'archived' : 'active'),
      aliases: Array.isArray(wallet.aliases) ? [...new Set(wallet.aliases.map(x => String(x).trim()).filter(Boolean))] : [],
      created_at: wallet.createdAt || new Date().toISOString(),
      updated_at: wallet.updatedAt || wallet.createdAt || new Date().toISOString()
    };
  }
  async function syncNow() {
    if (!activeUserId || !accountReady || resetting || window.__cloudResetInProgress) return;
    if (busy) { queued = true; return; }
    const uid = activeUserId;
    busy = true;
    queued = false;
    try {
      const markers = await getResetMarkers(uid);
      if (activeUserId !== uid || resetting || window.__cloudResetInProgress) return;
      // Only the wallet-owning app applies a local reset marker before publishing.
      // LifeLog is a read-only consumer; resets do not delete the central wallet directory.
      if (adapter.canManage === true) {
        const marker = markers['working-life'];
        if (marker && !markerApplied('working-life', uid, marker)) {
          window.dispatchEvent(new CustomEvent('shared-app-reset-detected', { detail: { appId: 'working-life', marker, userId: uid } }));
          return;
        }
      }
      if (adapter.canManage === true) {
        const local = (adapter.getWallets() || []).filter(w => w && w.id && String(w.name || '').trim());
        const { data: remoteBefore, error: beforeError } = await client.from(TABLE).select('*').eq('user_id', uid);
        if (beforeError) throw beforeError;
        const remoteById = new Map((remoteBefore || []).map(w => [String(w.wallet_id), w]));
        const rows = local.map(w => asRow(w, uid)).filter(row => {
          const remote = remoteById.get(String(row.wallet_id));
          const localAt = Date.parse(row.updated_at) || 0;
          const remoteAt = Date.parse(remote?.updated_at || '') || 0;
          return !remote || localAt >= remoteAt;
        });
        if (rows.length) {
          const { error } = await client.from(TABLE).upsert(rows, { onConflict: 'user_id,wallet_id' });
          if (error) throw error;
        }
        // Wallet removals are represented by status='deleted' tombstones. Never infer a delete from an empty local list.
      }
      const { data, error } = await client.from(TABLE).select('*').eq('user_id', uid).order('created_at', { ascending: true });
      if (error) throw error;
      if (activeUserId !== uid || resetting || window.__cloudResetInProgress) return;
      // Wallet definitions are durable settings, not transaction history. App-data resets
      // must not hide or erase the central wallet directory.
      const visible = data || [];
      adapter.applyWallets(visible);
      status('Wallet list synced from Learning Life.');
      window.dispatchEvent(new CustomEvent('shared-wallets-updated', { detail: { userId: uid, count: visible.length } }));
    } catch (error) {
      console.error('Shared wallet sync failed:', error);
      status('Wallet sync needs attention: ' + (error.message || 'Check Supabase setup.'));
    } finally {
      busy = false;
      if (queued && activeUserId && accountReady && !resetting) syncNow();
    }
  }
  function stop() {
    accountReady = false;
    activeUserId = null;
    queued = false;
    if (channel) { client.removeChannel(channel); channel = null; }
  }
  function start(uid) {
    if (!uid || uid !== authUserId || resetting || window.__cloudResetInProgress) return;
    if (activeUserId === uid && accountReady) return;
    stop();
    activeUserId = uid;
    accountReady = true;
    channel = client.channel('shared-wallets-' + uid)
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLE, filter: 'user_id=eq.' + uid }, () => {
        if (activeUserId === uid) syncNow();
      }).subscribe();
    syncNow();
  }
  window.addEventListener('shared-auth-change', event => {
    authUserId = event.detail?.session?.user?.id || null;
    if (!authUserId) { appDataReadyUserId = null; stop(); status('Sign in to sync wallets between both apps.'); }
    else if (activeUserId && activeUserId !== authUserId) stop();
    else if (appDataReadyUserId === authUserId) start(authUserId);
  });
  window.addEventListener('shared-app-data-ready', event => {
    const detail = event.detail || {};
    if (detail.appId !== adapter.app || !detail.userId) return;
    appDataReadyUserId = detail.userId;
    resetting = false;
    if (detail.userId === authUserId) start(detail.userId);
  });
  window.addEventListener('shared-cloud-reset-start', () => { resetting = true; stop(); });
  window.addEventListener('shared-cloud-reset-failed', () => { resetting = false; if (authUserId && appDataReadyUserId === authUserId) start(authUserId); });
  window.addEventListener('shared-app-reset-detected', () => { resetting = true; stop(); });
  window.addEventListener('local-wallets-changed', () => { if (adapter.canManage === true && activeUserId && accountReady) syncNow(); });
  window.addEventListener('online', () => { if (activeUserId && accountReady) syncNow(); });
  window.addEventListener('focus', () => { if (activeUserId && accountReady) syncNow(); });
  client.auth.getSession().then(({ data, error }) => {
    if (error) console.error('Could not read session for wallet sync:', error);
    authUserId = data?.session?.user?.id || null;
    if (!authUserId) { stop(); status('Sign in to sync wallets between both apps.'); }
    else if (appDataReadyUserId === authUserId) start(authUserId);
  }).catch(error => console.error('Could not initialize wallet sync:', error));
})();
