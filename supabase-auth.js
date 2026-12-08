/* Shared account UI for Working Life + LifeLog. Public publishable key only. */
(() => {
  const SUPABASE_URL = 'https://myfloagvfezyzingzalm.supabase.co';
  const KEY = 'sb_publishable_bMglm0BEn9zLLYXndSUF2w_QpdpH-Zt';
  const APP = (document.currentScript?.dataset.app || (location.pathname.toLowerCase().includes('lifelog') ? 'lifelog' : 'working-life')) === 'lifelog' ? 'LifeLog' : 'Working Life';
  function readAuthCallbackParams() {
    const params = new URLSearchParams();
    const search = new URLSearchParams(location.search);
    const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
    for (const [key, value] of search) params.set(key, value);
    for (const [key, value] of hash) params.set(key, value);
    return params;
  }
  const authCallbackParams = readAuthCallbackParams();
  function readAuthCallbackError() {
    const code = (authCallbackParams.get('error_code') || authCallbackParams.get('error') || '').toLowerCase();
    const description = (authCallbackParams.get('error_description') || '').replace(/\+/g, ' ').trim();
    if (!code && !description) return '';
    if (/expired|otp_expired|token_expired|invalid|access_denied/.test(code + ' ' + description.toLowerCase())) {
      return 'This password-reset link is invalid, expired, or already used. Request a new reset link and open the newest email.';
    }
    return description ? 'Account link could not be verified: ' + description : 'Account link could not be verified. Request a new link and try again.';
  }
  const authCallbackError = readAuthCallbackError();
  const isRecoveryCallback = (authCallbackParams.get('type') || '').toLowerCase() === 'recovery' && Boolean(authCallbackParams.get('access_token') || authCallbackParams.get('refresh_token') || authCallbackParams.get('code') || authCallbackParams.get('token_hash'));
  function clearAuthCallbackParams() {
    try {
      const url = new URL(location.href);
      ['code','error','error_code','error_description','type','token_hash'].forEach(key => url.searchParams.delete(key));
      url.hash = '';
      history.replaceState({}, document.title, url.pathname + (url.search ? url.search : ''));
    } catch (error) { console.warn('Could not clean authentication callback URL:', error); }
  }
  function getAuthRedirectUrl() {
    const url = new URL(location.href);
    url.search = '';
    url.hash = '';
    return url.href;
  }
  const DEVICE_ID_KEY = '__shared_device_id_v1__';
  let sharedDeviceId = localStorage.getItem(DEVICE_ID_KEY);
  if (!sharedDeviceId) {
    sharedDeviceId = (window.crypto?.randomUUID ? window.crypto.randomUUID() : ('device-' + Date.now() + '-' + Math.random().toString(36).slice(2)));
    localStorage.setItem(DEVICE_ID_KEY, sharedDeviceId);
  }
  window.__sharedDeviceId = sharedDeviceId;

  if (!window.supabase?.createClient) {
    console.error('Supabase client library is unavailable. Check the CDN connection.');
    const fallback = document.createElement('section');
    fallback.id = 'supabaseClientFallback';
    fallback.setAttribute('role', 'alert');
    fallback.style.cssText = 'position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;overflow:auto;padding:24px;background:linear-gradient(180deg,#b8e9fb,#ffeedf 48%,#ffe9d8);color:#55372c;font:15px/1.5 system-ui;text-align:center';
    fallback.innerHTML = '<div style="width:min(100%,390px);padding:28px 22px;border:1px solid #e5cabb;border-radius:24px;background:#fffaf3;box-shadow:0 14px 35px #79503420"><h1 style="margin:0 0 8px;font-size:25px">Account connection needed ♡</h1><p style="margin:0 0 16px">Connect to the internet, then reload so we can securely check your account.</p><button type="button" style="border:0;border-radius:999px;padding:13px 24px;background:#e67d8e;color:white;font-weight:800" onclick="location.reload()">Try again</button></div>';
    document.body.append(fallback);
    return;
  }
  const client = window.supabase.createClient(SUPABASE_URL, KEY, {
    auth: { storageKey: 'working_life_auth_v1', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' }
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

    #accountLoginGate{position:fixed;inset:0;z-index:100000;display:flex;align-items:stretch;justify-content:center;overflow-y:auto;overscroll-behavior:contain;padding:calc(18px + env(safe-area-inset-top)) 18px calc(18px + env(safe-area-inset-bottom));background:linear-gradient(180deg,#b8e9fb 0%,#dff5fb 25%,#ffeedf 43%,#ffe9d8 100%);color:#55372c;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    #accountLoginGate[hidden]{display:none!important}
    #accountLoginGate *{box-sizing:border-box}
    #accountLoginGate .login-shell{width:min(100%,440px);min-height:100%;margin:auto;display:flex;flex-direction:column;justify-content:center;gap:12px;padding:10px 0}
    #accountLoginGate .login-brand{text-align:center;padding:4px 0 0}
    #accountLoginGate .login-brand h1{margin:0;font-size:clamp(27px,7vw,36px);line-height:1.1;font-weight:900;letter-spacing:-.035em;color:#57372b}
    #accountLoginGate .login-brand h1 span{color:#df8291}
    #accountLoginGate .login-brand p{margin:7px 0 0;color:#78594b;font-size:13px;font-weight:650}
    #accountLoginGate .login-art{height:clamp(105px,25vw,150px);display:flex;align-items:center;justify-content:center;margin:0 auto;width:100%;pointer-events:none}
    #accountLoginGate .login-art img{max-width:min(76%,300px);max-height:100%;width:auto;height:auto;object-fit:contain;filter:drop-shadow(0 7px 9px rgba(104,67,47,.10))}
    #accountLoginGate .login-intro{text-align:center;margin:0 0 2px}
    #accountLoginGate .login-intro h2{margin:0 0 4px;font-size:clamp(25px,6vw,31px);font-weight:900;letter-spacing:-.03em;color:#59392d}
    #accountLoginGate .login-intro p{margin:0;color:#7b5b4d;font-size:14px;line-height:1.4}
    #accountLoginGate .login-card{width:100%;border:1px solid rgba(220,166,139,.56);border-radius:25px;padding:clamp(18px,5vw,25px);background:rgba(255,251,244,.94);box-shadow:0 14px 35px rgba(119,78,53,.12);backdrop-filter:blur(8px)}
    #accountLoginGate .login-field{display:block;margin:0 0 13px}
    #accountLoginGate [hidden]{display:none!important}
    #accountLoginGate .login-field label{display:block;margin:0 0 6px;font-size:13px;font-weight:800;color:#5d3d30}
    #accountLoginGate .login-field input{position:relative;z-index:2;pointer-events:auto;user-select:text;-webkit-user-select:text;touch-action:manipulation;width:100%;min-height:48px;border:1px solid #e2cfc1;border-radius:14px;padding:12px 14px;background:#fffaf6;color:#493328;font:inherit;font-size:15px;outline:none}
    #accountLoginGate .login-field input:focus{border-color:#df8291;box-shadow:0 0 0 3px rgba(223,130,145,.18)}
    #accountLoginGate .login-password-row{display:flex;gap:7px;align-items:center}
    #accountLoginGate .login-password-row input{flex:1;min-width:0}
    #accountLoginGate .login-toggle{flex:none;min-height:44px;border:1px solid #e6d2c7;border-radius:12px;background:#fff2eb;color:#714f43;padding:0 11px;font-size:12px;font-weight:750}
    #accountLoginGate .login-main-button{width:100%;min-height:52px;border:0;border-radius:999px;background:linear-gradient(135deg,#e98190,#e56f83);color:#fff;font-size:17px;font-weight:850;box-shadow:0 6px 14px rgba(209,102,122,.18);margin-top:4px}
    #accountLoginGate .login-main-button:disabled{opacity:.62}
    #accountLoginGate .login-alt-row{display:flex;justify-content:center;align-items:center;gap:7px;flex-wrap:wrap;margin-top:13px}
    #accountLoginGate .login-link{border:0;background:transparent;color:#c56879;text-decoration:underline;text-underline-offset:3px;padding:7px 8px;font-weight:750;font-size:13px}
    #accountLoginGate .login-secondary{width:100%;min-height:48px;border:1.5px solid #df8291;border-radius:999px;background:transparent;color:#634133;font-size:15px;font-weight:800;margin-top:8px}
    #accountLoginGate .login-separator{display:flex;align-items:center;gap:12px;margin:12px 0 2px;color:#8b6b5d;font-size:12px;font-weight:800}
    #accountLoginGate .login-separator:before,#accountLoginGate .login-separator:after{content:"";height:1px;flex:1;background:#e4cfc2}
    #accountLoginGate .login-status{min-height:18px;margin:12px 0 0;color:#805246;font-size:12px;line-height:1.45;text-align:center;overflow-wrap:anywhere}
    #accountLoginGate .login-status.error{color:#a33f46}
    #accountLoginGate #accountLoginOtpCode{text-align:center;letter-spacing:.35em;font-size:22px;font-weight:850;font-variant-numeric:tabular-nums}
    #accountLoginGate .login-foot{text-align:center;color:#805f50;font-size:12px;padding:1px 0 0}
    #accountLoginGate .login-foot span{color:#cf7888;font-weight:800}
    #accountLoginGate .login-checking{display:flex;align-items:center;justify-content:center;gap:10px;min-height:46px;color:#795b4e;font-weight:700;font-size:14px}
    #accountLoginGate .login-spinner{width:18px;height:18px;border:2px solid #e9cfc1;border-top-color:#df8291;border-radius:50%;animation:accountLoginSpin .8s linear infinite}
    @keyframes accountLoginSpin{to{transform:rotate(360deg)}}
    @media(min-width:700px){#accountLoginGate{padding-top:24px;padding-bottom:24px}#accountLoginGate .login-shell{max-width:460px}}
    @media(max-height:700px){#accountLoginGate .login-shell{justify-content:flex-start;gap:8px}#accountLoginGate .login-art{height:90px}#accountLoginGate .login-card{padding:16px}#accountLoginGate .login-field{margin-bottom:9px}}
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
      <p>Use the same email and password in both apps. Each app keeps its own signed-in session on this device.</p>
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
  const open = () => { if (window.__authInitialized && !window.__sharedSession) { showLoginGate('login'); return; } panel.classList.add('open'); say(''); };
  const close = () => panel.classList.remove('open');

  const loginGate = document.createElement('section');
  loginGate.id = 'accountLoginGate';
  loginGate.setAttribute('role', 'dialog');
  loginGate.setAttribute('aria-modal', 'true');
  loginGate.setAttribute('aria-label', APP + ' account sign in');
  const loginArt = APP === 'LifeLog' ? 'assets/bubu-dudu/stickers/33_study_both.png' : 'assets/stickers/01_bubu_dudu_hug.png';
  const loginTitle = APP === 'LifeLog' ? 'LifeLog' : 'Learning Life';
  const loginTagline = APP === 'LifeLog' ? 'Your everyday story, one moment at a time ♡' : 'Your daily life companion ♡';
  const loginPromise = APP === 'LifeLog' ? 'Keep your everyday moments connected.' : 'A little progress each day adds up.';
  loginGate.innerHTML = `
    <div class="login-shell">
      <header class="login-brand"><h1>${loginTitle} <span>♡</span></h1><p>${loginTagline}</p></header>
      <div class="login-art"><img src="${loginArt}" alt="Bubu and Dudu" onerror="this.hidden=true"></div>
      <div class="login-intro"><h2 id="accountLoginHeading">Welcome back!</h2><p id="accountLoginSubtitle">${loginPromise}</p></div>
      <form class="login-card" id="accountLoginForm" novalidate>
        <div id="accountLoginChecking" class="login-checking"><span class="login-spinner" aria-hidden="true"></span><span>Checking your account…</span></div>
        <div id="accountLoginCredentials" hidden>
          <label class="login-field" for="accountLoginEmail"><span>Email address</span><input id="accountLoginEmail" type="email" inputmode="email" autocomplete="email" maxlength="254" placeholder="Enter your email" required></label>
          <label class="login-field" id="accountLoginPasswordField" for="accountLoginPassword"><span>Password</span><div class="login-password-row"><input id="accountLoginPassword" type="password" autocomplete="current-password" minlength="8" placeholder="Enter your password"><button class="login-toggle" id="accountLoginPasswordToggle" type="button">Show</button></div></label>
        </div>
        <div id="accountLoginOtp" hidden>
          <label class="login-field" for="accountLoginOtpCode"><span>Six-digit email code</span><input id="accountLoginOtpCode" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" placeholder="000000" aria-label="Six-digit email sign-in code"></label>
        </div>
        <div id="accountLoginRecovery" hidden>
          <label class="login-field" for="accountLoginNewPassword"><span>New password</span><input id="accountLoginNewPassword" type="password" autocomplete="new-password" minlength="8" placeholder="Create a new password"></label>
          <label class="login-field" for="accountLoginConfirmPassword"><span>Confirm new password</span><input id="accountLoginConfirmPassword" type="password" autocomplete="new-password" minlength="8" placeholder="Enter the password again"></label>
        </div>
        <button class="login-main-button" id="accountLoginSubmit" type="submit" hidden disabled>Log in</button>
        <div id="accountLoginLoginActions" class="login-alt-row" hidden><button class="login-link" id="accountLoginForgot" type="button">Forgot password?</button><button class="login-link" id="accountLoginUseCode" type="button">Sign in with email code</button></div>
        <div id="accountLoginSignupActions" hidden><div class="login-separator">or</div><button class="login-secondary" id="accountLoginCreate" type="button">Create account</button></div>
        <div id="accountLoginBackActions" class="login-alt-row" hidden><button class="login-link" id="accountLoginBack" type="button">Back to sign in</button></div>
        <p id="accountLoginStatus" class="login-status" role="status" aria-live="polite"></p>
      </form>
      <footer class="login-foot"><span>♡</span> Your account syncs securely across your signed-in devices.</footer>
    </div>`;
  document.body.append(loginGate);
  document.body.style.overflow = 'hidden';
  let loginMode = 'checking';
  let passwordRecoveryFlow = false;
  function setLoginStatus(message, isError = false) {
    const status = $('accountLoginStatus');
    status.textContent = message || '';
    status.classList.toggle('error', !!isError);
  }
  function showLoginGate(mode = 'login', message = '') {
    loginMode = mode;
    loginGate.hidden = false;
    document.body.style.overflow = 'hidden';
    const checking = $('accountLoginChecking');
    const credentials = $('accountLoginCredentials');
    const recovery = $('accountLoginRecovery');
    const otp = $('accountLoginOtp');
    const loginActions = $('accountLoginLoginActions');
    const signupActions = $('accountLoginSignupActions');
    const backActions = $('accountLoginBackActions');
    const submit = $('accountLoginSubmit');
    const checkingMode = mode === 'checking';
    const emailCodeMode = mode === 'emailCode';
    const verifyEmailCodeMode = mode === 'verifyEmailCode';
    checking.hidden = !checkingMode;
    credentials.hidden = checkingMode || mode === 'updatePassword';
    recovery.hidden = mode !== 'updatePassword';
    otp.hidden = !verifyEmailCodeMode;
    $('accountLoginEmail').readOnly = verifyEmailCodeMode;
    // Explicitly reactivate recovery inputs: some mobile browsers/webviews can
    // retain disabled/read-only state when returning from an email deep link.
    for (const id of ['accountLoginNewPassword','accountLoginConfirmPassword']) {
      const field = $(id);
      field.disabled = false;
      field.readOnly = false;
      field.setAttribute('aria-disabled', 'false');
    }
    loginActions.hidden = mode !== 'login';
    signupActions.hidden = mode !== 'login';
    backActions.hidden = mode === 'login' || mode === 'checking';
    $('accountLoginHeading').textContent = mode === 'signup' ? 'Create your account' : mode === 'forgot' ? 'Reset your password' : mode === 'updatePassword' ? 'Choose a new password' : emailCodeMode ? 'Sign in with email code' : verifyEmailCodeMode ? 'Enter your sign-in code' : mode === 'checking' ? 'Welcome!' : 'Welcome back!';
    $('accountLoginSubtitle').textContent = mode === 'signup' ? 'Start your personal space with one account.' : mode === 'forgot' ? 'We will email you a secure password-reset link.' : mode === 'updatePassword' ? 'Choose a new password for your account.' : emailCodeMode ? 'We will send a one-time code to your email address.' : verifyEmailCodeMode ? 'Enter the six-digit code sent to your email.' : mode === 'checking' ? 'Checking your secure account session.' : loginPromise;
    submit.textContent = mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : mode === 'updatePassword' ? 'Save new password' : emailCodeMode ? 'Send login code' : verifyEmailCodeMode ? 'Verify code & sign in' : 'Log in';
    submit.hidden = checkingMode;
    submit.disabled = checkingMode;
    $('accountLoginPasswordField').hidden = ['forgot','emailCode','verifyEmailCode'].includes(mode);
    $('accountLoginPassword').autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
    setLoginStatus(message);
    if (!checkingMode) setTimeout(() => {
      const target = mode === 'updatePassword' ? $('accountLoginNewPassword') : verifyEmailCodeMode ? $('accountLoginOtpCode') : $('accountLoginEmail');
      if (mode === 'updatePassword') { target.disabled = false; target.readOnly = false; }
      target.focus({preventScroll:true});
    }, 180);
  }
  function hideLoginGate() {
    loginGate.hidden = true;
    document.body.style.overflow = '';
    passwordRecoveryFlow = false;
  }
  $('accountLoginCreate').addEventListener('click', () => showLoginGate('signup'));
  $('accountLoginUseCode').addEventListener('click', () => showLoginGate('emailCode'));
  $('accountLoginOtpCode').addEventListener('input', event => { event.currentTarget.value = event.currentTarget.value.replace(/\D/g, '').slice(0, 6); });
  $('accountLoginForgot').addEventListener('click', () => {
    if (!$('accountLoginEmail').value.trim()) { setLoginStatus('Enter your email address first.'); $('accountLoginEmail').focus(); return; }
    showLoginGate('forgot');
  });
  $('accountLoginBack').addEventListener('click', () => showLoginGate('login'));
  $('accountLoginPasswordToggle').addEventListener('click', () => {
    const input = $('accountLoginPassword');
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    $('accountLoginPasswordToggle').textContent = showing ? 'Show' : 'Hide';
  });
  $('accountLoginForm').addEventListener('submit', async event => {
    event.preventDefault();
    const submit = $('accountLoginSubmit');
    submit.disabled = true;
    try {
      if (loginMode === 'updatePassword') {
        const password = $('accountLoginNewPassword').value;
        const confirm = $('accountLoginConfirmPassword').value;
        if (password.length < 8) throw new Error('Use at least 8 characters for your password.');
        if (password !== confirm) throw new Error('Your passwords do not match.');
        const { error } = await client.auth.updateUser({ password });
        if (error) throw error;
        passwordRecoveryFlow = false;
        $('accountLoginPassword').value = '';
        $('accountLoginNewPassword').value = '';
        $('accountLoginConfirmPassword').value = '';
        // End only this app's local recovery session. The other app and other devices stay signed in.
        const { error: signOutError } = await client.auth.signOut({ scope: 'local' });
        clearAuthCallbackParams();
        if (signOutError) {
          showLoginGate('login', 'Your password was updated. Sign in with your new password. If this page does not return to sign-in, reload the app.');
        } else {
          showLoginGate('login', 'Your password was updated successfully. Please sign in with your new password.');
        }
        $('accountLoginEmail').value = $('accountLoginEmail').value.trim();
        return;
      }
      const email = $('accountLoginEmail').value.trim();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
      if (loginMode === 'forgot') {
        const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: getAuthRedirectUrl() });
        if (error) throw error;
        $('accountLoginEmail').value = email;
        showLoginGate('login', 'If this email belongs to an account, a reset link has been requested. Check Inbox and Spam, and open the newest link in this app.');
        return;
      }
      if (loginMode === 'emailCode') {
        // Existing accounts only: never create a second account through passwordless sign-in.
        const { error } = await client.auth.signInWithOtp({
          email,
          options: { shouldCreateUser: false }
        });
        if (error) throw error;
        $('accountLoginEmail').value = email;
        $('accountLoginOtpCode').value = '';
        showLoginGate('verifyEmailCode', 'A sign-in code has been requested. Check your inbox and spam folder, then enter the six-digit code.');
        return;
      }
      if (loginMode === 'verifyEmailCode') {
        const token = $('accountLoginOtpCode').value.trim();
        if (!/^\d{6}$/.test(token)) throw new Error('Enter the six-digit code from your email.');
        const { data, error } = await client.auth.verifyOtp({ email, token, type: 'email' });
        if (error) throw error;
        if (!data?.session) throw new Error('The code was accepted but no sign-in session was returned. Please try again.');
        update(data.session);
        $('accountLoginPassword').value = '';
        $('accountLoginOtpCode').value = '';
        hideLoginGate();
        return;
      }
      const password = $('accountLoginPassword').value;
      if (password.length < 8) throw new Error('Enter a password with at least 8 characters.');
      if (loginMode === 'signup') {
        const { data, error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: getAuthRedirectUrl() } });
        if (error) throw error;
        if (data?.session) {
          update(data.session);
          setLoginStatus('Account created. Opening your app…');
          hideLoginGate();
        } else {
          showLoginGate('login', 'Account created. Check your email to confirm your address, then sign in here.');
          $('accountLoginEmail').value = email;
        }
      } else {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        update(data?.session || null);
        if (data?.session) hideLoginGate();
        else setLoginStatus('Sign-in completed, but no session was returned. Try again.');
      }
    } catch (error) {
      setLoginStatus(error?.message || 'Unable to complete that request. Please try again.', true);
    } finally {
      if (!loginGate.hidden) submit.disabled = false;
    }
  });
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
    if (window.__offlineMode) return;
    const email = session?.user?.email;
    launcher.textContent = '☁ Shared account';
    window.__sharedSession = session || null;
    ensureSettingsCard(session);
    window.dispatchEvent(new CustomEvent('shared-auth-change', { detail: { session, app: APP } }));
    if (session && !passwordRecoveryFlow) hideLoginGate();
    else if (!session && window.__authInitialized) showLoginGate('login');
  }
  window.__authInitialized = false;
  window.__authSessionCheckComplete = false;
  // Subscribe before getSession() so recovery events emitted during URL detection cannot be missed.
  client.auth.onAuthStateChange((event, session) => {
    if (window.__offlineMode) return;
    if (event === 'PASSWORD_RECOVERY') {
      passwordRecoveryFlow = true;
      window.__sharedSession = session || null;
      ensureSettingsCard(session);
      window.dispatchEvent(new CustomEvent('shared-auth-change', { detail: { session, app: APP } }));
      if (session?.user?.email) $('accountLoginEmail').value = session.user.email;
      showLoginGate('updatePassword', 'Choose a new password to finish recovering your account.');
      return;
    }
    if (event === 'SIGNED_OUT') passwordRecoveryFlow = false;
    window.__authInitialized = true;
    update(session);
  });
  client.auth.getSession().then(({ data, error }) => {
    if (window.__offlineMode) return;
    window.__authSessionCheckComplete = true;
    window.__authInitialized = true;
    if (error) {
      console.error(error);
      const authErrorText = `${error?.name || ''} ${error?.message || error || ''}`;
      if (window.__offlineAuthAvailable && (error?.status === 0 || /failed to fetch|network|timeout|offline|connection|load failed|internet|err_internet_disconnected|networkerror/i.test(authErrorText))) {
        window.__authNetworkError = authErrorText || 'Network unavailable';
        return;
      }
      showLoginGate('login', 'Could not check your saved session. Check your connection and sign in again.');
      return;
    }
    const session = data?.session || null;
    // Fallback: detect the recovery callback from the original URL in case the SDK
    // processed the URL before this page subscribed to PASSWORD_RECOVERY.
    if (session && isRecoveryCallback) {
      passwordRecoveryFlow = true;
      window.__sharedSession = session;
      ensureSettingsCard(session);
      window.dispatchEvent(new CustomEvent('shared-auth-change', { detail: { session, app: APP } }));
      if (session?.user?.email) $('accountLoginEmail').value = session.user.email;
      showLoginGate('updatePassword', 'Choose a new password to finish recovering your account.');
      clearAuthCallbackParams();
      return;
    }
    update(session);
    if (!session) {
      const callbackMessage = authCallbackError || (isRecoveryCallback ? 'This password-reset link could not be verified. Request a new reset link and open the newest email.' : 'Sign in to continue.');
      showLoginGate('login', callbackMessage);
      if (authCallbackError || isRecoveryCallback) clearAuthCallbackParams();
    }
  }).catch(error => {
    if (window.__offlineMode) return;
    window.__authSessionCheckComplete = true;
    window.__authInitialized = true;
    console.error('Could not initialize account session:', error);
    const authErrorText = `${error?.name || ''} ${error?.message || error || ''}`;
    if (window.__offlineAuthAvailable && (error?.status === 0 || /failed to fetch|network|timeout|offline|connection|load failed|internet|err_internet_disconnected|networkerror/i.test(authErrorText))) {
      window.__authNetworkError = authErrorText || 'Network unavailable';
      return;
    }
    showLoginGate('login', 'Could not check your account session. Check your connection and try again.');
  });
  // Do not observe the whole document: updating the settings card creates childList
  // mutations and can cause an endless MutationObserver loop on mobile browsers.
})();
