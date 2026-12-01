/* Shared account controls for Working Life + LifeLog. Browser-safe publishable key only. */
(() => {
  const SUPABASE_URL = 'https://myfloagvfezyzingzalm.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_bMglm0BEn9zLLYXndSUF2w_QpdpH-Zt';
  const APP_LABEL = document.documentElement.dataset.appName || (location.pathname.toLowerCase().includes('lifelog') ? 'LifeLog' : 'Working Life');
  if (!window.supabase?.createClient) { console.error('Supabase client library did not load.'); return; }
  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  window.sharedSupabase = client;
  const css = document.createElement('style');
  css.textContent = `
    #sharedAuthPanel{position:fixed;inset:0;z-index:99999;background:#1118;display:none;align-items:center;justify-content:center;padding:18px;font-family:system-ui}
    #sharedAuthPanel.open{display:flex}
    #sharedAuthCard{box-sizing:border-box;width:min(100%,390px);max-height:90vh;overflow:auto;background:#fff;color:#24312d;border-radius:20px;padding:22px;box-shadow:0 16px 50px #0003}
    #sharedAuthCard h2{margin:0 0 6px;font-size:21px} #sharedAuthCard p{margin:0 0 16px;color:#66736d;font-size:13px;line-height:1.45}
    #sharedAuthCard label{display:block;font-size:12px;font-weight:650;margin:12px 0 5px}
    #sharedAuthCard input{box-sizing:border-box;width:100%;padding:12px;border:1px solid #d8dfdb;border-radius:11px;font:15px system-ui;background:#fff;color:#1d2924}
    #sharedAuthActions{display:flex;gap:8px;margin-top:16px} #sharedAuthActions button{flex:1;border:0;border-radius:11px;padding:12px;font-weight:650;font-size:13px}
    #sharedAuthLogin{background:#253b35;color:#fff} #sharedAuthSignup{background:#eaf0ec;color:#253b35}
    #sharedAuthClose{float:right;border:0;background:transparent;font-size:22px;color:#68736d}
    #sharedAuthStatus{min-height:18px;margin-top:12px;color:#53665d;font-size:12px;overflow-wrap:anywhere}
    #sharedAccountCard{margin:14px 0;padding:16px;border:1px solid var(--line,#e4ddd2);border-radius:16px;background:var(--surface,#fff)}
    #sharedAccountCard h2{margin:0 0 6px;font-size:1.05rem} #sharedAccountStatus{font-size:.9rem;opacity:.8;overflow-wrap:anywhere;margin:6px 0 12px}
    #sharedAccountActions{display:flex;gap:8px;flex-wrap:wrap} #sharedAccountActions button{padding:10px 14px;border-radius:11px;border:1px solid var(--line,#ddd);font:inherit;font-weight:600}
    #sharedAccountSignIn{background:var(--primary,#253b35);color:#fff} #sharedAccountSignOut{background:transparent;color:inherit}
  `;
  document.head.appendChild(css);
  const panel=document.createElement('div'); panel.id='sharedAuthPanel';
  panel.innerHTML=`<section id="sharedAuthCard" role="dialog" aria-modal="true" aria-label="Shared account"><button id="sharedAuthClose" type="button" aria-label="Close">×</button><h2>Connect your apps</h2><p>Use the same account for Working Life and LifeLog. Your existing records remain on this device. Real-time record synchronization is a separate next step.</p><label for="sharedAuthEmail">Email</label><input id="sharedAuthEmail" type="email" autocomplete="email" placeholder="you@example.com"><label for="sharedAuthPassword">Password</label><input id="sharedAuthPassword" type="password" autocomplete="current-password" minlength="8" placeholder="At least 8 characters"><div id="sharedAuthActions"><button id="sharedAuthLogin" type="button">Sign in</button><button id="sharedAuthSignup" type="button">Create account</button></div><div id="sharedAuthStatus" aria-live="polite"></div></section>`;
  document.body.appendChild(panel);
  const $=id=>document.getElementById(id), say=t=>$('sharedAuthStatus').textContent=t;
  const open=()=>{panel.classList.add('open');say('');}, close=()=>panel.classList.remove('open');
  $('sharedAuthClose').addEventListener('click',close); panel.addEventListener('click',e=>{if(e.target===panel)close();});
  function credentials(){const email=$('sharedAuthEmail').value.trim(),password=$('sharedAuthPassword').value;if(!email||!password){say('Enter your email and password.');return null;}if(password.length<8){say('Password must be at least 8 characters.');return null;}return {email,password};}
  $('sharedAuthLogin').addEventListener('click',async()=>{const c=credentials();if(!c)return;say('Signing in…');const {error}=await client.auth.signInWithPassword(c);say(error?error.message:'Signed in successfully.');if(!error)setTimeout(close,650);});
  $('sharedAuthSignup').addEventListener('click',async()=>{const c=credentials();if(!c)return;say('Creating account…');const {data,error}=await client.auth.signUp({...c,options:{emailRedirectTo:location.href.split('#')[0]}});say(error?error.message:(data.session?'Account created and signed in.':'Check your email to confirm your account, then return here to sign in.'));});
  function host(){return APP_LABEL==='LifeLog'?document.querySelector('#page-settings'):document.querySelector('.settings-list');}
  function installCard(){const target=host();if(!target||$('sharedAccountCard'))return;const card=document.createElement('section');card.id='sharedAccountCard';card.innerHTML='<h2>Shared Account</h2><p id="sharedAccountStatus">Checking account…</p><div id="sharedAccountActions"><button id="sharedAccountSignIn" type="button">Sign in / Create account</button><button id="sharedAccountSignOut" type="button" hidden>Sign out</button></div>';target.appendChild(card);$('sharedAccountSignIn').addEventListener('click',open);$('sharedAccountSignOut').addEventListener('click',async()=>{$('sharedAccountStatus').textContent='Signing out…';const {error}=await client.auth.signOut();if(error)$('sharedAccountStatus').textContent='Sign out failed: '+error.message;});}
  function update(session){installCard();const email=session?.user?.email,status=$('sharedAccountStatus'),signin=$('sharedAccountSignIn'),signout=$('sharedAccountSignOut');if(status&&signin&&signout){status.textContent=email?'Signed in as '+email:'Not signed in. Sign in to use the same account in both apps.';signin.textContent=email?'Manage account':'Sign in / Create account';signout.hidden=!email;}window.dispatchEvent(new CustomEvent('shared-auth-change',{detail:{session,app:APP_LABEL}}));}
  client.auth.getSession().then(({data,error})=>{if(error)console.error(error);update(data?.session||null);});
  client.auth.onAuthStateChange((_event,session)=>update(session));
  new MutationObserver(installCard).observe(document.body,{childList:true,subtree:true}); installCard();
})();
