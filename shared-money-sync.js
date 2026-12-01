/* Shared Money Sync v1 — requires the shared Supabase account and the SQL table in SUPABASE-SHARED-MONEY.sql */
(() => {
  const TABLE = 'shared_money_transactions';
  let userId = null, channel = null, busy = false, queued = false, applying = false;
  const client = window.sharedSupabase;
  const adapter = window.moneySyncAdapter;
  if (!client || !adapter) { console.error('Shared money sync could not start: app adapter or Supabase client missing.'); return; }
  const status = message => {
    const el = document.getElementById('sharedAccountSettingsStatus');
    if (el) el.textContent = message;
  };
  const toRow = t => ({
    user_id: userId, origin_app: adapter.app, origin_transaction_id: String(t.id),
    kind: t.kind, description: t.description || '', amount: Number(t.amount || 0),
    wallet: t.wallet || '', from_wallet: t.from || '', to_wallet: t.to || '',
    transaction_date: t.date || new Date().toISOString().slice(0,10),
    updated_at: new Date().toISOString()
  });
  async function syncNow() {
    if (!userId || busy) { queued = true; return; }
    busy = true; queued = false;
    try {
      const local = adapter.getTransactions().filter(t => t.originApp === adapter.app);
      if (local.length) {
        const rows = local.map(toRow);
        const { error } = await client.from(TABLE).upsert(rows, { onConflict: 'user_id,origin_app,origin_transaction_id' });
        if (error) throw error;
      }
      const { data, error } = await client.from(TABLE).select('*').eq('user_id', userId);
      if (error) throw error;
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
      if (queued) syncNow();
    }
  }
  function subscribe() {
    if (channel) client.removeChannel(channel);
    channel = client.channel('shared-money-' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLE, filter: 'user_id=eq.' + userId }, payload => {
        if (payload.eventType === 'DELETE') return;
        applying = true;
        adapter.applyRemote([payload.new]);
        applying = false;
      }).subscribe();
  }
  window.addEventListener('local-money-changed', () => { if (!applying) syncNow(); });
  window.addEventListener('shared-auth-change', e => {
    const next = e.detail?.session?.user?.id || null;
    if (next === userId) return;
    userId = next;
    if (!userId) { if (channel) client.removeChannel(channel); channel = null; status('Not signed in. Sign in to sync money between both apps.'); return; }
    subscribe(); syncNow();
  });
})();
