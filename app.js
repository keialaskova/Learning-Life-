(() => {
 const $ = id => document.getElementById(id);
 const loading = $('loadingScreen'), welcome = $('welcomeScreen'), dashboard = $('dashboardScreen');
 const savedName = localStorage.getItem('learningLifeName') || '';
 const show = screen => [loading,welcome,dashboard].forEach(s => s.classList.toggle('hidden',s !== screen));
 let progress = 0;
 const fill = $('progressFill');
 show(loading);
 const progressTimer = setInterval(() => {
   progress = Math.min(100, progress + 5);
   fill.style.width = progress + '%';
   if (progress >= 100) {
     clearInterval(progressTimer);
     setTimeout(() => {
       if (savedName.trim()) openDashboard(savedName.trim());
       else show(welcome);
     }, 180);
   }
 }, 55);
 $('welcomeForm').addEventListener('submit', event => {
   event.preventDefault();
   const name = $('nameInput').value.trim();
   if (!name) { $('nameInput').focus(); return; }
   localStorage.setItem('learningLifeName', name);
   openDashboard(name);
 });
 function openDashboard(name) {
   show(dashboard);
   const hour = new Date().getHours();
   const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
   $('greeting').innerHTML = `${greeting}, ${escapeHtml(name)}! <span>♡</span>`;
   updateDateTime();
   const cooking = $('welcomeVideo');
   if (cooking) { cooking.muted = true; cooking.defaultMuted = true; cooking.playsInline = true;
     const tryPlay = () => { if (document.visibilityState === 'visible') cooking.play().catch(() => {}); };
     cooking.addEventListener('loadeddata', tryPlay); cooking.addEventListener('canplay', tryPlay);
     document.addEventListener('visibilitychange', tryPlay);
     setTimeout(tryPlay, 250); setTimeout(tryPlay, 1200); tryPlay();
   }
 }
 function escapeHtml(value) { return value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
 function updateDateTime() {
   const now = new Date();
   $('todayDate').textContent = new Intl.DateTimeFormat('en-PH',{weekday:'short',month:'short',day:'numeric',year:'numeric',timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone}).format(now);
   $('clock').textContent = new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit'}).format(now);
 }
 setInterval(updateDateTime,30000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateDateTime()});
 window.addEventListener('focus',updateDateTime);
 const checks = [...document.querySelectorAll('.task-check')];
 function updateCount() { $('taskCount').textContent = checks.filter(c => c.checked).length + '/' + checks.length; }
 checks.forEach(c => c.addEventListener('change',updateCount)); updateCount();
 $('soundToggle').addEventListener('click', () => {
   const video = $('welcomeVideo'); video.muted = !video.muted;
   $('soundToggle').textContent = video.muted ? '♪' : '♫';
   $('soundToggle').setAttribute('aria-label',video.muted ? 'Turn sound on' : 'Mute video');
   video.play().catch(() => {});
 });

 // Account-wide data reset controls. Password and RESET confirmation are handled by shared auth.
 const resetWL=$('resetWorkingLifeSettings'); if(resetWL)resetWL.addEventListener('click',()=>{if(typeof window.requestCloudReset==='function')window.requestCloudReset('working-life');else $('resetSettingsStatus').textContent='Account reset is unavailable. Reload after the sync files finish loading.';});
 const resetBoth=$('resetBothAppSettings'); if(resetBoth)resetBoth.addEventListener('click',()=>{if(typeof window.requestCloudReset==='function')window.requestCloudReset('both');else $('resetSettingsStatus').textContent='Account reset is unavailable. Reload after the sync files finish loading.';});

 // Money Tracker: persistent browser-local records, separate from savings records.
 const moneyKey='learningLifeMoneyV1';
 const defaultWallets=[{id:'cash',name:'Cash',icon:'👛',balance:0},{id:'gcash',name:'GCash',icon:'📘',balance:0},{id:'maribank',name:'MariBank',icon:'🏦',balance:0},{id:'maya',name:'Maya',icon:'💵',balance:0}];
 let moneyData;
 try{moneyData=JSON.parse(localStorage.getItem(moneyKey))||{wallets:defaultWallets,transactions:[]}}catch{moneyData={wallets:defaultWallets,transactions:[]}}
 if(!Array.isArray(moneyData.wallets)||!moneyData.wallets.length)moneyData.wallets=defaultWallets;
 if(!Array.isArray(moneyData.transactions))moneyData.transactions=[];
 let moneyType='income',moneyFilter='all';
 const peso=n=>'₱'+Number(n||0).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});
 const saveMoney=()=>localStorage.setItem(moneyKey,JSON.stringify(moneyData));
 const moneyEl=id=>document.getElementById(id);
 const walletById=id=>moneyData.wallets.find(w=>w.id===id);
 function savingsAmount(){
   try{const v=JSON.parse(localStorage.getItem('learningLifeSavings')||'null');if(Array.isArray(v))return v.reduce((s,x)=>s+Number(x.amount||0),0);if(typeof v==='number')return v;
   const n=JSON.parse(localStorage.getItem('learningLifeSavingsTotal')||'0');return Number(n)||0}catch{return 0}
 }
 function fillWalletSelect(id,selected){const el=moneyEl(id);if(!el)return;el.innerHTML='';moneyData.wallets.forEach(w=>{const o=document.createElement('option');o.value=w.id;o.textContent=w.name;el.append(o)});if(selected&&walletById(selected))el.value=selected}
 function walletRow(w){const row=document.createElement('div');row.className='wallet-row';const icon=document.createElement('span');icon.className='wallet-emoji';icon.textContent=w.icon||'👛';const name=document.createElement('span');name.className='wallet-name';name.textContent=w.name;const balance=document.createElement('strong');balance.className='wallet-balance';balance.textContent=peso(w.balance);row.append(icon,name,balance);return row}
 function renderMoney(){
   moneyData.wallets.forEach(w=>w.balance=0);
   moneyData.transactions.forEach(t=>{if(t.kind==='income'){const w=walletById(t.wallet);if(w)w.balance+=t.amount}else if(t.kind==='expense'){const w=walletById(t.wallet);if(w)w.balance-=t.amount}else if(t.kind==='transfer'){const a=walletById(t.from),b=walletById(t.to);if(a)a.balance-=t.amount;if(b)b.balance+=t.amount}});
   saveMoney();
   const income=moneyData.transactions.filter(t=>t.kind==='income').reduce((s,t)=>s+t.amount,0);
   const expense=moneyData.transactions.filter(t=>t.kind==='expense').reduce((s,t)=>s+t.amount,0);
   moneyEl('incomeTotal').textContent=peso(income);moneyEl('expenseTotal').textContent=peso(expense);moneyEl('savingsTotal').textContent=peso(savingsAmount());
   const overview=moneyEl('walletOverview'),manager=moneyEl('walletManager');overview.innerHTML='';manager.innerHTML='';
   moneyData.wallets.forEach(w=>{overview.append(walletRow(w));manager.append(walletRow(w))});
   fillWalletSelect('moneyWallet');fillWalletSelect('fromWallet');fillWalletSelect('toWallet',moneyData.wallets[1]?.id);
   const list=moneyEl('transactionList');list.innerHTML='';
   const items=[...moneyData.transactions].reverse().filter(t=>moneyFilter==='all'||t.kind===moneyFilter);
   if(!items.length){const empty=document.createElement('p');empty.className='money-hint';empty.textContent='No transactions yet. Add income or expenses to get started.';list.append(empty)}
   items.forEach(t=>{const row=document.createElement('div');row.className='money-transaction';const sym=document.createElement('span');sym.className='transaction-symbol';sym.textContent=t.kind==='income'?'⬆':t.kind==='expense'?'⬇':'⇄';const info=document.createElement('div');info.className='transaction-info';const title=document.createElement('b');title.textContent=t.description;const sub=document.createElement('small');sub.textContent=t.date+' · '+(t.kind==='transfer'?`${walletById(t.from)?.name||'Wallet'} → ${walletById(t.to)?.name||'Wallet'}`:(walletById(t.wallet)?.name||'Wallet'));info.append(title,sub);const value=document.createElement('strong');value.className='transaction-value '+(t.kind==='income'?'income':t.kind==='expense'?'expense':'');value.textContent=(t.kind==='income'?'+':t.kind==='expense'?'−':'')+peso(t.amount);row.append(sym,info,value);list.append(row)});
 }
 function showMoneyTab(tab){document.querySelectorAll('.money-tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));['overview','transactions','wallets'].forEach(k=>moneyEl('money-'+k).classList.toggle('hidden',k!==tab))}

 // Debt Tracker: separate from regular transactions, with outgoing/incoming payments linked to Money Tracker.
 const debtStoreKey='learningLifeDebtTrackerV1';
 const defaultDebtCategories=['Shopee','Credit Card','Loan'];
 let debtData;
 try{debtData=JSON.parse(localStorage.getItem(debtStoreKey)||'null')}catch{debtData=null}
 if(!debtData||typeof debtData!=='object')debtData={categories:[...defaultDebtCategories],debts:[],payments:[],migratedLegacyKeys:[]};
 if(!Array.isArray(debtData.categories))debtData.categories=[...defaultDebtCategories];
 if(!Array.isArray(debtData.debts))debtData.debts=[];
 if(!Array.isArray(debtData.payments))debtData.payments=[];
 if(!Array.isArray(debtData.migratedLegacyKeys))debtData.migratedLegacyKeys=[];
 const saveDebtData=()=>localStorage.setItem(debtStoreKey,JSON.stringify(debtData));
 const debtMoney=n=>'₱'+Number(n||0).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});
 let debtView='owe',debtCategoryFilter='All';
 const debtToday=()=>new Date().toISOString().slice(0,10);
 const debtPaymentsFor=id=>debtData.payments.filter(p=>p.debtId===id);
 const debtPaid=d=>debtPaymentsFor(d.id).reduce((s,p)=>s+Number(p.amount||0),0);
 const debtBalance=d=>Math.max(0,Number(d.principal||0)-debtPaid(d));
 const debtPaidMonths=d=>Math.min(Number(d.months||1),Math.floor((debtPaid(d)+0.000001)/Math.max(0.01,Number(d.monthlyPayment||1))));
 function debtAddMonths(dateString,months){const d=new Date(dateString+'T12:00:00');const day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+months);const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();d.setDate(Math.min(day,last));return d.toISOString().slice(0,10)}
 function debtFormatDate(s){if(!s)return 'No due date';return new Date(s+'T12:00:00').toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'})}
 function debtSafeText(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
 function debtNextDue(d){return debtAddMonths(d.firstDueDate,debtPaidMonths(d))}
 function debtStatus(d){return debtBalance(d)<=0.009?'Paid':'Unpaid'}
 // Read-only migration: old Shopee/Credit keys are copied, never deleted or modified.
 (function migrateLegacyShopee(){
   let changed=false;
   for(let i=0;i<localStorage.length;i++){
     const key=localStorage.key(i);
     if(!key||debtData.migratedLegacyKeys.includes(key)||!/shopee.*credit|credit.*shopee/i.test(key))continue;
     try{
       const raw=JSON.parse(localStorage.getItem(key)||'null');
       const rows=Array.isArray(raw)?raw:(Array.isArray(raw?.records)?raw.records:(Array.isArray(raw?.debts)?raw.debts:[]));
       rows.forEach((r,n)=>{
         const principal=Number(r.amount??r.totalAmount??r.principal??r.borrowedAmount??r.balance??0);
         if(!(principal>0))return;
         const name=String(r.name??r.title??r.description??'Shopee Credit');
         const firstDue=String(r.firstDueDate??r.dueDate??r.nextDueDate??debtToday()).slice(0,10);
         const months=Math.max(1,Math.min(12,Number(r.months??r.installments??r.installmentMonths??1)||1));
         const monthly=Number(r.monthlyPayment??r.installmentAmount??r.monthlyDue??(principal/months));
         if(debtData.debts.some(d=>d.legacySource===key&&String(d.legacyId??d.name)===String(r.id??name)))return;
         debtData.debts.push({id:'legacy-'+key+'-'+(r.id??n),direction:'owe',category:'Shopee',name,principal,months,firstDueDate:firstDue,monthlyPayment:monthly>0?monthly:principal/months,legacySource:key,legacyId:r.id??name});
       });
       debtData.migratedLegacyKeys.push(key);changed=true;
     }catch{}
   }
   if(changed)saveDebtData();
 })();
 function debtCategoryOptions(selectId,selected){
   const el=moneyEl(selectId);if(!el)return;el.innerHTML='';
   debtData.categories.forEach(c=>{const o=document.createElement('option');o.value=c;o.textContent=c;el.append(o)});
   if(selected&&debtData.categories.includes(selected))el.value=selected;
 }
 function renderDebtTracker(){
   const content=moneyEl('debtContent');if(!content)return;
   const owe=debtData.debts.filter(d=>d.direction==='owe').reduce((s,d)=>s+debtBalance(d),0);
   const owed=debtData.debts.filter(d=>d.direction==='owed').reduce((s,d)=>s+debtBalance(d),0);
   const month=debtToday().slice(0,7),monthTotal=debtData.payments.filter(p=>String(p.date||'').slice(0,7)===month).reduce((s,p)=>s+Number(p.amount||0),0);
   moneyEl('debtOweTotal').textContent=debtMoney(owe);moneyEl('debtOwedTotal').textContent=debtMoney(owed);moneyEl('debtMonthTotal').textContent=debtMoney(monthTotal);
   const titles={owe:['Money I Owe','Track what you need to repay'],owed:['Money Owed to Me','Track money others need to repay'],payments:['Payment History','Every recorded debt payment'],monthly:['Monthly Summary','Payments grouped by month']};
   moneyEl('debtViewTitle').textContent=titles[debtView][0];moneyEl('debtViewSubtitle').textContent=titles[debtView][1];
   const catBar=moneyEl('debtCategoryBar');catBar.innerHTML='';
   const all=document.createElement('button');all.type='button';all.className='debt-category-chip'+(debtCategoryFilter==='All'?' active':'');all.textContent='All';all.addEventListener('click',()=>{debtCategoryFilter='All';renderDebtTracker()});catBar.append(all);
   debtData.categories.forEach(c=>{const b=document.createElement('button');b.type='button';b.className='debt-category-chip'+(debtCategoryFilter===c?' active':'');b.textContent=c;b.addEventListener('click',()=>{debtCategoryFilter=c;renderDebtTracker()});catBar.append(b)});
   content.innerHTML='';
   moneyEl('addDebt').classList.toggle('hidden',debtView==='payments'||debtView==='monthly');
   moneyEl('debtCategoryBar').classList.toggle('hidden',debtView==='payments'||debtView==='monthly');
   moneyEl('debtCategoryTools')?.classList.toggle('hidden',debtView==='payments'||debtView==='monthly');
   if(debtView==='owe'||debtView==='owed'){
     const rows=debtData.debts.filter(d=>d.direction===debtView&&(debtCategoryFilter==='All'||d.category===debtCategoryFilter));
     if(!rows.length){const p=document.createElement('p');p.className='money-hint';p.textContent=debtView==='owe'?'No debts added yet. Add your first debt ♡':'No money owed to you yet.';content.append(p)}
     rows.sort((a,b)=>debtNextDue(a).localeCompare(debtNextDue(b))).forEach(d=>{
       const card=document.createElement('article');card.className='debt-card';
       const head=document.createElement('div');head.className='debt-card-head';
       const name=document.createElement('div');const title=document.createElement('b');title.textContent=d.name;const meta=document.createElement('small');meta.textContent=d.category+' · '+d.months+' month plan';name.append(title,meta);
       const status=document.createElement('span');status.className='debt-status '+(debtStatus(d)==='Paid'?'paid':'unpaid');status.textContent=debtStatus(d);head.append(name,status);
       const amounts=document.createElement('div');amounts.className='debt-amounts';amounts.innerHTML='<span><small>Outstanding</small><b>'+debtMoney(debtBalance(d))+'</b></span><span><small>Monthly payment</small><b>'+debtMoney(d.monthlyPayment)+'</b></span><span><small>Paid months</small><b>'+debtPaidMonths(d)+' / '+d.months+'</b></span>';
       const progress=document.createElement('div');progress.className='debt-progress';const fill=document.createElement('span');fill.style.width=Math.min(100,Number(d.principal)>0?debtPaid(d)/Number(d.principal)*100:0)+'%';progress.append(fill);
       const due=document.createElement('p');due.className='debt-due';due.textContent=debtStatus(d)==='Paid'?'Fully paid ♡':'Next due: '+debtFormatDate(debtNextDue(d));
       const actions=document.createElement('div');actions.className='debt-card-actions';
       const pay=document.createElement('button');pay.type='button';pay.className='debt-pay-button';pay.textContent=debtView==='owe'?'Record payment':'Record received payment';pay.disabled=debtBalance(d)<=0.009;pay.addEventListener('click',()=>openDebtPayment(d));
       const history=document.createElement('button');history.type='button';history.className='debt-history-button';history.textContent='History';history.addEventListener('click',()=>{debtView='payments';renderDebtTracker();renderDebtHistoryFor(d.id)});
       actions.append(pay,history);card.append(head,amounts,progress,due,actions);content.append(card);
     });
   }else if(debtView==='payments'){renderDebtPayments(content)}
   else{renderDebtMonthly(content)}
 }
 function renderDebtPayments(content){
   const rows=[...debtData.payments].sort((a,b)=>(b.date||'').localeCompare(a.date||''));
   if(!rows.length){const p=document.createElement('p');p.className='money-hint';p.textContent='No debt payments recorded yet.';content.append(p);return}
   rows.forEach(pmt=>{const d=debtData.debts.find(d=>d.id===pmt.debtId);const row=document.createElement('article');row.className='debt-payment-row';const info=document.createElement('div');const title=document.createElement('b');title.textContent=d?.name||'Debt payment';const sub=document.createElement('small');sub.textContent=(pmt.date||'')+' · '+(d?.category||'Category')+' · '+(d?.direction==='owed'?'Received':'Paid');info.append(title,sub);const amt=document.createElement('strong');amt.textContent=debtMoney(pmt.amount);row.append(info,amt);content.append(row)});
 }
 function renderDebtHistoryFor(id){const content=moneyEl('debtContent');content.innerHTML='';const d=debtData.debts.find(x=>x.id===id);const back=document.createElement('button');back.type='button';back.className='debt-small-button';back.textContent='← Back to debts';back.addEventListener('click',()=>{debtView=d?.direction||'owe';renderDebtTracker()});content.append(back);debtData.payments.filter(p=>p.debtId===id).sort((a,b)=>b.date.localeCompare(a.date)).forEach(p=>{const row=document.createElement('article');row.className='debt-payment-row';row.innerHTML='<span>'+debtSafeText(p.date)+' · '+debtSafeText(p.note||'Payment')+'</span><strong>'+debtMoney(p.amount)+'</strong>';content.append(row)})}
 function renderDebtMonthly(content){
   const groups={};debtData.payments.forEach(p=>{const k=(p.date||'').slice(0,7)||'Undated';groups[k]=(groups[k]||0)+Number(p.amount||0)});
   const keys=Object.keys(groups).sort().reverse();
   if(!keys.length){const p=document.createElement('p');p.className='money-hint';p.textContent='No monthly payment history yet.';content.append(p);return}
   keys.forEach(k=>{const row=document.createElement('article');row.className='debt-month-row';const label=document.createElement('b');label.textContent=k==='Undated'?k:new Date(k+'-01T12:00:00').toLocaleDateString('en-PH',{month:'long',year:'numeric'});const value=document.createElement('strong');value.textContent=debtMoney(groups[k]);row.append(label,value);content.append(row)});
 }
 function openDebtPayment(d){
   moneyEl('debtPaymentId').value=d.id;moneyEl('debtPaymentAmount').value='';moneyEl('debtPaymentAmount').max=debtBalance(d).toFixed(2);
   moneyEl('debtPaymentBalance').textContent='Outstanding balance: '+debtMoney(debtBalance(d));
   moneyEl('debtPaymentDate').value=debtToday();debtCategoryOptions('debtPaymentWallet');
   const wallet=moneyEl('debtPaymentWallet');wallet.innerHTML='';moneyData.wallets.forEach(w=>{const o=document.createElement('option');o.value=w.id;o.textContent=w.name;wallet.append(o)});
   moneyEl('debtPaymentModal').classList.remove('hidden');
 }
 function closeDebtModal(){moneyEl('debtModal').classList.add('hidden')}
 function closeDebtPaymentModal(){moneyEl('debtPaymentModal').classList.add('hidden')}
 moneyEl('addDebt').addEventListener('click',()=>{
   moneyEl('debtForm').reset();debtCategoryOptions('debtCategory');moneyEl('debtFirstDue').value=debtToday();
   moneyEl('debtDirection').value=debtView==='owed'?'owed':'owe';
   moneyEl('debtModal').classList.remove('hidden');
 });
 ['closeDebtModal','cancelDebt'].forEach(id=>moneyEl(id).addEventListener('click',closeDebtModal));
 moneyEl('debtForm').addEventListener('submit',e=>{
   e.preventDefault();
   const principal=Number(moneyEl('debtPrincipal').value),months=Number(moneyEl('debtMonths').value),monthly=Number(moneyEl('debtMonthly').value);
   if(!(principal>0&&monthly>0&&months>=1&&months<=12))return;
   debtData.debts.push({id:'debt-'+Date.now(),direction:moneyEl('debtDirection').value,category:moneyEl('debtCategory').value,name:moneyEl('debtName').value.trim(),principal,months,firstDueDate:moneyEl('debtFirstDue').value,monthlyPayment:monthly,createdAt:Date.now()});
   saveDebtData();closeDebtModal();renderDebtTracker();
 });
 moneyEl('debtPrincipal').addEventListener('input',()=>{
   const amount=Number(moneyEl('debtPrincipal').value),months=Number(moneyEl('debtMonths').value||1);
   if(amount>0)moneyEl('debtMonthly').value=(amount/months).toFixed(2);
 });
 moneyEl('debtMonths').addEventListener('change',()=>{
   const amount=Number(moneyEl('debtPrincipal').value),months=Number(moneyEl('debtMonths').value||1);
   if(amount>0)moneyEl('debtMonthly').value=(amount/months).toFixed(2);
 });
 moneyEl('debtPaymentForm').addEventListener('submit',e=>{
   e.preventDefault();
   const id=moneyEl('debtPaymentId').value,d=debtData.debts.find(x=>x.id===id);
   const amount=Number(moneyEl('debtPaymentAmount').value),wallet=moneyEl('debtPaymentWallet').value,date=moneyEl('debtPaymentDate').value;
   if(!d||!(amount>0)||amount>debtBalance(d)+0.009)return;
   const payment={id:'debtpay-'+Date.now(),debtId:id,amount,date,wallet,note:moneyEl('debtPaymentNote').value.trim()};
   debtData.payments.push(payment);
   moneyData.transactions.push({id:Date.now()+1,kind:d.direction==='owe'?'expense':'income',description:(d.direction==='owe'?'Debt payment: ':'Debt repayment received: ')+d.name,amount,wallet,date,debtPaymentId:payment.id});
   saveDebtData();saveMoney();window.dispatchEvent(new CustomEvent('local-money-changed'));closeDebtPaymentModal();renderDebtTracker();renderMoney();
 });
 ['closeDebtPaymentModal','cancelDebtPayment'].forEach(id=>moneyEl(id).addEventListener('click',closeDebtPaymentModal));
 moneyEl('addDebtCategory').addEventListener('click',()=>{
   const name=prompt('New debt category name:');if(!name||!name.trim())return;
   const clean=name.trim();if(debtData.categories.some(c=>c.toLowerCase()===clean.toLowerCase())){alert('That category already exists.');return}
   debtData.categories.push(clean);saveDebtData();renderDebtTracker();
 });
 moneyEl('manageDebtCategories').addEventListener('click',()=>{
   const name=prompt('Enter the exact category name to delete. A category can only be deleted when it has no debts.\n\n'+debtData.categories.join(', '));if(!name)return;
   if(debtData.debts.some(d=>d.category===name)){alert('This category still has debt records. Move or remove those records first.');return}
   if(!debtData.categories.includes(name)){alert('Category not found.');return}
   debtData.categories=debtData.categories.filter(c=>c!==name);saveDebtData();renderDebtTracker();
 });
 document.querySelectorAll('[data-debt-view]').forEach(b=>b.addEventListener('click',()=>{
   debtView=b.dataset.debtView;debtCategoryFilter='All';
   document.querySelectorAll('[data-debt-view]').forEach(x=>x.classList.toggle('active',x===b));
   renderDebtTracker();
 }));

 function setPage(page){if(!['home','calendar','money','more','notes','goals','tasks','habit','reminders','reports','journal','settings','bible','savings','about','schedule','health','debtTracker'].includes(page))page='home';
   const ds=moneyEl('dashboardScreen'),ms=moneyEl('moneyScreen'),cs=moneyEl('calendarScreen');
   const calendar=page==='calendar',money=page==='money',home=page==='home';
   ds.classList.remove('hidden');
   const banner=ds.querySelector('.top-banner'),homeContent=ds.querySelector('main.dashboard');
   if(banner)banner.classList.toggle('hidden',!home);
   if(homeContent)homeContent.classList.toggle('hidden',!home);
   ms.classList.toggle('hidden',!money);
   cs.classList.toggle('hidden',!calendar);
   ['more','notes','goals','tasks','habit','reminders','reports','journal','settings','bible','savings','about','schedule','health','debtTracker'].forEach(k=>moneyEl(k+'Screen').classList.toggle('hidden',page!==k));
   document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===page || (['notes','goals','tasks','habit','reminders','reports','journal','settings','bible','savings','about','schedule','health','debtTracker'].includes(page)&&b.dataset.page==='more')));
   if(money){showMoneyTab('overview');renderMoney()}
   if(home)renderHomeOverview();
   if(calendar)renderCalendar();
   if(page==='schedule')renderSchedulePage();
   if(page==='health')renderHealth();
   if(page==='debtTracker')renderDebtTracker();
   if(page==='notes')renderNotes();
   if(page==='goals')renderGoals();
   if(page==='tasks')renderFullTasks();
   if(page==='habit')renderHabits();
   if(page==='reminders')renderReminders();
   if(page==='reports')renderReports();
   if(page==='journal')renderJournal();
   if(page==='settings')loadSettings();
   if(page==='bible')renderBible();
   if(page==='savings')renderSavings();
 }
// Notes, Goals, and Tasks are independent pages opened from More.
 const featureStore={notes:'learningLifeNotesV1',goals:'learningLifeGoalsV1',tasks:'learningLifeTasksV1'};
 function loadFeature(key){try{const v=JSON.parse(localStorage.getItem(featureStore[key])||'[]');return Array.isArray(v)?v:[]}catch{return []}}
 function saveFeature(key,value){localStorage.setItem(featureStore[key],JSON.stringify(value))}
 let notesData=loadFeature('notes'),goalsData=loadFeature('goals'),tasksData=loadFeature('tasks');
 let noteFilter='All',taskFilter='All';
 const makeEmpty=(message)=>{const p=document.createElement('p');p.className='feature-empty';p.textContent=message;return p};
 function renderNotes(){const host=moneyEl('notesList');if(!host)return;host.innerHTML='';const rows=notesData.filter(n=>noteFilter==='All'||n.category===noteFilter);if(!rows.length){host.append(makeEmpty('No notes in this category yet. Tap + to add your first note ♡'));return}rows.forEach(n=>{const card=document.createElement('article');card.className='note-card';const head=document.createElement('div');head.className='note-card-head';const folder=document.createElement('span');folder.textContent='📁';const title=document.createElement('h2');title.textContent=n.title;head.append(folder,title);const body=document.createElement('p');body.textContent=n.body;const tag=document.createElement('small');tag.textContent=n.category;const del=document.createElement('button');del.className='feature-delete';del.type='button';del.textContent='×';del.setAttribute('aria-label','Delete note');del.addEventListener('click',()=>{notesData=notesData.filter(x=>x.id!==n.id);saveFeature('notes',notesData);renderNotes()});card.append(head,body,tag,del);host.append(card)})}
 function renderGoals(){const host=moneyEl('goalsList');if(!host)return;host.innerHTML='';const done=goalsData.filter(g=>g.done).length,total=goalsData.length;moneyEl('goalProgressText').textContent=`${done} / ${total} Completed`;moneyEl('goalProgressBar').style.width=(total?done/total*100:0)+'%';renderHomeOverview();if(!total){host.append(makeEmpty('Your goals will appear here. Tap + to add a goal ♡'));return}goalsData.forEach(g=>{const row=document.createElement('label');row.className='goal-row'+(g.done?' completed':'');const check=document.createElement('input');check.type='checkbox';check.checked=!!g.done;check.addEventListener('change',()=>{g.done=check.checked;saveFeature('goals',goalsData);renderGoals()});const title=document.createElement('span');title.textContent=g.title;const del=document.createElement('button');del.type='button';del.className='feature-delete';del.textContent='×';del.setAttribute('aria-label','Delete goal');del.addEventListener('click',e=>{e.preventDefault();goalsData=goalsData.filter(x=>x.id!==g.id);saveFeature('goals',goalsData);renderGoals()});row.append(check,title,del);host.append(row)})}
 function renderFullTasks(){const host=moneyEl('fullTasksList');if(!host)return;host.innerHTML='';const rows=tasksData.filter(t=>taskFilter==='All'||(taskFilter==='Today'&&!t.done&&t.when==='Today')||(taskFilter==='Upcoming'&&!t.done&&t.when!=='Today')||(taskFilter==='Done'&&t.done));if(!rows.length){host.append(makeEmpty('No tasks here yet. Tap + to add a task ♡'));return}rows.forEach(t=>{const row=document.createElement('label');row.className='full-task-row'+(t.done?' completed':'');const check=document.createElement('input');check.type='checkbox';check.checked=!!t.done;check.addEventListener('change',()=>{t.done=check.checked;saveFeature('tasks',tasksData);renderFullTasks()});const title=document.createElement('span');title.textContent=t.title;const due=document.createElement('small');due.className='task-due '+(t.when==='Today'?'due-today':'due-upcoming');due.textContent=t.when;row.append(check,title,due);host.append(row)})}
 moneyEl('addNote').addEventListener('click',()=>{const title=prompt('Note title:');if(!title||!title.trim())return;const body=prompt('Write your note:')||'';const category=prompt('Category: Work, Personal, or Ideas','Personal')||'Personal';const allowed=['Work','Personal','Ideas'];notesData.unshift({id:Date.now(),title:title.trim(),body:body.trim(),category:allowed.includes(category.trim())?category.trim():'Personal'});saveFeature('notes',notesData);renderNotes()});
 moneyEl('addGoal').addEventListener('click',()=>{const title=prompt('What goal would you like to add?');if(!title||!title.trim())return;goalsData.push({id:Date.now(),title:title.trim(),done:false});saveFeature('goals',goalsData);renderGoals()});
 moneyEl('addFullTask').addEventListener('click',()=>{const title=prompt('What task do you need to do?');if(!title||!title.trim())return;const when=prompt('When? Enter Today or Tomorrow','Today')||'Today';tasksData.push({id:Date.now(),title:title.trim(),when:when.trim().toLowerCase()==='today'?'Today':'Tomorrow',done:false});saveFeature('tasks',tasksData);renderFullTasks()});

 // Eight additional More pages. Each page has its own browser-local data store.
 const extraKeys={habit:'learningLifeHabitsV1',reminders:'learningLifeRemindersV1',journal:'learningLifeJournalV1',savings:'learningLifeSavings'};
 function readArray(key){try{const value=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(value)?value:[]}catch{return []}}
 function writeArray(key,value){localStorage.setItem(key,JSON.stringify(value))}
 let habitsData=readArray(extraKeys.habit),remindersData=readArray(extraKeys.reminders),journalData=readArray(extraKeys.journal),savingsData=readArray(extraKeys.savings);
 try{const legacySavings=JSON.parse(localStorage.getItem(extraKeys.savings)||'null');if(typeof legacySavings==='number'&&legacySavings>0)savingsData=[{id:'legacy-savings',amount:legacySavings,note:'Previous savings balance',date:''}];else if(!Array.isArray(legacySavings)){const oldTotal=Number(JSON.parse(localStorage.getItem('learningLifeSavingsTotal')||'0'));if(oldTotal>0)savingsData=[{id:'legacy-savings-total',amount:oldTotal,note:'Previous savings balance',date:''}]}}catch{}
 let reminderFilter='All';
 const todayISO=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
 const safeText=(tag,cls,value)=>{const el=document.createElement(tag);if(cls)el.className=cls;el.textContent=value;return el};
 function simpleDeleteButton(label,onClick){const b=document.createElement('button');b.type='button';b.className='feature-delete';b.textContent='×';b.setAttribute('aria-label',label);b.addEventListener('click',onClick);return b}
 function renderHabits(){
   const host=moneyEl('habitList');if(!host)return;host.innerHTML='';moneyEl('habitTodayLabel').textContent=new Intl.DateTimeFormat('en-US',{weekday:'long',month:'short',day:'numeric'}).format(new Date());
   if(!habitsData.length){host.append(makeEmpty('No habits yet. Add a small routine you want to build ♡'));return}
   habitsData.forEach(h=>{const row=document.createElement('div');row.className='simple-row';const check=document.createElement('input');check.type='checkbox';check.checked=(h.doneDates||[]).includes(todayISO());check.setAttribute('aria-label','Mark '+h.title+' complete today');check.addEventListener('change',()=>{h.doneDates=Array.isArray(h.doneDates)?h.doneDates:[];h.doneDates=check.checked?[...h.doneDates.filter(d=>d!==todayISO()),todayISO()]:h.doneDates.filter(d=>d!==todayISO());writeArray(extraKeys.habit,habitsData);renderHabits()});const title=safeText('span','simple-row-title',h.title);const count=safeText('small','simple-row-meta',`${(h.doneDates||[]).length} day check-ins`);row.append(check,title,count,simpleDeleteButton('Delete habit',()=>{habitsData=habitsData.filter(x=>x.id!==h.id);writeArray(extraKeys.habit,habitsData);renderHabits()}));host.append(row)})
 }
 function renderReminders(){
   const host=moneyEl('reminderList');if(!host)return;host.innerHTML='';const now=todayISO();const rows=remindersData.filter(r=>reminderFilter==='All'||(reminderFilter==='Upcoming'&&!r.done&&(!r.date||r.date>=now))||(reminderFilter==='Done'&&r.done)).sort((a,b)=>(a.date||'').localeCompare(b.date||''));
   if(!rows.length){host.append(makeEmpty('Nothing to show here yet. Add a reminder when you need one ♡'));return}
   rows.forEach(r=>{const row=document.createElement('div');row.className='simple-row reminder-row'+(r.done?' is-done':'');const check=document.createElement('input');check.type='checkbox';check.checked=!!r.done;check.setAttribute('aria-label','Mark reminder done');check.addEventListener('change',()=>{r.done=check.checked;writeArray(extraKeys.reminders,remindersData);renderReminders()});const details=document.createElement('div');details.className='simple-row-details';details.append(safeText('b','',r.title),safeText('small','simple-row-meta',[r.date,r.time].filter(Boolean).join(' · ')||'No date set'));row.append(check,details,simpleDeleteButton('Delete reminder',()=>{remindersData=remindersData.filter(x=>x.id!==r.id);writeArray(extraKeys.reminders,remindersData);renderReminders()}));host.append(row)})
 }
 function renderReports(){
   const host=moneyEl('reportGrid');if(!host)return;host.innerHTML='';const doneTasks=tasksData.filter(t=>t.done).length,doneGoals=goalsData.filter(g=>g.done).length,habitChecks=habitsData.reduce((n,h)=>n+(h.doneDates||[]).length,0),income=moneyData.transactions.filter(t=>t.kind==='income').reduce((n,t)=>n+t.amount,0),expenses=moneyData.transactions.filter(t=>t.kind==='expense').reduce((n,t)=>n+t.amount,0);
   const stats=[['Tasks completed',`${doneTasks} / ${tasksData.length}`],['Goals completed',`${doneGoals} / ${goalsData.length}`],['Habit check-ins',String(habitChecks)],['Journal entries',String(journalData.length)],['Money received',peso(income)],['Money spent',peso(expenses)],['Savings balance',peso(savingsData.reduce((n,x)=>n+Number(x.amount||0),0))],['Reminders done',String(remindersData.filter(r=>r.done).length)]];
   stats.forEach(([label,value])=>{const card=document.createElement('article');card.className='report-tile';card.append(safeText('small','',label),safeText('strong','',value));host.append(card)});
   moneyEl('reportSummary').textContent=`You have ${tasksData.length} task(s), ${goalsData.length} goal(s), ${journalData.length} journal entr${journalData.length===1?'y':'ies'}, and ${habitsData.length} habit(s) recorded. These totals update as you use the app.`;
 }
 function renderJournal(){const host=moneyEl('journalList');if(!host)return;host.innerHTML='';if(!journalData.length){host.append(makeEmpty('Your journal is waiting for your first entry. Tap + to write ♡'));return}journalData.slice().sort((a,b)=>b.createdAt-a.createdAt).forEach(entry=>{const card=document.createElement('article');card.className='journal-card';card.append(safeText('small','journal-date',entry.date),safeText('h2','',entry.title),safeText('p','',entry.body),simpleDeleteButton('Delete journal entry',()=>{journalData=journalData.filter(x=>x.id!==entry.id);writeArray(extraKeys.journal,journalData);renderJournal()}));host.append(card)})}
 function renderSavings(){const host=moneyEl('savingsList');if(!host)return;host.innerHTML='';const total=savingsData.reduce((n,x)=>n+Number(x.amount||0),0);moneyEl('savingsPageTotal').textContent=peso(total);if(!savingsData.length){host.append(makeEmpty('Your savings activity will appear here ♡'));return}savingsData.slice().reverse().forEach(item=>{const row=document.createElement('div');row.className='simple-row';const positive=Number(item.amount)>=0;row.append(safeText('span','saving-symbol',positive?'＋':'−'),safeText('span','simple-row-title',item.note|| (positive?'Savings deposit':'Withdrawal')),safeText('small','simple-row-meta',item.date||''),safeText('strong',positive?'saving-positive':'saving-negative',(positive?'+':'−')+peso(Math.abs(Number(item.amount)))));host.append(row)})}
 const bibleVerses=[
   ['This is the day which the LORD hath made; we will rejoice and be glad in it.','Psalm 118:24'],
   ['The LORD is my shepherd; I shall not want.','Psalm 23:1'],
   ['I can do all things through Christ which strengtheneth me.','Philippians 4:13'],
   ['Be still, and know that I am God.','Psalm 46:10'],
   ['Let all your things be done with charity.','1 Corinthians 16:14'],
   ['Trust in the LORD with all thine heart; and lean not unto thine own understanding.','Proverbs 3:5'],
   ['The LORD is good to all: and his tender mercies are over all his works.','Psalm 145:9'],
   ['Fear thou not; for I am with thee: be not dismayed; for I am thy God.','Isaiah 41:10']
 ];
 function renderBible(){const day=Math.floor(Date.now()/86400000);let index=day%bibleVerses.length;const saved=Number(sessionStorage.getItem('learningLifeBibleVerseIndex'));if(Number.isInteger(saved)&&saved>=0&&saved<bibleVerses.length&&sessionStorage.getItem('learningLifeBibleVerseDay')===String(day))index=saved;showBibleVerse(index);renderBibleLists()}
 function showBibleVerse(index){moneyEl('dailyVerseText').textContent='“'+bibleVerses[index][0]+'”';moneyEl('dailyVerseReference').textContent=bibleVerses[index][1];sessionStorage.setItem('learningLifeBibleVerseIndex',String(index));sessionStorage.setItem('learningLifeBibleVerseDay',String(Math.floor(Date.now()/86400000)))}

 const bibleReflectionKey='learningLifeBibleReflectionsV1';
 const biblePrayerKey='learningLifeBiblePrayersV1';
 const bibleSavedKey='learningLifeBibleSavedVersesV1';
 const biblePlanKey='learningLifeBiblePlanV1';
 const bibleReadingPlan=[
  ['Day 1','Psalm 23','Trust and guidance'],
  ['Day 2','Proverbs 3:1–6','Trusting God in daily choices'],
  ['Day 3','Matthew 6:25–34','Worry and daily needs'],
  ['Day 4','Luke 10:25–37','Showing kindness to others'],
  ['Day 5','John 15:1–8','Growing in faith'],
  ['Day 6','Philippians 4:4–9','Peace and gratitude'],
  ['Day 7','Romans 12:9–18','Living with love']
 ];
 function bibleReadArray(key){try{const v=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(v)?v:[]}catch{return []}}
 function bibleWriteArray(key,value){localStorage.setItem(key,JSON.stringify(value))}
 function bibleSafe(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
 function renderBibleLists(){
  const reflections=bibleReadArray(bibleReflectionKey),prayers=bibleReadArray(biblePrayerKey),saved=bibleReadArray(bibleSavedKey),plan=bibleReadArray(biblePlanKey);
  const fill=(id,rows,kind)=>{const host=moneyEl(id);if(!host)return;host.innerHTML='';if(!rows.length){host.innerHTML='<p class="bible-helper">Nothing saved here yet.</p>';return}
   rows.slice().reverse().forEach(row=>{const item=document.createElement('div');item.className='bible-entry';const body=document.createElement('div');body.textContent=row.text||row.verse||'';item.append(body);const meta=document.createElement('small');meta.textContent=row.reference?row.reference+' · '+(row.date||''):row.date||'';item.append(meta);const del=document.createElement('button');del.type='button';del.textContent='Delete';del.addEventListener('click',()=>{const next=bibleReadArray(kind).filter(x=>x.id!==row.id);bibleWriteArray(kind,next);renderBibleLists()});item.append(del);host.append(item)})
  };
  fill('bibleReflectionList',reflections,bibleReflectionKey);fill('biblePrayerList',prayers,biblePrayerKey);fill('bibleSavedVerses',saved,bibleSavedKey);
  const planHost=moneyEl('bibleReadingPlan');if(planHost){planHost.innerHTML='';bibleReadingPlan.forEach((entry,i)=>{const row=document.createElement('div');row.className='bible-plan-row';const label=document.createElement('label');const cb=document.createElement('input');cb.type='checkbox';cb.checked=plan.includes(i);cb.addEventListener('change',()=>{const current=bibleReadArray(biblePlanKey);const next=cb.checked?[...new Set([...current,i])]:current.filter(x=>x!==i);bibleWriteArray(biblePlanKey,next);});const span=document.createElement('span');span.textContent=entry[0]+' · '+entry[1]+' — '+entry[2];label.append(cb,span);row.append(label);planHost.append(row)})}
 }
 function saveBibleEntry(inputId,key,statusId,emptyMessage){const input=moneyEl(inputId),status=moneyEl(statusId);const text=(input?.value||'').trim();if(!text){if(status)status.textContent=emptyMessage;return}const rows=bibleReadArray(key);rows.push({id:String(Date.now())+'-'+Math.random().toString(36).slice(2,7),text,date:new Date().toLocaleDateString()});bibleWriteArray(key,rows);input.value='';if(status)status.textContent='Saved ♡';renderBibleLists()}
 function saveCurrentBibleVerse(){const index=Number(sessionStorage.getItem('learningLifeBibleVerseIndex')||0);const verse=bibleVerses[index];if(!verse)return;const rows=bibleReadArray(bibleSavedKey);if(rows.some(x=>x.reference===verse[1]&&x.verse===verse[0])){moneyEl('bibleVerseStatus').textContent='This verse is already saved.';return}rows.push({id:String(Date.now()),verse:verse[0],reference:verse[1],date:new Date().toLocaleDateString()});bibleWriteArray(bibleSavedKey,rows);moneyEl('bibleVerseStatus').textContent='Verse saved ♡';renderBibleLists()}
 moneyEl('saveBibleVerse').addEventListener('click',saveCurrentBibleVerse);
 moneyEl('saveBibleReflection').addEventListener('click',()=>saveBibleEntry('bibleReflectionInput',bibleReflectionKey,'bibleReflectionStatus','Write a reflection first.'));
 moneyEl('saveBiblePrayer').addEventListener('click',()=>saveBibleEntry('biblePrayerInput',biblePrayerKey,'biblePrayerStatus','Write a prayer first.'));
 function loadSettings(){moneyEl('settingsName').value=localStorage.getItem('learningLifeName')||'';moneyEl('themeSetting').value=localStorage.getItem('learningLifeTheme')||'light';moneyEl('textSizeSetting').value=localStorage.getItem('learningLifeTextSize')||'normal'}
 function applyPreferences(){document.body.classList.toggle('night-mode',localStorage.getItem('learningLifeTheme')==='dark');document.body.classList.toggle('large-text',localStorage.getItem('learningLifeTextSize')==='large')}
 applyPreferences();
 moneyEl('addHabit').addEventListener('click',()=>{const title=prompt('What habit would you like to build?');if(!title||!title.trim())return;habitsData.push({id:Date.now(),title:title.trim(),doneDates:[]});writeArray(extraKeys.habit,habitsData);renderHabits()});
 moneyEl('addReminder').addEventListener('click',()=>{const title=prompt('Reminder:');if(!title||!title.trim())return;const date=prompt('Date (YYYY-MM-DD), or leave blank:','')||'';const time=prompt('Time (e.g. 8:00 AM), or leave blank:','')||'';remindersData.push({id:Date.now(),title:title.trim(),date:date.trim(),time:time.trim(),done:false});writeArray(extraKeys.reminders,remindersData);renderReminders()});
 document.querySelectorAll('[data-reminder-filter]').forEach(b=>b.addEventListener('click',()=>{reminderFilter=b.dataset.reminderFilter;document.querySelectorAll('[data-reminder-filter]').forEach(x=>x.classList.toggle('active',x===b));renderReminders()}));
 moneyEl('addJournal').addEventListener('click',()=>{const title=prompt('Entry title:');if(!title||!title.trim())return;const body=prompt('Write about your day:');if(body===null)return;journalData.push({id:Date.now(),title:title.trim(),body:body.trim(),date:new Date().toLocaleDateString(),createdAt:Date.now()});writeArray(extraKeys.journal,journalData);renderJournal()});
 moneyEl('saveSettings').addEventListener('click',()=>{const name=moneyEl('settingsName').value.trim();if(name){localStorage.setItem('learningLifeName',name);const hour=new Date().getHours(),greeting=hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';moneyEl('greeting').innerHTML=`${greeting}, ${escapeHtml(name)}! <span>♡</span>`}localStorage.setItem('learningLifeTheme',moneyEl('themeSetting').value);localStorage.setItem('learningLifeTextSize',moneyEl('textSizeSetting').value);applyPreferences();moneyEl('settingsStatus').textContent='Settings saved ♡'});
 moneyEl('newVerse').addEventListener('click',()=>{const current=Number(sessionStorage.getItem('learningLifeBibleVerseIndex')||0);showBibleVerse((current+1)%bibleVerses.length)});
 function changeSavings(sign){const raw=prompt(sign>0?'Amount to save (₱):':'Amount to withdraw (₱):');if(raw===null)return;const amount=Number(raw);if(!(amount>0)){alert('Enter an amount greater than zero.');return}const current=savingsData.reduce((n,x)=>n+Number(x.amount||0),0);if(sign<0&&amount>current){alert('You cannot withdraw more than your recorded savings.');return}const note=prompt('Short description:','Savings')|| (sign>0?'Savings deposit':'Withdrawal');savingsData.push({id:Date.now(),amount:sign*amount,note:note.trim(),date:todayISO()});writeArray(extraKeys.savings,savingsData);renderSavings();moneyEl('savingsTotal').textContent=peso(savingsData.reduce((n,x)=>n+Number(x.amount||0),0))}
 moneyEl('addSaving').addEventListener('click',()=>changeSavings(1));moneyEl('withdrawSaving').addEventListener('click',()=>changeSavings(-1));

 document.querySelectorAll('[data-note-filter]').forEach(b=>b.addEventListener('click',()=>{noteFilter=b.dataset.noteFilter;document.querySelectorAll('[data-note-filter]').forEach(x=>x.classList.toggle('active',x===b));renderNotes()}));
 document.querySelectorAll('[data-task-filter]').forEach(b=>b.addEventListener('click',()=>{taskFilter=b.dataset.taskFilter;document.querySelectorAll('[data-task-filter]').forEach(x=>x.classList.toggle('active',x===b));renderFullTasks()}));
 document.querySelectorAll('[data-open-page]').forEach(b=>b.addEventListener('click',()=>setPage(b.dataset.openPage)));

 // Calendar: month navigation, date selection, and saved daily schedule entries.
 const calendarStoreKey='learningLifeCalendarEventsV1';
 let calendarEvents=[];
 try{calendarEvents=JSON.parse(localStorage.getItem(calendarStoreKey)||'[]');if(!Array.isArray(calendarEvents))calendarEvents=[]}catch{calendarEvents=[]}
 let calendarCursor=new Date();calendarCursor.setDate(1);
 let selectedCalendarDate=new Date();selectedCalendarDate.setHours(12,0,0,0);
 const dateKey=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 const eventDateKey=e=>{
   const raw=String(e && e.date || '').trim();
   const iso=raw.match(/^(\d{4}-\d{2}-\d{2})/);
   if(iso)return iso[1];
   const parsed=new Date(raw);
   return Number.isNaN(parsed.getTime()) ? raw.slice(0,10) : dateKey(parsed);
 };
 const prettyDay=d=>new Intl.DateTimeFormat('en-US',{weekday:'short',month:'short',day:'numeric'}).format(d);
 function refreshHomeData(){
   // Calendar and goals are saved immediately by their own forms. Read the
   // latest same-origin values before every Home render so all pages share them.
   try{const stored=JSON.parse(localStorage.getItem(calendarStoreKey)||'null');if(Array.isArray(stored))calendarEvents=stored;}catch{}
   try{const stored=JSON.parse(localStorage.getItem(featureStore.goals)||'null');if(Array.isArray(stored))goalsData=stored;}catch{}
 }
 function renderHomeOverview(){
   const scheduleCount=moneyEl('homeScheduleCount'),goalCount=moneyEl('homeGoalCount'),scheduleHost=moneyEl('homeScheduleList'),goalHost=moneyEl('homeGoalList');
   if(!scheduleCount||!goalCount||!scheduleHost||!goalHost)return;
   refreshHomeData();
   const todayKey=dateKey(new Date());
   const todayEntries=calendarEvents.filter(e=>eventDateKey(e)===todayKey).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
   const activeGoals=goalsData.filter(g=>!g.done);
   scheduleCount.textContent=String(todayEntries.length);goalCount.textContent=String(activeGoals.length);
   scheduleHost.innerHTML='';
   if(!todayEntries.length){scheduleHost.append(safeText('p','home-overview-empty','No plans for today.'));}
   else todayEntries.slice(0,3).forEach(e=>{const row=document.createElement('div');row.className='home-overview-row';const time=safeText('strong','',(e.time?new Date('2000-01-01T'+e.time).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):''));const title=safeText('span','',e.title);row.append(time,title);scheduleHost.append(row)});
   if(todayEntries.length>3){scheduleHost.append(safeText('small','home-overview-more',`+${todayEntries.length-3} more`));}
   goalHost.innerHTML='';
   if(!activeGoals.length){goalHost.append(safeText('p','home-overview-empty',goalsData.length?'All goals completed ♡':'No goals yet.'));}
   else activeGoals.slice(0,3).forEach(g=>goalHost.append(safeText('div','home-overview-row home-goal-row','♡ '+g.title)));
   if(activeGoals.length>3)goalHost.append(safeText('small','home-overview-more',`+${activeGoals.length-3} more`));
 }
 window.addEventListener('pageshow',()=>{renderHomeOverview();if(!moneyEl('calendarScreen')?.classList.contains('hidden'))renderCalendar();if(!moneyEl('scheduleScreen')?.classList.contains('hidden'))renderSchedulePage()});
 window.addEventListener('focus',()=>{renderHomeOverview()});
 window.addEventListener('storage',event=>{
   if(event.key===calendarStoreKey){
     try{const incoming=JSON.parse(event.newValue||'[]');if(Array.isArray(incoming))calendarEvents=incoming;}catch{}
     renderHomeOverview();
     if(!moneyEl('calendarScreen')?.classList.contains('hidden'))renderCalendar();
     if(!moneyEl('scheduleScreen')?.classList.contains('hidden'))renderSchedulePage();
   }
   if(event.key===featureStore.goals){
     try{const incoming=JSON.parse(event.newValue||'[]');if(Array.isArray(incoming))goalsData=incoming;}catch{}
     renderHomeOverview();
     if(!moneyEl('goalsScreen')?.classList.contains('hidden'))renderGoals();
   }
 });
 function renderCalendar(){
   const label=moneyEl('monthLabel'),grid=moneyEl('calendarDays'),dayLabel=moneyEl('selectedDateLabel'),list=moneyEl('scheduleList');
   if(!label||!grid||!list)return;
   label.textContent=new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric'}).format(calendarCursor);
   grid.innerHTML='';
   const year=calendarCursor.getFullYear(),month=calendarCursor.getMonth();
   const first=new Date(year,month,1),start=first.getDay(),days=new Date(year,month+1,0).getDate();
   for(let i=0;i<start;i++){const blank=document.createElement('span');blank.className='calendar-day blank';blank.setAttribute('aria-hidden','true');grid.append(blank)}
   for(let n=1;n<=days;n++){
     const date=new Date(year,month,n,12),key=dateKey(date),btn=document.createElement('button');
     btn.type='button';btn.className='calendar-day'+(key===dateKey(selectedCalendarDate)?' selected':'')+(key===dateKey(new Date())?' today':'');
     btn.textContent=String(n);btn.setAttribute('role','gridcell');btn.setAttribute('aria-label',prettyDay(date));
     if(calendarEvents.some(e=>eventDateKey(e)===key))btn.classList.add('has-event');
     btn.addEventListener('click',()=>{selectedCalendarDate=date;renderCalendar()});grid.append(btn);
   }
   dayLabel.textContent=prettyDay(selectedCalendarDate);
   renderHomeOverview();
   list.innerHTML='';
   const entries=calendarEvents.filter(e=>eventDateKey(e)===dateKey(selectedCalendarDate)).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
   if(!entries.length){const empty=document.createElement('p');empty.className='schedule-empty';empty.textContent='Nothing planned yet. Add a little plan for this day ♡';list.append(empty)}
   entries.forEach(e=>{const row=document.createElement('div');row.className='schedule-row';const dot=document.createElement('span');dot.className='schedule-dot';const time=document.createElement('strong');time.textContent=(e.time?new Date('2000-01-01T'+e.time).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):'');const title=document.createElement('span');title.className='schedule-event-title';title.textContent=e.title;const del=document.createElement('button');del.type='button';del.className='schedule-delete';del.textContent='×';del.setAttribute('aria-label','Delete '+e.title);del.addEventListener('click',()=>{calendarEvents=calendarEvents.filter(x=>x.id!==e.id);localStorage.setItem(calendarStoreKey,JSON.stringify(calendarEvents));renderCalendar()});row.append(dot,time,title,del);list.append(row)});
 }

 let schedulePageFilter='Today';
 function renderSchedulePage(){
   const list=moneyEl('schedulePageList'),heading=moneyEl('schedulePageHeading'),count=moneyEl('schedulePageCount');
   if(!list||!heading||!count)return;
   const todayKey=dateKey(new Date());
   let entries=[...calendarEvents];
   if(schedulePageFilter==='Today')entries=entries.filter(e=>eventDateKey(e)===todayKey);
   else if(schedulePageFilter==='Upcoming')entries=entries.filter(e=>eventDateKey(e)>=todayKey);
   entries.sort((a,b)=>eventDateKey(a).localeCompare(eventDateKey(b))||(a.time||'').localeCompare(b.time||''));
   heading.textContent=schedulePageFilter==='Today'?"Today's plans":schedulePageFilter==='Upcoming'?'Upcoming plans':'All plans';
   count.textContent=entries.length+(entries.length===1?' plan':' plans');
   renderHomeOverview();
   list.innerHTML='';
   if(!entries.length){
     const empty=document.createElement('p');empty.className='schedule-empty';
     empty.textContent=schedulePageFilter==='Today'?'Nothing planned for today yet. Add a little plan ♡':'No schedules here yet. Add a little plan ♡';
     list.append(empty);return;
   }
   entries.forEach(e=>{
     const row=document.createElement('div');row.className='schedule-row schedule-page-row'+(schedulePageFilter==='Today'?' schedule-page-today-row':'');
     const date=document.createElement('small');date.className='schedule-page-date';
     const parsed=new Date(eventDateKey(e)+'T12:00:00');date.textContent=prettyDay(parsed);
     const time=document.createElement('strong');time.textContent=(e.time?new Date('2000-01-01T'+e.time).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):'');
     const title=document.createElement('span');title.className='schedule-event-title';title.textContent=e.title;
     const del=document.createElement('button');del.type='button';del.className='schedule-delete';del.textContent='×';del.setAttribute('aria-label','Delete '+e.title);
     del.addEventListener('click',()=>{
       calendarEvents=calendarEvents.filter(x=>x.id!==e.id);
       localStorage.setItem(calendarStoreKey,JSON.stringify(calendarEvents));
       renderSchedulePage();renderCalendar();
     });
     if(schedulePageFilter!=='Today')row.append(date);row.append(time,title,del);list.append(row);
   });
 }
 document.querySelectorAll('[data-schedule-filter]').forEach(b=>b.addEventListener('click',()=>{
   schedulePageFilter=b.dataset.scheduleFilter;
   document.querySelectorAll('[data-schedule-filter]').forEach(x=>x.classList.toggle('active',x===b));
   renderSchedulePage();
 }));
 function closeSchedulePageModal(){moneyEl('schedulePageModal').classList.add('hidden')}
 moneyEl('addSchedulePage').addEventListener('click',()=>{
   moneyEl('schedulePageDate').value=dateKey(new Date());
   moneyEl('schedulePageTime').value='09:00';
   moneyEl('schedulePageTitle').value='';
   moneyEl('schedulePageModal').classList.remove('hidden');
 });
 ['closeSchedulePageModal','cancelSchedulePage'].forEach(id=>moneyEl(id).addEventListener('click',closeSchedulePageModal));
 moneyEl('schedulePageForm').addEventListener('submit',e=>{
   e.preventDefault();
   const date=moneyEl('schedulePageDate').value,time=moneyEl('schedulePageTime').value,title=moneyEl('schedulePageTitle').value.trim();
   if(!date||!time||!title)return;
   calendarEvents.push({id:Date.now(),date,time,title});
   localStorage.setItem(calendarStoreKey,JSON.stringify(calendarEvents));
   closeSchedulePageModal();renderSchedulePage();renderCalendar();
 });
 moneyEl('prevMonth').addEventListener('click',()=>{calendarCursor.setMonth(calendarCursor.getMonth()-1);renderCalendar()});
 moneyEl('nextMonth').addEventListener('click',()=>{calendarCursor.setMonth(calendarCursor.getMonth()+1);renderCalendar()});
 function closeSchedule(){moneyEl('scheduleModal').classList.add('hidden')}
 moneyEl('addSchedule').addEventListener('click',()=>{moneyEl('scheduleTime').value='09:00';moneyEl('scheduleTitle').value='';moneyEl('scheduleModal').classList.remove('hidden')});
 ['closeScheduleModal','cancelSchedule'].forEach(id=>moneyEl(id).addEventListener('click',closeSchedule));
 moneyEl('scheduleForm').addEventListener('submit',e=>{e.preventDefault();const title=moneyEl('scheduleTitle').value.trim(),time=moneyEl('scheduleTime').value;if(!title||!time)return;calendarEvents.push({id:Date.now(),date:dateKey(selectedCalendarDate),time,title});localStorage.setItem(calendarStoreKey,JSON.stringify(calendarEvents));closeSchedule();renderCalendar()});

 document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>setPage(b.dataset.page||'home')));
 document.querySelectorAll('.money-tab').forEach(b=>b.addEventListener('click',()=>showMoneyTab(b.dataset.tab)));
 function openTransaction(kind){moneyType=kind;moneyEl('moneyModalTitle').textContent=kind==='income'?'Add Income':'Add Expense';moneyEl('moneyDescription').value='';moneyEl('moneyAmount').value='';moneyEl('moneyDate').value=new Date().toISOString().slice(0,10);fillWalletSelect('moneyWallet');moneyEl('moneyModal').classList.remove('hidden')}
 ['openIncome','transactionAdd'].forEach(id=>moneyEl(id).addEventListener('click',()=>openTransaction('income')));
 moneyEl('openExpense').addEventListener('click',()=>openTransaction('expense'));
 function closeModal(id){moneyEl(id).classList.add('hidden')}
 ['closeMoneyModal','cancelMoney'].forEach(id=>moneyEl(id).addEventListener('click',()=>closeModal('moneyModal')));
 moneyEl('moneyForm').addEventListener('submit',e=>{e.preventDefault();const amount=Number(moneyEl('moneyAmount').value);if(!(amount>0))return;moneyData.transactions.push({id:Date.now(),kind:moneyType,description:moneyEl('moneyDescription').value.trim(),amount,wallet:moneyEl('moneyWallet').value,date:moneyEl('moneyDate').value});saveMoney();window.dispatchEvent(new CustomEvent('local-money-changed'));closeModal('moneyModal');renderMoney();showMoneyTab('transactions')});
 moneyEl('openTransfer').addEventListener('click',()=>{moneyEl('transferDate').value=new Date().toISOString().slice(0,10);fillWalletSelect('fromWallet');fillWalletSelect('toWallet',moneyData.wallets[1]?.id);moneyEl('transferModal').classList.remove('hidden')});
 ['closeTransferModal','cancelTransfer'].forEach(id=>moneyEl(id).addEventListener('click',()=>closeModal('transferModal')));
 moneyEl('transferForm').addEventListener('submit',e=>{e.preventDefault();const from=moneyEl('fromWallet').value,to=moneyEl('toWallet').value,amount=Number(moneyEl('transferAmount').value);if(from===to){alert('Choose two different wallets.');return}if(!(amount>0)){return}renderMoney();const source=walletById(from);if(!source||source.balance<amount){alert('This wallet does not have enough balance for that transfer.');return}moneyData.transactions.push({id:Date.now(),kind:'transfer',description:'Wallet transfer',amount,from,to,date:moneyEl('transferDate').value});saveMoney();window.dispatchEvent(new CustomEvent('local-money-changed'));closeModal('transferModal');renderMoney();showMoneyTab('transactions')});
 moneyEl('addWallet').addEventListener('click',()=>{const name=prompt('Wallet name (for example, Seabank):');if(!name||!name.trim())return;const clean=name.trim();if(moneyData.wallets.some(w=>w.name.toLowerCase()===clean.toLowerCase())){alert('That wallet already exists.');return}moneyData.wallets.push({id:'wallet-'+Date.now(),name:clean,icon:'👛',balance:0});saveMoney();renderMoney()});
 document.querySelectorAll('.filter-chip').forEach(b=>b.addEventListener('click',()=>{moneyFilter=b.dataset.filter;document.querySelectorAll('.filter-chip').forEach(x=>x.classList.toggle('active',x===b));renderMoney()}));


 // Health page: gentle personal routine logging. No weight or appearance tracking.
 const healthStoreKey='learningLifeHealthLogsV1';
 let healthLogs=[];
 try{const saved=JSON.parse(localStorage.getItem(healthStoreKey)||'[]');healthLogs=Array.isArray(saved)?saved:[]}catch{healthLogs=[]}
 let healthTab='today';
 const saveHealthLogs=()=>localStorage.setItem(healthStoreKey,JSON.stringify(healthLogs));
 const healthToday=()=>new Date().toISOString().slice(0,10);
 const healthEl=id=>document.getElementById(id);
 function healthSetTab(tab){
   healthTab=tab;
   document.querySelectorAll('[data-health-tab]').forEach(b=>b.classList.toggle('active',b.dataset.healthTab===tab));
   ['today','history','reports'].forEach(k=>healthEl('health'+k[0].toUpperCase()+k.slice(1)+'Panel').classList.toggle('hidden',k!==tab));
   if(tab==='history')renderHealthHistory();
   if(tab==='reports')renderHealthReports();
 }
 function healthFormReset(){
   healthEl('healthForm').reset();
   healthEl('healthDate').value=healthToday();
   healthEl('healthWater').value='0';
   healthEl('healthDateLabel').textContent=new Date().toLocaleDateString('en-PH',{month:'short',day:'numeric'});
 }
 function renderHealth(){
   if(!healthEl('healthForm'))return;
   healthFormReset();
   const current=healthLogs.find(x=>x.date===healthToday());
   if(current)healthLoadRecord(current);
   healthSetTab(healthTab);
 }
 function healthLoadRecord(r){
   healthEl('healthDate').value=r.date||healthToday();
   healthEl('healthWater').value=r.water??0;
   healthEl('healthSleep').value=r.sleep??'';
   healthEl('healthBreakfast').checked=!!r.breakfast;
   healthEl('healthLunch').checked=!!r.lunch;
   healthEl('healthDinner').checked=!!r.dinner;
   healthEl('healthMovement').value=r.movement??'';
   healthEl('healthMood').value=r.mood||'';
   healthEl('healthNote').value=r.note||'';
   healthEl('healthDateLabel').textContent=new Date((r.date||healthToday())+'T12:00:00').toLocaleDateString('en-PH',{month:'short',day:'numeric'});
 }
 function renderHealthHistory(){
   const host=healthEl('healthHistoryList');if(!host)return;host.innerHTML='';
   const rows=[...healthLogs].sort((a,b)=>b.date.localeCompare(a.date));
   healthEl('healthHistoryCount').textContent=rows.length+(rows.length===1?' record':' records');
   if(!rows.length){host.append(makeEmpty('No check-ins yet. Your first small note can go here ♡'));return}
   rows.forEach(r=>{
     const card=document.createElement('article');card.className='health-history-card';
     const head=document.createElement('div');head.className='health-history-head';
     const date=document.createElement('b');date.textContent=new Date(r.date+'T12:00:00').toLocaleDateString('en-PH',{weekday:'short',month:'short',day:'numeric',year:'numeric'});
     const edit=document.createElement('button');edit.type='button';edit.className='debt-small-button';edit.textContent='Edit';edit.addEventListener('click',()=>{healthSetTab('today');healthLoadRecord(r)});
     head.append(date,edit);
     const details=document.createElement('p');const meals=['breakfast','lunch','dinner'].filter(k=>r[k]).map(k=>k[0].toUpperCase()+k.slice(1));
     const parts=[`💧 ${r.water??0} glasses`,r.sleep!==''&&r.sleep!=null?`🌙 ${r.sleep} hrs sleep`:null,meals.length?`🍽️ ${meals.join(', ')}`:null,Number(r.movement)>0?`🚶 ${r.movement} min movement`:null,r.mood?`🌷 ${r.mood}`:null].filter(Boolean);
     details.textContent=parts.join(' · ')||'No details recorded';
     card.append(head,details);
     if(r.note){const note=document.createElement('small');note.textContent=r.note;card.append(note)}
     const del=document.createElement('button');del.type='button';del.className='feature-delete';del.textContent='×';del.setAttribute('aria-label','Delete health record');del.addEventListener('click',()=>{if(!confirm('Delete this health record?'))return;healthLogs=healthLogs.filter(x=>x.id!==r.id);saveHealthLogs();renderHealthHistory()});card.append(del);
     host.append(card);
   });
 }
 function renderHealthReports(){
   const now=new Date(),month=now.toISOString().slice(0,7),rows=healthLogs.filter(r=>(r.date||'').slice(0,7)===month);
   healthEl('healthReportMonth').textContent=now.toLocaleDateString('en-PH',{month:'long',year:'numeric'});
   healthEl('healthReportDays').textContent=rows.length;
   const sleeps=rows.map(r=>Number(r.sleep)).filter(n=>Number.isFinite(n)&&n>0);
   const waters=rows.map(r=>Number(r.water)).filter(n=>Number.isFinite(n));
   const avg=(a,suffix)=>a.length?(a.reduce((s,n)=>s+n,0)/a.length).toFixed(1)+suffix:'—';
   healthEl('healthReportSleep').textContent=avg(sleeps,' hrs');
   healthEl('healthReportWater').textContent=avg(waters,' glasses');
   healthEl('healthReportMeals').textContent=rows.reduce((s,r)=>s+['breakfast','lunch','dinner'].filter(k=>r[k]).length,0);
   healthEl('healthReportMovement').textContent=rows.filter(r=>Number(r.movement)>0).length;
   healthEl('healthReportMood').textContent=rows.filter(r=>!!r.mood).length;
 }
 document.querySelectorAll('[data-health-tab]').forEach(b=>b.addEventListener('click',()=>healthSetTab(b.dataset.healthTab)));
 healthEl('healthDate')?.addEventListener('change',()=>{
   const d=healthEl('healthDate').value,existing=healthLogs.find(x=>x.date===d);
   if(existing)healthLoadRecord(existing);
   else{healthEl('healthForm').reset();healthEl('healthDate').value=d;healthEl('healthWater').value='0'}
   healthEl('healthDateLabel').textContent=d?new Date(d+'T12:00:00').toLocaleDateString('en-PH',{month:'short',day:'numeric'}):'';
 });
 healthEl('healthForm')?.addEventListener('submit',e=>{
   e.preventDefault();
   const date=healthEl('healthDate').value,water=Number(healthEl('healthWater').value||0),sleepRaw=healthEl('healthSleep').value,movementRaw=healthEl('healthMovement').value;
   const sleep=sleepRaw===''?'':Number(sleepRaw),movement=movementRaw===''?'':Number(movementRaw);
   if(!date||water<0||water>30||(sleep!==''&&(sleep<0||sleep>24))||(movement!==''&&(movement<0||movement>600)))return;
   const record={id:'health-'+date,date,water,sleep,breakfast:healthEl('healthBreakfast').checked,lunch:healthEl('healthLunch').checked,dinner:healthEl('healthDinner').checked,movement,mood:healthEl('healthMood').value,note:healthEl('healthNote').value.trim()};
   const index=healthLogs.findIndex(x=>x.date===date);
   if(index>=0)healthLogs[index]=record;else healthLogs.push(record);
   saveHealthLogs();healthEl('healthDateLabel').textContent='Saved ♡';
   if(healthTab==='history')renderHealthHistory();
 });
 healthEl('healthClear')?.addEventListener('click',healthFormReset);


 // Rehydrate in-memory page models when another signed-in device updates the cloud copy.
 window.addEventListener('shared-app-data-updated', event => {
   if (event.detail?.appId !== 'working-life') return;
   const keys = new Set(event.detail.keys || []);
   const readObject = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
   if (keys.has('learningLifeName')) {
     const accountName = (localStorage.getItem('learningLifeName') || '').trim();
     if (accountName) {
       if (dashboard.classList.contains('hidden')) openDashboard(accountName);
       else $('greeting').innerHTML = `${(new Date().getHours()<12?'Good morning':new Date().getHours()<18?'Good afternoon':'Good evening')}, ${escapeHtml(accountName)}! <span>♡</span>`;
     }
   }
   if (keys.has(moneyKey)) {
     const incoming = readObject(moneyKey);
     moneyData = incoming && typeof incoming === 'object'
       ? { ...incoming, transactions: Array.isArray(moneyData.transactions) ? moneyData.transactions : [] }
       : { wallets: defaultWallets.map(w => ({...w})), transactions: Array.isArray(moneyData.transactions) ? moneyData.transactions : [] };
     renderMoney();
   }
   if (keys.has(debtStoreKey)) {
     const incoming = readObject(debtStoreKey);
     debtData = incoming && typeof incoming === 'object' ? { ...debtData, ...incoming } : { categories: [...defaultDebtCategories], debts: [], payments: [], migratedLegacyKeys: [] };
     renderDebtTracker();
   }
   if (keys.has(featureStore.notes)) notesData = loadFeature('notes');
   if (keys.has(featureStore.goals)) goalsData = loadFeature('goals');
   if (keys.has(featureStore.tasks)) tasksData = loadFeature('tasks');
   if (keys.has(extraKeys.habit)) habitsData = readArray(extraKeys.habit);
   if (keys.has(extraKeys.reminders)) remindersData = readArray(extraKeys.reminders);
   if (keys.has(extraKeys.journal)) journalData = readArray(extraKeys.journal);
   if (keys.has(extraKeys.savings)) savingsData = readArray(extraKeys.savings);
   if (keys.has(calendarStoreKey)) {
     const incoming = readObject(calendarStoreKey);
     calendarEvents = Array.isArray(incoming) ? incoming : [];
   }
   if (keys.has(healthStoreKey)) {
     const incoming = readObject(healthStoreKey);
     healthLogs = Array.isArray(incoming) ? incoming : [];
   }
   renderHomeOverview();
   renderCalendar();
   renderSchedulePage();
   renderNotes(); renderGoals(); renderFullTasks(); renderHabits();
   renderReminders(); renderJournal(); renderSavings(); renderHealthHistory(); renderHealthReports();
   if (keys.has('learningLifeTheme') || keys.has('learningLifeTextSize')) { loadSettings(); applyPreferences(); }
   if (keys.has('learningLifeBibleVerseDay') || keys.has('learningLifeBibleVerseIndex')) renderBible();
 });

 window.moneySyncAdapter={app:'working-life'
,getTransactions(){return moneyData.transactions.map(t=>({id:String(t.id),kind:t.kind,description:t.description||'',amount:Number(t.amount||0),wallet:walletById(t.wallet)?.name||'Cash',from:walletById(t.from)?.name||'',to:walletById(t.to)?.name||'',date:t.date||new Date().toISOString().slice(0,10),originApp:t.syncOriginApp||'working-life',originId:t.syncOriginId||String(t.id),isSyncedCopy:!!t.syncOriginApp}));},applyRemote(rows){const remoteKeys=new Set(rows.map(r=>String(r.origin_app)+'|'+String(r.origin_transaction_id)));const beforeCount=moneyData.transactions.length;moneyData.transactions=moneyData.transactions.filter(t=>!t.syncOriginApp||remoteKeys.has(String(t.syncOriginApp)+'|'+String(t.syncOriginId)));let changed=moneyData.transactions.length!==beforeCount;for(const r of rows){const originId=String(r.origin_transaction_id);const exists=moneyData.transactions.some(t=>(t.syncOriginApp===r.origin_app&&String(t.syncOriginId)===originId)||(r.origin_app==='working-life'&&!t.syncOriginApp&&String(t.id)===originId));if(exists)continue;const findOrAddWallet=name=>{const clean=name||'Cash';let w=moneyData.wallets.find(x=>x.name.toLowerCase()===clean.toLowerCase());if(!w){w={id:'sync-wallet-'+clean.toLowerCase().replace(/[^a-z0-9]+/g,'-'),name:clean,icon:'👛',balance:0};moneyData.wallets.push(w);}return w.id;};const kind=r.kind==='income'?'income':r.kind==='expense'?'expense':'transfer';moneyData.transactions.push({id:'sync-'+r.origin_app+'-'+r.origin_transaction_id,kind,description:r.description||'Synced transaction',amount:Number(r.amount),wallet:findOrAddWallet(r.wallet),from:findOrAddWallet(r.from_wallet),to:findOrAddWallet(r.to_wallet),date:r.transaction_date||new Date().toISOString().slice(0,10),syncOriginApp:r.origin_app,syncOriginId:String(r.origin_transaction_id)});changed=true;}if(changed){localStorage.setItem(moneyKey,JSON.stringify(moneyData));renderMoney();}}};

})();
