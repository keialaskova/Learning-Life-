/* Shared Level Up: shared, idempotent XP ledger for Learning Life and LifeLog. */
(() => {
  'use strict';
  const APP = document.currentScript?.dataset.app || 'working-life';
  const QUEUE_PREFIX = 'levelup_pending_v2:';
  const LEVELS = [
    { level: 1, name: 'Beginner', xp: 0 },
    { level: 2, name: 'Explorer', xp: 100 },
    { level: 3, name: 'Learner', xp: 300 },
    { level: 4, name: 'Achiever', xp: 600 },
    { level: 5, name: 'Rising Star', xp: 1000 },
    { level: 6, name: 'Strategist', xp: 1500 },
    { level: 7, name: 'Master', xp: 2200 },
    { level: 8, name: 'Legend', xp: 3000 },
  ];
  const BADGES = [
    ['first-step', 'First Step', 'Complete your first task', e => e.some(x => x.event_type === 'task_completed')],
    ['consistency', 'Consistency', 'Complete a habit on 7 different days', e => new Set(e.filter(x => x.event_type === 'habit_completed').map(x => x.activity_day)).size >= 7],
    ['knowledge', 'Knowledge', 'Complete 10 Bible readings', e => e.filter(x => x.event_type === 'bible_reading').length >= 10],
    ['smart-saver', 'Smart Saver', 'Reach a savings target', e => e.some(x => x.event_type === 'savings_milestone')],
    ['time-keeper', 'Time Keeper', 'Complete your first work session', e => e.some(x => x.event_type === 'work_session_completed')],
    ['life-explorer', 'Life Explorer', 'Record 20 daily activities', e => e.filter(x => x.event_type === 'life_activity_recorded').length >= 20],
  ];
  const $ = id => document.getElementById(id);
  const client = () => window.sharedSupabase || null;
  let userId = null, events = [], busy = false;
  const queueKey = uid => QUEUE_PREFIX + uid;
  const dateLocal = value => {
    const d = value ? new Date(value) : new Date();
    const valid = Number.isNaN(d.getTime()) ? new Date() : d;
    return `${valid.getFullYear()}-${String(valid.getMonth()+1).padStart(2,'0')}-${String(valid.getDate()).padStart(2,'0')}`;
  };
  const safe = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const number = n => Math.max(0, Number(n) || 0).toLocaleString();
  const xpFor = type => ({task_completed:10,habit_completed:5,daily_tasks_bonus:25,goal_completed:100,journal_entry:5,bible_reading:10,savings_milestone:50,work_session_completed:10,life_activity_recorded:5}[type] || 0);
  const getQueue = uid => { try { const v = JSON.parse(localStorage.getItem(queueKey(uid)) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
  const setQueue = (uid, rows) => localStorage.setItem(queueKey(uid), JSON.stringify(rows));
  const activeEvents = () => events.filter(row => !row.is_reversed);
  function levelAt(total) { let current = LEVELS[0], next = null; for (const level of LEVELS) { if (total >= level.xp) current = level; else { next = level; break; } } return { current, next }; }
  function setText(id, value) { const node = $(id); if (node) node.textContent = value; }
  function render() {
    const active = activeEvents();
    const total = active.reduce((sum, row) => sum + (Number(row.xp) || 0), 0);
    const { current, next } = levelAt(total);
    const progress = next ? Math.max(0, Math.min(100, ((total-current.xp)/(next.xp-current.xp))*100)) : 100;
    setText('levelupHomeXp', `${number(total)} XP · Level ${current.level} ${current.name}`);
    setText('levelupHomeNext', next ? `${number(next.xp-total)} XP to ${next.name}` : 'Top level reached');
    const homeBar = $('levelupHomeBar'); if (homeBar) homeBar.style.width = `${progress}%`;
    setText('levelupLevel', `Level ${current.level} · ${current.name}`);
    setText('levelupTotalXp', `${number(total)} XP`);
    setText('levelupProgressLabel', next ? `${number(total-current.xp)} / ${number(next.xp-current.xp)} XP` : 'Maximum level reached');
    setText('levelupNextLevel', next ? `${number(next.xp-total)} XP to Level ${next.level} · ${next.name}` : 'You have reached Legend');
    const pageBar = $('levelupProgressBar'); if (pageBar) pageBar.style.width = `${progress}%`;
    const earned = BADGES.filter(b => b[3](active));
    const badgeHost = $('levelupBadges');
    if (badgeHost) badgeHost.innerHTML = BADGES.map(b => `<article class="levelup-badge ${earned.some(x=>x[0]===b[0])?'earned':''}"><span class="levelup-badge-icon">${earned.some(x=>x[0]===b[0])?'🏅':'🔒'}</span><div><b>${safe(b[1])}</b><small>${safe(b[2])}</small></div><strong>${earned.some(x=>x[0]===b[0])?'Earned':'Locked'}</strong></article>`).join('');
    const history = $('levelupHistory');
    if (history) history.innerHTML = events.length ? events.slice().sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,30).map(e=>`<div class="levelup-history-row ${e.is_reversed?'reversed':''}"><div><b>${safe(String(e.detail || e.event_type).slice(0,100))}</b><small>${safe(e.activity_day || '')} · ${safe(e.source_app === 'lifelog' ? 'LifeLog' : 'Learning Life')}${e.is_reversed?' · Reversed':''}</small></div><strong>${e.is_reversed?'−':'+'}${number(e.xp)} XP</strong></div>`).join('') : '<p class="levelup-empty">No XP yet. Complete a task or record an activity to begin.</p>';
    const stats = $('levelupStats');
    if (stats) {
      const count = type => active.filter(e=>e.event_type===type).length;
      stats.innerHTML = [['Tasks',count('task_completed')],['Habits',count('habit_completed')],['Goals',count('goal_completed')],['Journal entries',count('journal_entry')],['Bible readings',count('bible_reading')],['Life records',count('life_activity_recorded')],['Work sessions',count('work_session_completed')]].map(([label,value])=>`<div class="levelup-stat"><b>${number(value)}</b><small>${label}</small></div>`).join('');
    }
    const target = $('levelupSavingsTarget');
    let prefs = {}; try { prefs = JSON.parse(localStorage.getItem('learningLifeLevelUpSettingsV1') || '{}') || {}; } catch {}
    if (target && prefs.savingsTarget && document.activeElement !== target) target.value = prefs.savingsTarget;
    if (!userId) setText('levelupStatus', 'Sign in to save and sync your Level Up progress across both apps.');
    else if (!navigator.onLine) setText('levelupStatus', 'Offline · new XP changes are queued on this device and will sync when connected.');
    else setText('levelupStatus', 'Your XP is shared between Learning Life and LifeLog. Rest days never remove XP.');
  }
  async function postItem(item) {
    const db = client();
    if (!db) throw new Error('Supabase is unavailable.');
    if (item.action === 'reverse') {
      const { error } = await db.rpc('reverse_levelup_xp', { p_event_key: item.event_key });
      if (error) throw error;
      return;
    }
    const { error } = await db.rpc('award_levelup_xp', {
      p_event_key: item.event_key,
      p_event_type: item.event_type,
      p_source_app: item.source_app,
      p_detail: item.detail,
      p_activity_day: item.activity_day,
      p_occurred_at: item.occurred_at,
    });
    if (error) throw error;
  }
  async function flushQueue(uid) {
    const db = client(); if (!db || !uid || busy || !navigator.onLine) return;
    busy = true;
    try {
      const pending = getQueue(uid), keep = [];
      for (const item of pending) {
        try { await postItem(item); }
        catch (error) { keep.push(item); console.warn('Queued Level Up change remains pending:', error); }
      }
      setQueue(uid, keep);
    } finally { busy = false; }
  }
  async function refresh() {
    const db = client();
    if (!db) { userId = null; events = []; render(); return; }
    try {
      const { data, error } = await db.auth.getSession();
      if (error) throw error;
      const uid = data.session?.user?.id || null;
      if (!uid) { userId = null; events = []; render(); return; }
      userId = uid;
      await flushQueue(uid);
      const result = await db.from('levelup_xp_events').select('event_type,xp,detail,activity_day,created_at,source_app,is_reversed').eq('user_id',uid).order('created_at',{ascending:false}).limit(2000);
      if (result.error) throw result.error;
      if (userId !== uid) return;
      events = result.data || []; render();
    } catch (error) {
      console.warn('Level Up sync:', error);
      setText('levelupStatus', 'Level Up is temporarily unavailable. Your existing app records are unchanged.');
      render();
    }
  }
  async function currentUid() {
    if (userId) return userId;
    const db = client(); if (!db) return null;
    try { const { data } = await db.auth.getSession(); userId = data.session?.user?.id || null; } catch {}
    return userId;
  }
  async function award(type, sourceId, detail, occurredAt, explicitEventKey) {
    if (!xpFor(type) || sourceId === undefined || sourceId === null || sourceId === '') return false;
    const uid = await currentUid(); if (!uid) return false;
    const at = occurredAt ? new Date(occurredAt) : new Date();
    const validAt = Number.isNaN(at.getTime()) ? new Date() : at;
    const eventKey = String(explicitEventKey || `${APP}:${type}:${String(sourceId)}`).slice(0,200);
    const item = {
      action: 'award', event_key: eventKey, event_type: type, source_app: APP,
      detail: String(detail || type.replaceAll('_',' ')).slice(0,160),
      activity_day: dateLocal(validAt), occurred_at: validAt.toISOString(),
    };
    if (!navigator.onLine) {
      const q = getQueue(uid); if (!q.some(x=>x.action==='award' && x.event_key===eventKey)) { q.push(item); setQueue(uid,q); }
      render(); return true;
    }
    try { await postItem(item); if (userId === uid) await refresh(); return true; }
    catch (error) {
      const q = getQueue(uid); if (!q.some(x=>x.action==='award' && x.event_key===eventKey)) { q.push(item); setQueue(uid,q); }
      console.warn('XP award queued:', error); setText('levelupStatus','XP could not sync yet. It has been queued on this device.'); return false;
    }
  }
  async function reverseEvent(eventKey) {
    if (!eventKey) return false;
    const uid = await currentUid(); if (!uid) return false;
    const item = { action: 'reverse', event_key: String(eventKey).slice(0,200) };
    if (!navigator.onLine) {
      const q = getQueue(uid); if (!q.some(x=>x.action==='reverse' && x.event_key===item.event_key)) { q.push(item); setQueue(uid,q); }
      render(); return true;
    }
    try { await postItem(item); if (userId === uid) await refresh(); return true; }
    catch (error) {
      const q = getQueue(uid); if (!q.some(x=>x.action==='reverse' && x.event_key===item.event_key)) { q.push(item); setQueue(uid,q); }
      console.warn('XP reversal queued:', error); setText('levelupStatus','XP reversal is waiting to sync.'); return false;
    }
  }
  function setSavingsTarget() {
    const input = $('levelupSavingsTarget'); if (!input) return;
    const target = Number(input.value);
    if (!(target > 0)) { setText('levelupSavingsStatus','Enter a target greater than ₱0.'); return; }
    let prefs={};try{prefs=JSON.parse(localStorage.getItem('learningLifeLevelUpSettingsV1')||'{}')||{};}catch{};prefs.savingsTarget=Math.round(target*100)/100;localStorage.setItem('learningLifeLevelUpSettingsV1',JSON.stringify(prefs));
    setText('levelupSavingsStatus','Savings target saved. A badge and XP are recorded when your saved amount reaches it.');
    checkSavingsMilestone();
  }
  function checkSavingsMilestone() {
    if (APP !== 'working-life') return;
    let prefs={};try{prefs=JSON.parse(localStorage.getItem('learningLifeLevelUpSettingsV1')||'{}')||{};}catch{};const target = Number(prefs.savingsTarget || 0);
    if (!(target > 0)) return;
    let rows=[]; try { const raw=JSON.parse(localStorage.getItem('learningLifeSavings')||'[]'); rows=Array.isArray(raw)?raw:[]; } catch {}
    const total = rows.reduce((sum,row) => sum + Number(row.amount||0),0);
    const sourceId = 'first-savings-target';
    const eventKey = `${APP}:savings_milestone:${sourceId}`;
    if (total >= target) award('savings_milestone',sourceId,`Reached savings target ₱${target.toLocaleString('en-PH')}`,new Date(),eventKey);
    else reverseEvent(eventKey);
  }
  window.LevelUp = { award, reverseEvent, refresh, checkSavingsMilestone, app: APP };
  $('levelupSavingsSave')?.addEventListener('click', setSavingsTarget);
  window.addEventListener('shared-auth-change', () => { userId = null; events = []; refresh(); });
  window.addEventListener('online', () => { if(userId) flushQueue(userId).then(refresh); });
  window.addEventListener('levelup-open', refresh);
  window.addEventListener('shared-app-data-updated', event => { if (APP === 'working-life' && event.detail?.appId === 'working-life' && (event.detail?.keys || []).some(key => ['learningLifeSavings','learningLifeLevelUpSettingsV1'].includes(key))) checkSavingsMilestone(); });
  if (client()) client().auth.getSession().then(refresh).catch(() => render()); else render();
})();
