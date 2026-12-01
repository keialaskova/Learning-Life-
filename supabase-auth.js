/* Shared account UI for Working Life + LifeLog. Public publishable key only. */
(() => {
  const URL = 'https://myfloagvfezyzingzalm.supabase.co';
  const KEY = 'sb_publishable_bMglm0BEn9zLLYXndSUF2w_QpdpH-Zt';
  const APP = location.pathname.toLowerCase().includes('lifelog') ? 'LifeLog' : 'Working Life';

  if (!window.supabase?.createClient) {
    console.error('Supabase client library is unavailable. Check the CDN connection.');
    return;
  }
  const client = window.supabase.createClient(URL, KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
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
    say('Signing in…');
    const { error } = await client.auth.signInWithPassword(credentials);
    say(error ? error.message : 'Signed in successfully.');
  });
  $('sharedAuthSignup').addEventListener('click', async () => {
    const credentials = getCredentials(); if (!credentials) return;
    say('Creating account…');
    const { data, error } = await client.auth.signUp({
      ...credentials, options: { emailRedirectTo: location.href.split('#')[0] }
    });
    say(error ? error.message : (data.session ? 'Account created and signed in.' : 'Check your email to confirm your account, then sign in.'));
  });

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
        const { error } = await client.auth.signOut();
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
