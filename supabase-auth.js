/* Shared Supabase sign-in for Working Life + LifeLog. Publishable key only. */
(() => {
  const SUPABASE_URL = 'https://myfloagvfezyzingzalm.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_bMglm0BEn9zLLYXndSUF2w_QpdpH-Zt';
  const APP_LABEL = document.documentElement.dataset.appName || (location.pathname.toLowerCase().includes('lifelog') ? 'LifeLog' : 'Working Life');
  if (!window.supabase || !window.supabase.createClient) { console.error('Supabase JS library did not load.'); return; }
  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  window.sharedSupabase = client;
  const style = document.createElement('style');
  style.textContent = `
  #sharedAuthLauncher{position:fixed;right:16px;bottom:calc(78px + env(safe-area-inset-bottom));z-index:99990;border:0;border-radius:999px;padding:11px 15px;background:#253b35;color:#fff;font:600 13px system-ui;box-shadow:0 5px 18px #0002}
  #sharedAuthPanel{position:fixed;inset:0;z-index:99999;background:#1118;display:none;align-items:center;justify-content:center;padding:18px;font-family:system-ui}
  #sharedAuthPanel.open{display:flex}
  #sharedAuthCard{width:min(100%,390px);background:#fff;color:#24312d;border-radius:20px;padding:22px;box-shadow:0 16px 50px #0003}
  #sharedAuthCard h2{margin:0 0 6px;font-size:21px} #sharedAuthCard p{margin:0 0 16px;color:#66736d;font-size:13px;line-height:1.45}
  #sharedAuthCard label{display:block;font-size:12px;font-weight:650;margin:12px 0 5px}
  #sharedAuthCard input{box-sizing:border-box;width:100%;padding:12px;border:1px solid #d8dfdb;border-radius:11px;font:15px system-ui;background:#fff;color:#1d2924}
  #sharedAuthActions{display:flex;gap:8px;margin-top:16px} #sharedAuthActions button{flex:1;border:0;border-radius:11px;padding:12px;font-weight:650;font-size:13px}
  #sharedAuthLogin{background:#253b35;color:#fff} #sharedAuthSignup{background:#eaf0ec;color:#253b35}
  #sharedAuthClose{float:right;border:0;background:transparent;font-size:22px;color:#68736d}
  #sharedAuthStatus{min-height:18px;margin-top:12px;color:#53665d;font-size:12px;overflow-wrap:anywhere}
  #sharedAuthSignout{display:none;margin-top:12px;width:100%;padding:10px;border:1px solid #d8dfdb;border-radius:10px;background:#fff;color:#394b43}
  `;
  document.head.appendChild(style);
  const launcher=document.createElement('button'); launcher.id='sharedAuthLauncher'; launcher.type='button'; launcher.textContent='☁ Connect';
  const panel=document.createElement('div'); panel.id='sharedAuthPanel'; panel.innerHTML=`<section id="sharedAuthCard" role="dialog" aria-modal="true" aria-label="Shared account"><button id="sharedAuthClose" type="button" aria-label="Close">×</button><h2>Connect your apps</h2><p>Use the same account for Working Life and LifeLog. Your existing local records stay on this device until synchronization is added.</p><label for="sharedAuthEmail">Email</label><input id="sharedAuthEmail" type="email" autocomplete="email" placeholder="you@example.com"><label for="sharedAuthPassword">Password</label><input id="sharedAuthPassword" type="password" autocomplete="current-password" minlength="8" placeholder="At least 8 characters"><div id="sharedAuthActions"><button id="sharedAuthLogin" type="button">Sign in</button><button id="sharedAuthSignup" type="button">Create account</button></div><div id="sharedAuthStatus" aria-live="polite"></div><button id="sharedAuthSignout" type="button">Sign out</button></section>`;
  document.body.append(launcher,panel);
  const $=id=>document.getElementById(id); const status=t=>$('sharedAuthStatus').textContent=t;
  launcher.addEventListener('click',()=>panel.classList.add('open')); $('sharedAuthClose').addEventListener('click',()=>panel.classList.remove('open'));
  panel.addEventListener('click',e=>{if(e.target===panel)panel.classList.remove('open')});
  function credentials(){const email=$('sharedAuthEmail').value.trim();const password=$('sharedAuthPassword').value;if(!email||!password){status('Enter your email and password.');return null}if(password.length<8){status('Password must be at least 8 characters.');return null}return {email,password}}
  $('sharedAuthLogin').addEventListener('click',async()=>{const c=credentials();if(!c)return;status('Signing in…');const {error}=await client.auth.signInWithPassword(c);status(error?error.message:'Signed in successfully.');});
  $('sharedAuthSignup').addEventListener('click',async()=>{const c=credentials();if(!c)return;status('Creating your account…');const {data,error}=await client.auth.signUp({...c,options:{emailRedirectTo:location.href.split('#')[0]}});status(error?error.message:(data.session?'Account created and signed in.':'Check your email to confirm your account, then return here to sign in.'));});
  $('sharedAuthSignout').addEventListener('click',async()=>{const {error}=await client.auth.signOut();status(error?error.message:'Signed out.');});
  client.auth.getSession().then(({data})=>update(data.session));
  client.auth.onAuthStateChange((_event,session)=>update(session));
  function update(session){const email=session?.user?.email;launcher.textContent=email?'☁ '+email:'☁ Connect';$('sharedAuthSignout').style.display=email?'block':'none';if(email)status('Connected as '+email);window.dispatchEvent(new CustomEvent('shared-auth-change',{detail:{session,app:APP_LABEL}}));}
})();
