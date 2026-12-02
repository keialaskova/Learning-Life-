/* Shared account UI for Working Life + LifeLog. Public publishable key only. */
(() => {
  const URL = 'https://myfloagvfezyzingzalm.supabase.co';
  const KEY = 'sb_publishable_bMglm0BEn9zLLYXndSUF2w_QpdpH-Zt';
  const APP = location.pathname.toLowerCase().includes('lifelog') ? 'LifeLog' : 'Working Life';
  const DEVICE_ID_KEY = '__shared_device_id_v1__';
  let sharedDeviceId = localStorage.getItem(DEVICE_ID_KEY);
  if (!sharedDeviceId) {
    sharedDeviceId = (window.crypto?.randomUUID ? window.crypto.randomUUID() : ('device-' + Date.now() + '-' + Math.random().toString(36).slice(2)));
    localStorage.setItem(DEVICE_ID_KEY, sharedDeviceId);
  }
  window.__sharedDeviceId = sharedDeviceId;

  if (!window.supabase?.createClient) {
    console.error('Supabase client library is unavailable. Check the CDN connection.');
    return;
  }
  const client = window.supabase.createClient(URL, KEY, {
    auth: { storageKey: 'working_life_auth_v1', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  window.sharedSupabase = client;

  const css = document.createElement('style');
  css.textContent = `
    #sharedAuthLauncher{display:none!important}
    #sharedAuthPanel{position:fixed;inset:0;z-index:99999;background:#1118;display:none;align-items:center;justify-content:center;padding:18px;font-family:system-ui}
    #sharedAuthPanel.open{display:flex}
    #sharedAuthCard{box-sizing:border-box;width:min(100%,390px);max-height:90vh;overflow:auto;background:#fff;color:#24312d;border-radius:20px;padding:22px;box-shadow:0 16px 50px #0003}
    #sharedAuthCard h2{margin:0 0 6px;font-size:21px}
    #sharedAuthCard p{margin:0 0 16px;color:#66736d;font-size:13px;line-height:1.45}
    #sharedAuthCard label{display:block;font-size:12px;font-weight:650;margin:12px 0 5px}
    #sharedAuthCard input{box-sizing:border-box;width:100%;padding:12px;border:1px solid #d8dfdb;border-radius:11px;font:15px system-ui;background:#fff;color:#1d2924}
    #sharedAuthActions{display:flex;gap:8px;margin-top:16px}
    #sharedAuthActions button{flex:1;border:0;border-radius:11px;padding:12px;font-weight:650;font-size:13px}
    #sharedAuthLogin{background:#29463d;color:#fff}
    #sharedAuthSignup{background:#eaf0ec;color:#253b35}
    #sharedAuthClose{float:right;border:0;background:transparent;font-size:22px;color:#68736d}
    #sharedAuthStatus{min-height:18px;margin-top:12px;color:#53665d;font-size:12px;overflow-wrap:anywhere}
    #sharedAccountSettings{margin:16px 0;padding:16px;border:1px solid #e7d9cc;border-radius:16px;background:#fffaf5;color:#553d32}
    #sharedAccountSettings h2{margin:0 0 6px;font-size:18px}
    #sharedAccountSettings p{margin:5px 0 12px;font-size:13px;overflow-wrap:anywhere}
    #sharedAccountSettings button{border:0;border-radius:10px;padding:10px 14px;margin:3px 6px 3px 0;font:600 13px system-ui}
    #sharedAccountSettings .primary{background:#29463d;color:#fff}
    #sharedAccountSettings .secondary{background:#f0e8df;color:#493a31}
  `;
  document.head.appendChild(css);

  const launcher = document.createElement('button');
  launcher.id = 'sharedAuthLauncher';
  launcher.type = 'button';
  launcher.textContent = '☁ Shared account';
  const panel = document.createElement('div');
  panel.id = 'sharedAuthPanel';
  panel.innerHTML = `
    <section id="sharedAuthCard" role="dialog" aria-modal="true" aria-label="Shared account">
      <button id="sharedAuthClose" type="button" aria-label="Close">×</button>
      <h2>Working Life + LifeLog</h2>
      <p>Use the same account in both apps. Signing in loads that account's cloud records. Guest records on this device are cleared and are not uploaded.</p>
      <label for="sharedAuthEmail">Email</label>
      <input id="sharedAuthEmail" type="email" autocomplete="email" placeholder="you@example.com">
      <label for="sharedAuthPassword">Password</label>
      <input id="sharedAuthPassword" type="password" autocomplete="current-password" minlength="8" placeholder="Your password">
      <div id="sharedAuthActions">
        <button id="sharedAuthLogin" type="button">Sign in</button>
        <button id="sharedAuthSignup" type="button">Create account</button>
      </div>
      <div id="sharedAuthStatus" aria-live="polite"></div>
    </section>`;
  document.body.append(panel);
  const $ = id => document.getElementById(id);
  const say = message => { $('sharedAuthStatus').textContent = message; };
  const open = () => { panel.classList.add('open'); say(''); };
  const close = () => panel.classList.remove('open');
  launcher.addEventListener('click', open);
  $('sharedAuthClose').addEventListener('click', close);
  panel.addEventListener('click', e => { if (e.target === panel) close(); });

  function getCredentials() {
    const email = $('sharedAuthEmail').value.trim();
    const password = $('sharedAuthPassword').value;
    if (!email || !password) { say('Enter your email and password.'); return null; }
    if (password.length < 8) { say('Password must be at least 8 characters.'); return null; }
    return { email, password };
  }
  $('sharedAuthLogin').addEventListener('click', async () => {
    const credentials = getCredentials(); if (!credentials) return;
    say('Checking current account…');
    try {
      const { data: current } = await client.auth.getSession();
      const currentEmail = current?.session?.user?.email?.toLowerCase();
      if (current?.session && currentEmail && currentEmail !== credentials.email.toLowerCase()) {
        say('Switching account…');
        const { error: signOutError } = await client.auth.signOut({ scope: 'local' });
        if (signOutError) throw signOutError;
      }
      say('Signing in…');
      const { error } = await client.auth.signInWithPassword(credentials);
      say(error ? error.message : 'Signed in successfully. Your account data is loading.');
    } catch (error) { say(error.message || 'Could not switch accounts.'); }
  });
  $('sharedAuthSignup').addEventListener('click', async () => {
    const credentials = getCredentials(); if (!credentials) return;
    say('Preparing account creation…');
    try {
      const { data: current } = await client.auth.getSession();
      if (current?.session) {
        // Supabase sign-up while another user is signed in can leave the old session active.
        // End only this browser session first; other devices remain signed in.
        const { error: signOutError } = await client.auth.signOut({ scope: 'local' });
        if (signOutError) throw signOutError;
      }
      say('Creating account…');
      const { data, error } = await client.auth.signUp({
        ...credentials, options: { emailRedirectTo: location.href.split('#')[0] }
      });
      say(error ? error.message : (data.session ? 'Account created and signed in. Your new account data is loading.' : 'Account created. Check your email to confirm, then sign in to load your new account data.'));
    } catch (error) { say(error.message || 'Could not create the account.'); }
  });

  const RESET_NOTICE_KEY = '__shared_reset_notice_v1__';
  const RESET_LABELS = {
    'lifelog': 'LifeLog data',
    'working-life': 'Working Life data',
    'both': "both apps' data"
  };
  let resetDialogBusy = false;
  function closeResetDialog() {
    const overlay = document.getElementById('sharedCloudResetDialog');
    if (overlay) overlay.remove();
    resetDialogBusy = false;
  }
  function showResetDialog(scope, email) {
    closeResetDialog();
    const overlay = document.createElement('div');
    overlay.id = 'sharedCloudResetDialog';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:100001;background:#101815b8;display:flex;align-items:center;justify-content:center;padding:18px;font-family:system-ui';
    overlay.innerHTML = `<section role="dialog" aria-modal="true" aria-labelledby="sharedCloudResetTitle" style="box-sizing:border-box;width:min(100%,410px);max-height:90vh;overflow:auto;background:#fff;color:#25322c;border-radius:18px;padding:22px;box-shadow:0 16px 50px #0004">
      <h2 id="sharedCloudResetTitle" style="font-size:20px;margin:0 0 8px">Reset ${RESET_LABELS[scope]}?</h2>
      <p style="font-size:13px;line-height:1.5;color:#5e6b64;margin:0 0 12px">This permanently deletes ${RESET_LABELS[scope]} from this account's cloud storage. Other devices will be signed out when they reconnect and must sign in again. This device stays signed in. Your account, login, theme, and app preferences are kept.</p>
      <label for="sharedCloudResetPassword" style="display:block;font-size:12px;font-weight:650;margin:12px 0 5px">Confirm your account password (${email})</label>
      <input id="sharedCloudResetPassword" type="password" autocomplete="current-password" style="box-sizing:border-box;width:100%;padding:12px;border:1px solid #ccd6d0;border-radius:10px;font:15px system-ui" placeholder="Account password">
      <label for="sharedCloudResetWord" style="display:block;font-size:12px;font-weight:650;margin:12px 0 5px">Type RESET to confirm</label>
      <input id="sharedCloudResetWord" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" style="box-sizing:border-box;width:100%;padding:12px;border:1px solid #ccd6d0;border-radius:10px;font:15px system-ui" placeholder="RESET">
      <p id="sharedCloudResetStatus" aria-live="polite" style="min-height:18px;font-size:12px;color:#8a3d31;overflow-wrap:anywhere;margin:10px 0 0"></p>
      <div style="display:flex;gap:8px;margin-top:14px">
        <button id="sharedCloudResetCancel" type="button" style="flex:1;border:0;border-radius:10px;padding:12px;background:#edf1ee;color:#263a31;font-weight:650">Cancel</button>
        <button id="sharedCloudResetConfirm" type="button" disabled style="flex:1;border:0;border-radius:10px;padding:12px;background:#8b3d32;color:#fff;font-weight:650;opacity:.5">Delete data</button>
      </div>
    </section>`;
    document.body.append(overlay);
    const password = overlay.querySelector('#sharedCloudResetPassword');
    const word = overlay.querySelector('#sharedCloudResetWord');
    const confirm = overlay.querySelector('#sharedCloudResetConfirm');
    const status = overlay.querySelector('#sharedCloudResetStatus');
    const cancel = overlay.querySelector('#sharedCloudResetCancel');
    const updateButton = () => {
      confirm.disabled = resetDialogBusy || !password.value || word.value !== 'RESET';
      confirm.style.opacity = confirm.disabled ? '.5' : '1';
    };
    password.addEventListener('input', updateButton);
    word.addEventListener('input', updateButton);
    cancel.addEventListener('click', closeResetDialog);
    overlay.addEventListener('click', event => { if (event.target === overlay && !resetDialogBusy) closeResetDialog(); });
    confirm.addEventListener('click', async () => {
      if (resetDialogBusy || !password.value || word.value !== 'RESET') return;
      resetDialogBusy = true;
      updateButton();
      cancel.disabled = true;
      status.style.color = '#53665d';
      status.textContent = 'Verifying password…';
      try {
        const { data: before, error: beforeError } = await client.auth.getSession();
        if (beforeError || before?.session?.user?.email?.toLowerCase() !== email.toLowerCase()) {
          throw new Error('Your signed-in account changed. Close this window and try again.');
        }
        const userId = before.session.user.id;
        const { data: verified, error: verifyError } = await client.auth.signInWithPassword({ email, password: password.value });
        if (verifyError || verified?.user?.id !== userId) throw new Error('Password verification failed. No data was deleted.');

        window.__cloudResetInProgress = true;
        window.dispatchEvent(new CustomEvent('shared-cloud-reset-start'));
        status.textContent = 'Signing out other devices…';
        const { error: revokeError } = await client.auth.signOut({ scope: 'others' });
        if (revokeError) throw new Error('Could not sign out other devices: ' + revokeError.message);

        status.textContent = 'Deleting the selected cloud data…';
        const { data: result, error: resetError } = await client.rpc('reset_account_app_data', { p_scope: scope, p_current_device_id: window.__sharedDeviceId });
        if (resetError) throw new Error('Cloud reset was not executed. Run RESET-DATA-SUPABASE-SETUP.sql in Supabase SQL Editor first. Details: ' + resetError.message);
        const apps = Array.isArray(result?.apps) ? result.apps : (scope === 'both' ? ['working-life','lifelog'] : [scope]);
        const resetMarkerId = result?.id || '';
        try {
          localStorage.setItem(RESET_NOTICE_KEY, JSON.stringify({ id: resetMarkerId, userId, apps, createdAt: result?.createdAt || new Date().toISOString() }));
        } catch (noticeError) { console.warn('Could not broadcast reset notice through local storage; the cloud marker remains authoritative.', noticeError); }
        status.textContent = 'Reset complete. Reloading this app…';
        alert('Reset completed. This device stays signed in. Other devices will clear the selected data and sign out when they reconnect; they must sign in again before continuing.');
        location.reload();
      } catch (error) {
        window.__cloudResetInProgress = false;
        window.dispatchEvent(new CustomEvent('shared-cloud-reset-failed'));
        status.style.color = '#8a3d31';
        status.textContent = 'Reset not completed: ' + (error.message || 'Unknown error.');
        resetDialogBusy = false;
        cancel.disabled = false;
        updateButton();
      }
    });
    setTimeout(() => password.focus(), 30);
  }
  window.requestCloudReset = async function(scope) {
    if (!['lifelog','working-life','both'].includes(scope)) return;
    const { data, error } = await client.auth.getSession();
    const email = data?.session?.user?.email;
    if (error || !email) {
      alert('Please sign in before resetting account data.');
      return;
    }
    showResetDialog(scope, email);
  };

  function settingsHost() {
    return APP === 'LifeLog'
      ? document.querySelector('#page-settings')
      : document.querySelector('#settingsScreen');
  }
  function ensureSettingsCard(session) {
    const host = settingsHost();
    if (!host) return;
    let card = document.getElementById('sharedAccountSettings');
    if (!card) {
      card = document.createElement('section');
      card.id = 'sharedAccountSettings';
      card.innerHTML = `<h2>Shared account</h2>
        <p id="sharedAccountSettingsStatus">Checking sign-in status…</p>
        <button type="button" class="primary" id="sharedAccountSettingsLogin">Sign in / Create account</button>
        <button type="button" class="secondary" id="sharedAccountSettingsLogout" hidden>Sign out</button>
        <button type="button" class="secondary" id="sharedAccountResetConnection">Reconnect sync</button>`;
      host.appendChild(card);
      $('sharedAccountSettingsLogin').addEventListener('click', open);
      $('sharedAccountResetConnection').addEventListener('click', async () => { const b=$('sharedAccountResetConnection'); b.disabled=true; b.textContent='Reconnecting…'; try { const {data,error}=await client.auth.refreshSession(); if(error) throw error; window.dispatchEvent(new CustomEvent('local-money-changed')); $('sharedAccountSettingsStatus').textContent=data.session?'Connection refreshed. Sync will retry now.':'Please sign in again to sync.'; } catch(e) { $('sharedAccountSettingsStatus').textContent='Reconnect failed: '+e.message; } finally { b.disabled=false; b.textContent='Reconnect sync'; } });
      $('sharedAccountSettingsLogout').addEventListener('click', async () => {
        $('sharedAccountSettingsStatus').textContent = 'Signing out…';
        const { error } = await client.auth.signOut({ scope: 'local' });
        if (error) $('sharedAccountSettingsStatus').textContent = error.message;
      });
    } else if (card.parentElement !== host) {
      host.appendChild(card);
    }
    const email = session?.user?.email;
    $('sharedAccountSettingsStatus').textContent = email
      ? 'Signed in as ' + email
      : 'Not signed in. Sign in to use your account in both apps.';
    $('sharedAccountSettingsLogin').textContent = email ? 'Manage account' : 'Sign in / Create account';
    $('sharedAccountSettingsLogout').hidden = !email;
  }
  function update(session) {
    const email = session?.user?.email;
    launcher.textContent = '☁ Shared account';
    window.__sharedSession = session || null;
    ensureSettingsCard(session);
    window.dispatchEvent(new CustomEvent('shared-auth-change', { detail: { session, app: APP } }));
  }
  client.auth.getSession().then(({ data, error }) => {
    if (error) console.error(error);
    update(data?.session || null);
  });
  client.auth.onAuthStateChange((_event, session) => update(session));
  // Do not observe the whole document: updating the settings card creates childList
  // mutations and can cause an endless MutationObserver loop on mobile browsers.
})();
