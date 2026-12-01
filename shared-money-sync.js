/* Shared Money Sync v2 — starts only after account app-data ownership has been established.
   This prevents guest transactions being uploaded during the sign-in transition. */
(() => {
  'use strict';
  const TABLE = 'shared_money_transactions';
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

  const status = message => {
    const el = document.getElementById('sharedAccountSettingsStatus');
    if (el) el.textContent = message;
  };
  const toRow = (t, uid) => ({
    user_id: uid,
    origin_app: adapter.app,
    origin_transaction_id: String(t.originId || t.id),
    kind: t.kind,
    description: t.description || '',
    amount: Number(t.amount || 0),
    wallet: t.wallet || '',
    from_wallet: t.from || '',
    to_wallet: t.to || '',
    transaction_date: t.date || new Date().toISOString().slice(0, 10),
    updated_at: new Date().toISOString()
  });

  async function syncNow() {
    if (!activeUserId || !accountReady) return;
    if (busy) { queued = true; return; }
    const syncingUser = activeUserId;
    busy = true;
    queued = false;
    try {
      const local = adapter.getTransactions().filter(t => t.originApp === adapter.app && !t.isSyncedCopy);
      if (local.length) {
        const rows = local.map(t => toRow(t, syncingUser));
        const { error } = await client.from(TABLE).upsert(rows, {
          onConflict: 'user_id,origin_app,origin_transaction_id'
        });
        if (error) throw error;
      }
      const { data, error } = await client.from(TABLE).select('*').eq('user_id', syncingUser);
      if (error) throw error;
      if (activeUserId !== syncingUser) return;
      applying = true;
      adapter.applyRemote(data || []);
      applying = false;
      status('Signed in · Money sync is up to date.');
    } catch (e) {
      applying = false;
      console.error('Shared money sync failed:', e);
      status('Signed in · Money sync needs attention: ' + (e.message || 'Check Supabase setup.'));
    } finally {
      busy = false;
      if (queued && activeUserId && accountReady) syncNow();
    }
  }
  function stopSync() {
    accountReady = false;
    activeUserId = null;
    queued = false;
    if (channel) { client.removeChannel(channel); channel = null; }
  }
  function startSync(uid) {
    if (!uid || uid !== authUserId) return;
    if (activeUserId === uid && accountReady) return;
    stopSync();
    activeUserId = uid;
    accountReady = true;
    channel = client.channel('shared-money-' + uid)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: TABLE, filter: 'user_id=eq.' + uid
      }, payload => {
        if (payload.eventType === 'DELETE' || activeUserId !== uid) return;
        applying = true;
        try { adapter.applyRemote([payload.new]); }
        finally { applying = false; }
      })
      .subscribe();
    syncNow();
  }

  window.addEventListener('local-money-changed', () => {
    if (!applying && activeUserId && accountReady) syncNow();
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
  // App data sync dispatches this only after guest/local ownership has been cleared
  // and the signed-in account's cloud records have been downloaded.
  window.addEventListener('shared-app-data-ready', event => {
    const detail = event.detail || {};
    if (detail.appId !== adapter.app || !detail.userId) return;
    appDataReadyUserId = detail.userId;
    if (detail.userId === authUserId) startSync(detail.userId);
  });

  client.auth.getSession().then(({ data, error }) => {
    if (error) console.error('Could not read session for money sync:', error);
    authUserId = data?.session?.user?.id || null;
    if (!authUserId) { appDataReadyUserId = null; stopSync(); }
    else if (appDataReadyUserId === authUserId) startSync(authUserId);
  }).catch(error => console.error('Could not initialize money sync:', error));
})();
