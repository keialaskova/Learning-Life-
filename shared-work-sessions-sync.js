/* Shared Work Sessions v1
   LifeLog publishes time-in/time-out records. Learning Life reads them for reports.
   Offline edits/deletions remain queued locally and reconcile by stable session ID + updatedAt. */
(() => {
  'use strict';
  const TABLE = 'shared_work_sessions';
  const APP_DATA_TABLE = 'user_app_data';
  const RESET_KEY = '__account_reset_marker_v1__';
  const RESET_APPLIED_PREFIX = '__shared_app_reset_applied_v1__:';
  const client = window.sharedSupabase;
  const adapter = window.workSessionsSyncAdapter;
  if (!client || !adapter) {
    console.error('Work session sync not started: Supabase client or adapter is missing.');
    return;
  }
  let authUserId = null, appDataReadyUserId = null, activeUserId = null, channel = null;
  let busy = false, queued = false, resetting = false, ready = false;
  function status(message) {
    const node = document.getElementById('sharedWorkSessionsSyncStatus');
    if (node) node.textContent = message;
  }
  async function getResetMarkers(uid) {
    const { data, error } = await client.from(APP_DATA_TABLE).select('app_id,payload,updated_at')
      .eq('user_id', uid).eq('data_key', RESET_KEY);
    if (error) throw error;
    const out = {};
    for (const row of data || []) {
      const p = row.payload && typeof row.payload === 'object' ? row.payload : {};
      if (p.id) out[row.app_id] = { id: String(p.id), at: Date.parse(p.createdAt || row.updated_at) || 0 };
    }
    return out;
  }
  function markerApplied(appId, uid, marker) {
    return !marker || localStorage.getItem(RESET_APPLIED_PREFIX + appId + ':' + uid) === marker.id;
  }
  function validateLocalSession(session) {
    if (!session || !session.id) return 'missing session ID';
    const start = Date.parse(session.timeIn || '');
    if (!Number.isFinite(start)) return 'invalid Time In';
    const end = session.timeOut ? Date.parse(session.timeOut) : null;
    if (session.timeOut && !Number.isFinite(end)) return 'invalid Time Out';
    if (end !== null && end <= start) return 'Time Out is not after Time In';
    const updated = Date.parse(session.updatedAt || new Date().toISOString());
    if (!Number.isFinite(updated)) return 'invalid updated timestamp';
    return '';
  }
  function localRow(session, uid) {
    const issue = validateLocalSession(session);
    if (issue) throw new Error('Skipping work session ' + String(session?.id || '(missing ID)') + ': ' + issue + '.');
    return {
      user_id: uid,
      session_id: String(session.id),
      time_in: new Date(session.timeIn).toISOString(),
      time_out: session.timeOut ? new Date(session.timeOut).toISOString() : null,
      note: String(session.note || ''),
      status: session.deletedAt ? 'deleted' : (session.timeOut ? 'completed' : 'active'),
      updated_at: new Date(session.updatedAt || new Date().toISOString()).toISOString(),
      reset_marker_id: localStorage.getItem(RESET_APPLIED_PREFIX + 'lifelog:' + uid) || null
    };
  }
  function normalizeRow(row) {
    return {
      id: String(row.session_id),
      timeIn: new Date(row.time_in).toISOString(),
      timeOut: row.time_out ? new Date(row.time_out).toISOString() : '',
      note: String(row.note || ''),
      status: row.status || (row.time_out ? 'completed' : 'active'),
      updatedAt: row.updated_at || new Date().toISOString(),
      deletedAt: row.status === 'deleted' ? (row.updated_at || new Date().toISOString()) : ''
    };
  }
  async function syncNow() {
    if (!activeUserId || !ready || resetting || window.__cloudResetInProgress) return;
    if (busy) { queued = true; return; }
    const uid = activeUserId; busy = true; queued = false;
    try {
      const markers = await getResetMarkers(uid);
      if (activeUserId !== uid || resetting || window.__cloudResetInProgress) return;
      const lifeMarker = markers.lifelog;
      // Only the LifeLog publisher needs to apply its own reset before uploading.
      // Learning Life is a read-only report consumer and filters pre-reset rows below.
      if (adapter.canPublish === true && lifeMarker && !markerApplied('lifelog', uid, lifeMarker)) {
        window.dispatchEvent(new CustomEvent('shared-app-reset-detected', { detail: { appId: 'lifelog', marker: lifeMarker, userId: uid } }));
        return;
      }
      const { data: remoteBefore, error: readError } = await client.from(TABLE).select('*').eq('user_id', uid);
      if (readError) throw readError;
      if (activeUserId !== uid || resetting || window.__cloudResetInProgress) return;
      const remoteById = new Map((remoteBefore || []).map(row => [String(row.session_id), row]));
      if (adapter.canPublish === true) {
        const allLocal = (adapter.getSessions() || []).filter(s => s && s.id);
        const invalidLocal = allLocal.filter(s => !!validateLocalSession(s));
        let local = allLocal.filter(s => !validateLocalSession(s));
        if (invalidLocal.length) {
          console.warn('Work session sync skipped ' + invalidLocal.length + ' invalid local session(s). They remain saved on this device for review.');
        }
        // Resolve simultaneous offline clock-ins before hitting the account-level unique active-session index.
        const activeCandidates = [
          ...local.filter(s => !s.deletedAt && !s.timeOut).map(s => ({ id: String(s.id), time: Date.parse(s.timeIn), source: 'local', session: s })),
          ...(remoteBefore || []).filter(r => r.status === 'active' && !r.time_out).map(r => ({ id: String(r.session_id), time: Date.parse(r.time_in) || 0, source: 'remote', row: r }))
        ];
        activeCandidates.sort((a, b) => a.time - b.time || (a.source === 'remote' ? -1 : 1));
        const winner = activeCandidates[0];
        if (winner && activeCandidates.length > 1) {
          const now = new Date().toISOString();
          for (const candidate of activeCandidates.slice(1)) {
            if (candidate.id === winner.id) continue;
            const reason = 'Duplicate active Time In resolved; an earlier active session exists on another device.';
            if (candidate.source === 'local') {
              if (typeof adapter.resolveDuplicateActive === 'function') adapter.resolveDuplicateActive(candidate.id, reason, now);
            } else {
              const tombstone = { ...candidate.row, status: 'deleted', updated_at: now, note: [candidate.row.note, reason].filter(Boolean).join(' · ') };
              const { error: conflictError } = await client.from(TABLE).upsert(tombstone, { onConflict: 'user_id,session_id' });
              if (conflictError) throw conflictError;
              remoteById.set(candidate.id, tombstone);
            }
          }
          local = (adapter.getSessions() || []).filter(s => s && s.id && !validateLocalSession(s));
        }
        const pending = [];
        for (const session of local) {
          const existing = remoteById.get(String(session.id));
          const localAt = Date.parse(session.updatedAt || session.timeIn) || 0;
          const remoteAt = Date.parse(existing?.updated_at || '') || 0;
          if (!existing || localAt >= remoteAt) pending.push(localRow(session, uid));
        }
        if (pending.length) {
          const { error } = await client.from(TABLE).upsert(pending, { onConflict: 'user_id,session_id' });
          if (error) throw error;
        }
      }
      const { data, error } = await client.from(TABLE).select('*').eq('user_id', uid).order('time_in', { ascending: false });
      if (error) throw error;
      if (activeUserId !== uid || resetting || window.__cloudResetInProgress) return;
      const markerAt = lifeMarker?.at || 0;
      const visible = (data || []).filter(row => (Date.parse(row.updated_at) || 0) > markerAt);
      adapter.applyRemote(visible.map(normalizeRow));
      const invalidCount = adapter.canPublish === true
        ? (adapter.getSessions() || []).filter(s => s && s.id && validateLocalSession(s)).length
        : 0;
      status(adapter.canPublish === true
        ? (invalidCount ? `Work sessions synced. ${invalidCount} older record(s) need review on this device.` : 'Work sessions synced.')
        : 'Work reports synced from LifeLog.');
      window.dispatchEvent(new CustomEvent('shared-work-sessions-updated', { detail: { userId: uid, count: visible.filter(x => x.status !== 'deleted').length } }));
    } catch (error) {
      console.error('Work session sync failed:', error);
      status('Work session sync needs attention: ' + (error.message || 'Check Supabase setup.'));
    } finally {
      busy = false;
      if (queued && activeUserId && ready && !resetting) syncNow();
    }
  }
  function stop() {
    ready = false; activeUserId = null; queued = false;
    if (channel) { client.removeChannel(channel); channel = null; }
  }
  function start(uid) {
    if (!uid || uid !== authUserId || resetting || window.__cloudResetInProgress) return;
    if (activeUserId === uid && ready) return;
    stop(); activeUserId = uid; ready = true;
    channel = client.channel('shared-work-sessions-' + uid)
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLE, filter: 'user_id=eq.' + uid }, () => {
        if (activeUserId === uid) syncNow();
      }).subscribe();
    syncNow();
  }
  window.addEventListener('shared-auth-change', event => {
    authUserId = event.detail?.session?.user?.id || null;
    if (!authUserId) { appDataReadyUserId = null; stop(); status('Sign in to sync work sessions.'); }
    else if (activeUserId && activeUserId !== authUserId) stop();
    else if (appDataReadyUserId === authUserId) start(authUserId);
  });
  window.addEventListener('shared-app-data-ready', event => {
    const detail = event.detail || {};
    if (detail.appId !== adapter.app || !detail.userId) return;
    appDataReadyUserId = detail.userId; resetting = false;
    if (detail.userId === authUserId) start(detail.userId);
  });
  window.addEventListener('shared-cloud-reset-start', () => { resetting = true; stop(); });
  window.addEventListener('shared-cloud-reset-failed', () => { resetting = false; if (authUserId && appDataReadyUserId === authUserId) start(authUserId); });
  window.addEventListener('shared-app-reset-detected', () => { resetting = true; stop(); });
  window.addEventListener('local-work-sessions-changed', () => { if (adapter.canPublish === true && activeUserId && ready) syncNow(); });
  window.addEventListener('online', () => { if (activeUserId && ready) syncNow(); });
  window.addEventListener('focus', () => { if (activeUserId && ready) syncNow(); });
  client.auth.getSession().then(({ data, error }) => {
    if (error) console.error('Could not read session for work session sync:', error);
    authUserId = data?.session?.user?.id || null;
    if (!authUserId) stop(); else if (appDataReadyUserId === authUserId) start(authUserId);
  }).catch(error => console.error('Could not initialize work session sync:', error));
})();
