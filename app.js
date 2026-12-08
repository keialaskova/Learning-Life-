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
 const defaultWallets=[{id:'cash',name:'Cash',icon:'👛',balance:0,status:'active',aliases:[]},{id:'gcash',name:'GCash',icon:'📘',balance:0,status:'active',aliases:[]},{id:'maribank',name:'MariBank',icon:'🏦',balance:0,status:'active',aliases:['Bank']},{id:'maya',name:'Maya',icon:'💵',balance:0,status:'active',aliases:[]}];
 let moneyData;
 try{moneyData=JSON.parse(localStorage.getItem(moneyKey))||{wallets:defaultWallets,transactions:[]}}catch{moneyData={wallets:defaultWallets,transactions:[]}}
 if(!Array.isArray(moneyData.wallets))moneyData.wallets=defaultWallets.map(w=>({...w}));
 moneyData.wallets=moneyData.wallets.map(w=>({...w,status:w.status==='archived'?'archived':'active',aliases:Array.isArray(w.aliases)?w.aliases:[],createdAt:w.createdAt||'1970-01-01T00:00:00.000Z',updatedAt:w.updatedAt||w.createdAt||'1970-01-01T00:00:00.000Z'}));
 if(!Array.isArray(moneyData.deletedWallets))moneyData.deletedWallets=[];
 if(!Array.isArray(moneyData.deletedTransactions))moneyData.deletedTransactions=[];
 if(!Array.isArray(moneyData.transactions))moneyData.transactions=[];
 let workSessionsReportData=[];try{const cached=JSON.parse(localStorage.getItem('learningLifeWorkSessionsReportCacheV1')||'[]');if(Array.isArray(cached))workSessionsReportData=cached;}catch{}
 let moneyType='income',moneyFilter='all',editingMoneyTransactionId=null;
 const peso=n=>'₱'+Number(n||0).toLocaleString('en-PH',{minimumFractionDigits:2,maximumFractionDigits:2});
 const saveMoney=()=>localStorage.setItem(moneyKey,JSON.stringify(moneyData));
 const moneyEl=id=>document.getElementById(id);
 const walletById=id=>moneyData.wallets.find(w=>w.id===id);
 function savingsAmount(){
   try{const v=JSON.parse(localStorage.getItem('learningLifeSavings')||'null');if(Array.isArray(v))return v.reduce((s,x)=>s+Number(x.amount||0),0);if(typeof v==='number')return v;
   const n=JSON.parse(localStorage.getItem('learningLifeSavingsTotal')||'0');return Number(n)||0}catch{return 0}
 }
 function fillWalletSelect(id,selected){const el=moneyEl(id);if(!el)return;el.innerHTML='';moneyData.wallets.filter(w=>w.status!=='archived').forEach(w=>{const o=document.createElement('option');o.value=w.id;o.textContent=w.name;el.append(o)});const selectedWallet=selected?walletById(selected):null;if(selectedWallet?.status==='archived'){const o=document.createElement('option');o.value=selectedWallet.id;o.textContent=selectedWallet.name+' · Archived (existing transaction)';o.selected=true;el.append(o);}else if(selectedWallet)el.value=selected;}
 function walletRow(w,manage=false){const row=document.createElement('div');row.className='wallet-row'+(w.status==='archived'?' wallet-row-archived':'');const icon=document.createElement('span');icon.className='wallet-emoji';icon.textContent=w.icon||'👛';const name=document.createElement('span');name.className='wallet-name';name.textContent=w.name+(w.status==='archived'?' · Archived':'');const balance=document.createElement('strong');balance.className='wallet-balance';balance.textContent=peso(w.balance);row.append(icon,name,balance);if(manage){const actions=document.createElement('div');actions.className='wallet-row-actions';const edit=document.createElement('button');edit.type='button';edit.textContent='Edit';edit.addEventListener('click',()=>renameWallet(w.id));const archive=document.createElement('button');archive.type='button';archive.textContent=w.status==='archived'?'Restore':'Archive';archive.addEventListener('click',()=>toggleWalletArchive(w.id));const del=document.createElement('button');del.type='button';del.textContent='Delete';del.className='wallet-delete';del.disabled=moneyData.transactions.some(t=>t.wallet===w.id||t.from===w.id||t.to===w.id);del.title=del.disabled?'This wallet has transaction history. Archive it instead.':'Delete unused wallet';del.addEventListener('click',()=>deleteWallet(w.id));actions.append(edit,archive,del);row.append(actions);}return row}
 function walletIsUsed(id){const w=walletById(id);const labels=new Set([w?.name,...(w?.aliases||[])].filter(Boolean).map(x=>String(x).toLowerCase()));return moneyData.transactions.some(t=>t.wallet===id||t.from===id||t.to===id||labels.has(String(t.walletName||t.wallet||'').toLowerCase())||labels.has(String(t.fromWalletName||t.from||'').toLowerCase())||labels.has(String(t.toWalletName||t.to||'').toLowerCase()))}
 function walletChanged(){saveMoney();renderMoney();window.dispatchEvent(new CustomEvent('local-wallets-changed'));}
 function addWallet(){const name=prompt('Wallet name (for example, Seabank):');if(!name||!name.trim())return;const clean=name.trim();if(moneyData.wallets.some(w=>w.name.toLowerCase()===clean.toLowerCase())){alert('That wallet already exists.');return}const now=new Date().toISOString();moneyData.wallets.push({id:'wallet-'+(crypto.randomUUID?crypto.randomUUID():Date.now()),name:clean,icon:'👛',balance:0,status:'active',aliases:[],createdAt:now,updatedAt:now});walletChanged();}
 function renameWallet(id){const wallet=walletById(id);if(!wallet)return;const name=prompt('Rename wallet:',wallet.name);if(!name||!name.trim())return;const clean=name.trim();if(moneyData.wallets.some(w=>w.id!==id&&w.name.toLowerCase()===clean.toLowerCase())){alert('A wallet with that name already exists.');return}if(clean===wallet.name)return;wallet.aliases=[...new Set([...(wallet.aliases||[]),wallet.name])];wallet.name=clean;wallet.updatedAt=new Date().toISOString();walletChanged();}
 function toggleWalletArchive(id){const wallet=walletById(id);if(!wallet)return;if(wallet.status==='archived'&&moneyData.wallets.some(w=>w.id!==id&&w.status==='active'&&w.name.toLowerCase()===wallet.name.toLowerCase())){alert('Another active wallet already uses this name. Rename one wallet before restoring it.');return;}if(wallet.status!=='archived'&&walletIsUsed(id)){if(!confirm('This wallet has transaction history. Archive it? Existing records will remain, but the wallet will no longer be available for new transactions.'))return;}wallet.status=wallet.status==='archived'?'active':'archived';wallet.updatedAt=new Date().toISOString();walletChanged();}
 function deleteWallet(id){const wallet=walletById(id);if(!wallet)return;if(walletIsUsed(id)){alert('This wallet has transaction history and cannot be deleted. Archive it instead.');return}if(!confirm('Delete the unused wallet “'+wallet.name+'”?'))return;moneyData.deletedWallets.push({id:String(wallet.id),name:wallet.name,icon:wallet.icon||'👛',aliases:Array.isArray(wallet.aliases)?wallet.aliases:[],createdAt:wallet.createdAt||new Date().toISOString(),status:'deleted',deletedAt:new Date().toISOString(),updatedAt:new Date().toISOString()});moneyData.wallets=moneyData.wallets.filter(w=>w.id!==id);walletChanged();}
 function deleteMoneyTransaction(id){const transaction=moneyData.transactions.find(t=>String(t.id)===String(id));if(!transaction)return;if(transaction.syncOriginApp||transaction.debtPaymentId){alert(transaction.debtPaymentId?'This payment is managed by Debt Tracker. Edit or remove it there to keep the debt balance consistent.':'This synced transaction is managed by its original app. Edit or delete it there to keep both apps consistent.');return;}if(!confirm('Delete this transaction? Wallet balances and reports will be recalculated.'))return;moneyData.deletedTransactions.push({...transaction,isDeleted:true,updatedAt:new Date().toISOString()});moneyData.transactions=moneyData.transactions.filter(t=>String(t.id)!==String(id));saveMoney();window.dispatchEvent(new CustomEvent('local-money-changed'));renderMoney();}
 function renderMoney(){
   moneyData.wallets.forEach(w=>w.balance=0);
   moneyData.transactions.forEach(t=>{if(t.kind==='income'){const w=walletById(t.wallet);if(w)w.balance+=t.amount}else if(t.kind==='expense'){const w=walletById(t.wallet);if(w)w.balance-=t.amount}else if(t.kind==='transfer'){const a=walletById(t.from),b=walletById(t.to);if(a)a.balance-=t.amount;if(b)b.balance+=t.amount}});
   saveMoney();
   const income=moneyData.transactions.filter(t=>t.kind==='income').reduce((s,t)=>s+t.amount,0);
   const expense=moneyData.transactions.filter(t=>t.kind==='expense').reduce((s,t)=>s+t.amount,0);
   moneyEl('incomeTotal').textContent=peso(income);moneyEl('expenseTotal').textContent=peso(expense);moneyEl('savingsTotal').textContent=peso(savingsAmount());
   const overview=moneyEl('walletOverview'),manager=moneyEl('walletManager');overview.innerHTML='';manager.innerHTML='';
   moneyData.wallets.filter(w=>w.status!=='archived').forEach(w=>overview.append(walletRow(w)));
   moneyData.wallets.forEach(w=>manager.append(walletRow(w,true)));
   fillWalletSelect('moneyWallet');fillWalletSelect('fromWallet');fillWalletSelect('toWallet',moneyData.wallets.filter(w=>w.status!=='archived')[1]?.id);
   const list=moneyEl('transactionList');list.innerHTML='';
   const items=[...moneyData.transactions].reverse().filter(t=>moneyFilter==='all'||t.kind===moneyFilter);
   if(!items.length){const empty=document.createElement('p');empty.className='money-hint';empty.textContent='No transactions yet. Add income or expenses to get started.';list.append(empty)}
   items.forEach(t=>{const row=document.createElement('div');row.className='money-transaction';const sym=document.createElement('span');sym.className='transaction-symbol';sym.textContent=t.kind==='income'?'⬆':t.kind==='expense'?'⬇':'⇄';const info=document.createElement('div');info.className='transaction-info';const title=document.createElement('b');title.textContent=t.description;const sub=document.createElement('small');const kindLabel=t.kind==='income'&&t.incomeType==='salary'?'Salary · ':'';sub.textContent=kindLabel+t.date+' · '+(t.kind==='transfer'?`${walletById(t.from)?.name||t.fromWalletName||'Wallet'} → ${walletById(t.to)?.name||t.toWalletName||'Wallet'}`:(walletById(t.wallet)?.name||t.walletName||'Wallet'));info.append(title,sub);const value=document.createElement('strong');value.className='transaction-value '+(t.kind==='income'?'income':t.kind==='expense'?'expense':'');value.textContent=(t.kind==='income'?'+':t.kind==='expense'?'−':'')+peso(t.amount);row.append(sym,info,value);if(!t.syncOriginApp&&!t.debtPaymentId){const actions=document.createElement('div');actions.className='wallet-row-actions';const edit=document.createElement('button');edit.type='button';edit.textContent='Edit';edit.addEventListener('click',()=>t.kind==='transfer'?openTransfer(t.id):openTransaction(t.kind,t.id));const del=document.createElement('button');del.type='button';del.textContent='Delete';del.addEventListener('click',()=>deleteMoneyTransaction(t.id));actions.append(edit,del);row.append(actions);}else{const tag=document.createElement('small');tag.textContent=t.debtPaymentId?'Managed in Debt Tracker': 'Synced · edit in source app';tag.className='money-hint';row.append(tag);}list.append(row)});
 }
 function showMoneyTab(tab){document.querySelectorAll('.money-tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));['overview','transactions','wallets'].forEach(k=>moneyEl('money-'+k).classList.toggle('hidden',k!==tab))}

 // Store calendar dates as local dates; UTC ISO strings are for timestamps/instants only.
 const localDateISO=(date=new Date())=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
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
 const debtToday=()=>localDateISO();
 const debtPaymentsFor=id=>debtData.payments.filter(p=>p.debtId===id);
 const debtPaid=d=>debtPaymentsFor(d.id).reduce((s,p)=>s+Number(p.amount||0),0);
 const debtBalance=d=>Math.max(0,Number(d.principal||0)-debtPaid(d));
 const debtPaidMonths=d=>Math.min(Number(d.months||1),Math.floor((debtPaid(d)+0.000001)/Math.max(0.01,Number(d.monthlyPayment||1))));
 function debtAddMonths(dateString,months){const d=new Date(dateString+'T12:00:00');const day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+months);const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();d.setDate(Math.min(day,last));return localDateISO(d)}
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

 function setPage(page){if(!['home','calendar','money','more','notes','goals','tasks','habit','reminders','reports','journal','settings','bible','savings','about','schedule','health','debtTracker','levelup','chatAdmin'].includes(page))page='home';
   const ds=moneyEl('dashboardScreen'),ms=moneyEl('moneyScreen'),cs=moneyEl('calendarScreen');
   const calendar=page==='calendar',money=page==='money',home=page==='home';
   ds.classList.remove('hidden');
   const banner=ds.querySelector('.top-banner'),homeContent=ds.querySelector('main.dashboard');
   if(banner)banner.classList.toggle('hidden',!home);
   if(homeContent)homeContent.classList.toggle('hidden',!home);
   ms.classList.toggle('hidden',!money);
   cs.classList.toggle('hidden',!calendar);
   ['more','notes','goals','tasks','habit','reminders','reports','journal','settings','bible','savings','about','schedule','health','debtTracker','levelup','chatAdmin'].forEach(k=>moneyEl(k+'Screen').classList.toggle('hidden',page!==k));
   document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===page || (['notes','goals','tasks','habit','reminders','reports','journal','settings','bible','savings','about','schedule','health','debtTracker','chatAdmin'].includes(page)&&b.dataset.page==='more')));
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
   if(page==='levelup')window.dispatchEvent(new CustomEvent('levelup-open'));
   if(page==='chatAdmin')window.dispatchEvent(new CustomEvent('learning-life-chat-open'));
 }
// Notes, Goals, and Tasks are independent pages opened from More.
 const featureStore={notes:'learningLifeNotesV1',goals:'learningLifeGoalsV1',tasks:'learningLifeTasksV1'};
 function loadFeature(key){try{const v=JSON.parse(localStorage.getItem(featureStore[key])||'[]');return Array.isArray(v)?v:[]}catch{return []}}
 function saveFeature(key,value){localStorage.setItem(featureStore[key],JSON.stringify(value))}
 let notesData=loadFeature('notes'),goalsData=loadFeature('goals'),tasksData=loadFeature('tasks');
 let noteFilter='All',taskFilter='All';
 const makeEmpty=(message)=>{const p=document.createElement('p');p.className='feature-empty';p.textContent=message;return p};
 function renderNotes(){const host=moneyEl('notesList');if(!host)return;host.innerHTML='';const rows=notesData.filter(n=>noteFilter==='All'||n.category===noteFilter);if(!rows.length){host.append(makeEmpty('No notes in this category yet. Tap + to add your first note ♡'));return}rows.forEach(n=>{const card=document.createElement('article');card.className='note-card';const head=document.createElement('div');head.className='note-card-head';const folder=document.createElement('span');folder.textContent='📁';const title=document.createElement('h2');title.textContent=n.title;head.append(folder,title);const body=document.createElement('p');body.textContent=n.body;const tag=document.createElement('small');tag.textContent=n.category;const del=document.createElement('button');del.className='feature-delete';del.type='button';del.textContent='×';del.setAttribute('aria-label','Delete note');del.addEventListener('click',()=>{notesData=notesData.filter(x=>x.id!==n.id);saveFeature('notes',notesData);renderNotes()});card.append(head,body,tag,del);host.append(card)})}
 function renderGoals(){const host=moneyEl('goalsList');if(!host)return;host.innerHTML='';const done=goalsData.filter(g=>g.done).length,total=goalsData.length;moneyEl('goalProgressText').textContent=`${done} / ${total} Completed`;moneyEl('goalProgressBar').style.width=(total?done/total*100:0)+'%';renderHomeOverview();if(!total){host.append(makeEmpty('Your goals will appear here. Tap + to add a goal ♡'));return}goalsData.forEach(g=>{const row=document.createElement('label');row.className='goal-row'+(g.done?' completed':'');const check=document.createElement('input');check.type='checkbox';check.checked=!!g.done;check.addEventListener('change',()=>{g.done=check.checked;saveFeature('goals',goalsData);if(window.LevelUp){const key=`working-life:goal_completed:${g.id}`;if(g.done)window.LevelUp.award('goal_completed',g.id,'Completed goal: '+g.title);else window.LevelUp.reverseEvent(key);}renderGoals()});const title=document.createElement('span');title.textContent=g.title;const del=document.createElement('button');del.type='button';del.className='feature-delete';del.textContent='×';del.setAttribute('aria-label','Delete goal');del.addEventListener('click',e=>{e.preventDefault();goalsData=goalsData.filter(x=>x.id!==g.id);saveFeature('goals',goalsData);if(g.done&&window.LevelUp)window.LevelUp.reverseEvent(`working-life:goal_completed:${g.id}`);renderGoals()});row.append(check,title,del);host.append(row)})}
 function renderFullTasks(){const host=moneyEl('fullTasksList');if(!host)return;host.innerHTML='';const rows=tasksData.filter(t=>taskFilter==='All'||(taskFilter==='Today'&&!t.done&&t.when==='Today')||(taskFilter==='Upcoming'&&!t.done&&t.when!=='Today')||(taskFilter==='Done'&&t.done));if(!rows.length){host.append(makeEmpty('No tasks here yet. Tap + to add a task ♡'));return}rows.forEach(t=>{const row=document.createElement('label');row.className='full-task-row'+(t.done?' completed':'');const check=document.createElement('input');check.type='checkbox';check.checked=!!t.done;check.addEventListener('change',()=>{t.done=check.checked;saveFeature('tasks',tasksData);if(window.LevelUp){const key=`working-life:task_completed:${t.id}`;if(t.done)window.LevelUp.award('task_completed',t.id,'Completed task: '+t.title);else window.LevelUp.reverseEvent(key);}renderFullTasks()});const title=document.createElement('span');title.textContent=t.title;const due=document.createElement('small');due.className='task-due '+(t.when==='Today'?'due-today':'due-upcoming');due.textContent=t.when;row.append(check,title,due);host.append(row)})}
 moneyEl('addNote').addEventListener('click',()=>{const title=prompt('Note title:');if(!title||!title.trim())return;const body=prompt('Write your note:')||'';const category=prompt('Category: Work, Personal, or Ideas','Personal')||'Personal';const allowed=['Work','Personal','Ideas'];notesData.unshift({id:Date.now(),title:title.trim(),body:body.trim(),category:allowed.includes(category.trim())?category.trim():'Personal'});saveFeature('notes',notesData);renderNotes()});
 moneyEl('addGoal').addEventListener('click',()=>{const title=prompt('What goal would you like to add?');if(!title||!title.trim())return;goalsData.push({id:Date.now(),title:title.trim(),done:false});saveFeature('goals',goalsData);renderGoals()});
 moneyEl('addFullTask').addEventListener('click',()=>{const title=prompt('What task do you need to do?');if(!title||!title.trim())return;const when=prompt('When? Enter Today or Tomorrow','Today')||'Today';tasksData.push({id:Date.now(),title:title.trim(),when:when.trim().toLowerCase()==='today'?'Today':'Tomorrow',done:false});saveFeature('tasks',tasksData);renderFullTasks()});
 // Home dashboard quick-add uses the same persistent task list as the Tasks page.
 const homeTaskHost=document.querySelector('.tasks-card');
 let sharedTaskReportState=null;
 function renderHomeTasks(){if(!homeTaskHost)return;const rows=tasksData.filter(t=>t.when==='Today');homeTaskHost.querySelectorAll('.task-row,.home-task-empty').forEach(n=>n.remove());const count=homeTaskHost.querySelectorAll('.task-check');const heading=homeTaskHost.querySelector('.section-heading');rows.forEach(t=>{const row=document.createElement('label');row.className='task-row';const check=document.createElement('input');check.type='checkbox';check.className='task-check';check.checked=!!t.done;check.addEventListener('change',()=>{t.done=check.checked;saveFeature('tasks',tasksData);if(window.LevelUp){const key=`working-life:task_completed:${t.id}`;if(t.done)window.LevelUp.award('task_completed',t.id,'Completed task: '+t.title);else window.LevelUp.reverseEvent(key);}renderHomeTasks();renderFullTasks();});const title=document.createElement('span');title.textContent=t.title;row.append(check,title);homeTaskHost.append(row);});if(!rows.length){const empty=document.createElement('p');empty.className='home-task-empty';empty.textContent='No tasks for today. Tap + to add one.';homeTaskHost.append(empty);}const done=rows.filter(t=>t.done).length;const counter=moneyEl('taskCount');if(counter)counter.textContent=done+'/'+rows.length;}
 const homeAdd=homeTaskHost?.querySelector('.small-add');if(homeAdd)homeAdd.addEventListener('click',()=>{if(window.learningLifeSharedTasksReady){window.dispatchEvent(new CustomEvent('learning-life-open-shared-tasks'));return;}const title=prompt('What task do you need to do today?');if(!title||!title.trim())return;const task={id:Date.now(),title:title.trim(),when:'Today',done:false};tasksData.push(task);saveFeature('tasks',tasksData);renderHomeTasks();renderFullTasks();});
 renderHomeTasks();
 // Signed-in dashboards read task status from the same shared records LifeLog updates.
 function renderSharedHomeTasks(detail){
   if(!detail||!homeTaskHost)return;
   if(!detail.userId||!Array.isArray(detail.tasks)){window.learningLifeSharedTasksReady=false;sharedTaskReportState=null;renderHomeTasks();if(!moneyEl('reportsScreen')?.classList.contains('hidden'))renderReports();return;}
   sharedTaskReportState={userId:detail.userId,tasks:detail.tasks,completions:Array.isArray(detail.completions)?detail.completions:[]};
   if(!moneyEl('reportsScreen')?.classList.contains('hidden'))renderReports();
   const today=todayISO();
   const rows=detail.tasks.filter(t=>{
     if(t.task_type!=='task'||!t.is_active)return false;
     const due=String(t.due_date||'').slice(0,10),schedule=String(t.schedule_text||'').trim().toLowerCase();
     if(due&&due>today)return false;
     if(schedule==='tomorrow'||schedule.startsWith('tomorrow '))return false;
     const dateMatch=schedule.match(/\b(\d{4}-\d{2}-\d{2})\b/);
     if(dateMatch&&dateMatch[1]>today)return false;
     return true;
   }).slice(0,4);
   const completed=new Set((detail.completions||[]).filter(c=>c.task_id&&String(c.source_app||'lifelog')!=='').map(c=>String(c.task_id)));
   homeTaskHost.querySelectorAll('.task-row,.home-task-empty').forEach(n=>n.remove());
   rows.forEach(t=>{
     const row=document.createElement('div');row.className='task-row'+(completed.has(String(t.id))?' is-complete':'');
     const title=safeText('span','',t.title||'Untitled task');
     const status=safeText('small','shared-home-task-status',completed.has(String(t.id))?'Completed in LifeLog':'Open in Tasks');
     const copy=document.createElement('div');copy.className='shared-home-task-copy';copy.append(title,status);row.append(copy);homeTaskHost.append(row);
   });
   if(!rows.length){const empty=document.createElement('p');empty.className='home-task-empty';empty.textContent='No active tasks yet. Add one from Tasks.';homeTaskHost.append(empty);}
   const done=rows.filter(t=>completed.has(String(t.id))).length;
   const counter=moneyEl('taskCount');if(counter)counter.textContent=done+'/'+rows.length;
 }
 window.addEventListener('learning-life-shared-tasks-updated',event=>renderSharedHomeTasks(event.detail));
 window.addEventListener('learning-life-open-shared-tasks',()=>setPage('tasks'));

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
   habitsData.forEach(h=>{const row=document.createElement('div');row.className='simple-row';const check=document.createElement('input');check.type='checkbox';check.checked=(h.doneDates||[]).includes(todayISO());check.setAttribute('aria-label','Mark '+h.title+' complete today');check.addEventListener('change',()=>{h.doneDates=Array.isArray(h.doneDates)?h.doneDates:[];h.doneDates=check.checked?[...h.doneDates.filter(d=>d!==todayISO()),todayISO()]:h.doneDates.filter(d=>d!==todayISO());writeArray(extraKeys.habit,habitsData);if(window.LevelUp){const key=`working-life:habit_completed:${h.id}:${todayISO()}`;if(check.checked)window.LevelUp.award('habit_completed',`${h.id}:${todayISO()}`,'Habit completed: '+h.title);else window.LevelUp.reverseEvent(key);}renderHabits()});const title=safeText('span','simple-row-title',h.title);const count=safeText('small','simple-row-meta',`${(h.doneDates||[]).length} day check-ins`);row.append(check,title,count,simpleDeleteButton('Delete habit',()=>{habitsData=habitsData.filter(x=>x.id!==h.id);writeArray(extraKeys.habit,habitsData);if(window.LevelUp)(h.doneDates||[]).forEach(day=>window.LevelUp.reverseEvent(`working-life:habit_completed:${h.id}:${day}`));renderHabits()}));host.append(row)})
 }
 function renderReminders(){
   const host=moneyEl('reminderList');if(!host)return;host.innerHTML='';const now=todayISO();const rows=remindersData.filter(r=>reminderFilter==='All'||(reminderFilter==='Upcoming'&&!r.done&&(!r.date||r.date>=now))||(reminderFilter==='Done'&&r.done)).sort((a,b)=>(a.date||'').localeCompare(b.date||''));
   if(!rows.length){host.append(makeEmpty('Nothing to show here yet. Add a reminder when you need one ♡'));return}
   rows.forEach(r=>{const row=document.createElement('div');row.className='simple-row reminder-row'+(r.done?' is-done':'');const check=document.createElement('input');check.type='checkbox';check.checked=!!r.done;check.setAttribute('aria-label','Mark reminder done');check.addEventListener('change',()=>{r.done=check.checked;writeArray(extraKeys.reminders,remindersData);renderReminders()});const details=document.createElement('div');details.className='simple-row-details';details.append(safeText('b','',r.title),safeText('small','simple-row-meta',[r.date,r.time].filter(Boolean).join(' · ')||'No date set'));row.append(check,details,simpleDeleteButton('Delete reminder',()=>{remindersData=remindersData.filter(x=>x.id!==r.id);writeArray(extraKeys.reminders,remindersData);renderReminders()}));host.append(row)})
 }
 function reportDateRange(period){const now=new Date(),start=new Date(now),end=new Date(now);start.setHours(0,0,0,0);if(period==='week'){const back=(start.getDay()+6)%7;start.setDate(start.getDate()-back);}else if(period==='month'){start.setDate(1);}else if(period==='all'){start.setTime(0);}else{end.setHours(23,59,59,999);}return {start,end:period==='all'?now:new Date(Math.min(end.getTime(),now.getTime()))};}
 function sessionOverlapMinutes(session,range){const a=new Date(session.timeIn).getTime(),rawEnd=session.timeOut?new Date(session.timeOut).getTime():Date.now(),b=Math.min(rawEnd,Date.now());if(!Number.isFinite(a)||!Number.isFinite(b)||b<=a)return 0;return Math.max(0,Math.min(b,range.end.getTime())-Math.max(a,range.start.getTime()))/60000;}
 function durationLabel(minutes){const m=Math.max(0,Math.round(minutes));return Math.floor(m/60)+'h '+(m%60)+'m';}
 function renderReports(){
   const host=moneyEl('reportGrid');if(!host)return;host.innerHTML='';
   const period=moneyEl('reportPeriod')?.value||'today',range=reportDateRange(period);
   const sessions=workSessionsReportData.filter(s=>!s.deletedAt&&sessionOverlapMinutes(s,range)>0);
   const totalMinutes=sessions.reduce((sum,s)=>sum+sessionOverlapMinutes(s,range),0);
   const hourlyRate=Math.max(0,Number(localStorage.getItem('learningLifeHourlyPayRateV1')||0));
   const estimatedWorkPay=hourlyRate>0?(totalMinutes/60)*hourlyRate:null;
   const rateInput=moneyEl('workHourlyRate');if(rateInput&&document.activeElement!==rateInput)rateInput.value=hourlyRate>0?String(hourlyRate):'';
   const estimateLabel=moneyEl('workEarningsEstimate');if(estimateLabel)estimateLabel.textContent=estimatedWorkPay===null?'Estimated earnings: Not set':'Estimated earnings: '+peso(estimatedWorkPay);
   let doneTasks=tasksData.filter(t=>t.done).length,taskTotal=tasksData.length,habitChecks=habitsData.reduce((n,h)=>n+(h.doneDates||[]).length,0);
   if(sharedTaskReportState){
     const taskDefs=sharedTaskReportState.tasks.filter(t=>t.task_type==='task');
     const taskIds=new Set(taskDefs.map(t=>String(t.id)));
     const completedIds=new Set(sharedTaskReportState.completions.filter(c=>taskIds.has(String(c.task_id))).map(c=>String(c.task_id)));
     doneTasks=completedIds.size;taskTotal=taskDefs.length;
     const sharedHabits=sharedTaskReportState.tasks.filter(t=>t.task_type==='habit');
     habitChecks=sharedHabits.reduce((sum,h)=>{
       const actual=new Set(sharedTaskReportState.completions.filter(c=>String(c.task_id)===String(h.id)).map(c=>String(c.local_date)));
       const legacy=Array.isArray(h.legacy_snapshot?.doneDates)?h.legacy_snapshot.doneDates:[];
       legacy.forEach(day=>actual.add(String(day)));
       return sum+actual.size;
     },0);
   }
   const doneGoals=goalsData.filter(g=>g.done).length,income=moneyData.transactions.filter(t=>t.kind==='income').reduce((n,t)=>n+t.amount,0),expenses=moneyData.transactions.filter(t=>t.kind==='expense').reduce((n,t)=>n+t.amount,0);
   const stats=[['Tasks completed',`${doneTasks} / ${taskTotal}`],['Goals completed',`${doneGoals} / ${goalsData.length}`],['Habit check-ins',String(habitChecks)],['Journal entries',String(journalData.length)],['Money received',peso(income)],['Money spent',peso(expenses)],['Savings balance',peso(savingsData.reduce((n,x)=>n+Number(x.amount||0),0))],['Reminders done',String(remindersData.filter(r=>r.done).length)],['Work time',durationLabel(totalMinutes)],['Work sessions',String(sessions.length)]];
   if(estimatedWorkPay!==null)stats.push(['Estimated work earnings',peso(estimatedWorkPay)]);
   stats.forEach(([label,value])=>{const card=document.createElement('article');card.className='report-tile';card.append(safeText('small','',label),safeText('strong','',value));host.append(card)});
   const periodLabel=period==='today'?'today':period==='week'?'this week':period==='month'?'this month':'all time';
   moneyEl('reportSummary').textContent=`Work time for ${periodLabel}: ${durationLabel(totalMinutes)} across ${sessions.length} session(s). Your work-time totals come from LifeLog Time In and Time Out records. Other totals summarize your Learning Life lists.`+(estimatedWorkPay===null?'':' Estimated earnings at your saved hourly rate: '+peso(estimatedWorkPay)+'.');
   const sessionHost=moneyEl('reportWorkSessionsList');if(sessionHost){sessionHost.innerHTML='';const latest=workSessionsReportData.filter(s=>!s.deletedAt).slice().sort((a,b)=>new Date(b.timeIn)-new Date(a.timeIn)).slice(0,6);if(!latest.length){sessionHost.append(makeEmpty('No synced LifeLog work sessions yet.'));}else latest.forEach(s=>{const row=document.createElement('div');row.className='simple-row';const detail=document.createElement('div');detail.className='simple-row-details';const start=new Date(s.timeIn),end=s.timeOut?new Date(s.timeOut):null;detail.append(safeText('b','',start.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})),safeText('small','simple-row-meta',start.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})+' – '+(end?end.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}):'In progress')+' · '+durationLabel(sessionOverlapMinutes(s,{start:new Date(s.timeIn),end:new Date()}))));row.append(detail);sessionHost.append(row);});}
 }

 function renderJournal(){const host=moneyEl('journalList');if(!host)return;host.innerHTML='';if(!journalData.length){host.append(makeEmpty('Your journal is waiting for your first entry. Tap + to write ♡'));return}journalData.slice().sort((a,b)=>b.createdAt-a.createdAt).forEach(entry=>{const card=document.createElement('article');card.className='journal-card';card.append(safeText('small','journal-date',entry.date),safeText('h2','',entry.title),safeText('p','',entry.body),simpleDeleteButton('Delete journal entry',()=>{journalData=journalData.filter(x=>x.id!==entry.id);writeArray(extraKeys.journal,journalData);if(window.LevelUp)window.LevelUp.reverseEvent(`working-life:journal_entry:${entry.id}`);renderJournal()}));host.append(card)})}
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
 function renderBible(){const day=Math.floor(Date.now()/86400000);let index=day%bibleVerses.length;const saved=Number(sessionStorage.getItem('learningLifeBibleVerseIndex'));if(Number.isInteger(saved)&&saved>=0&&saved<bibleVerses.length&&sessionStorage.getItem('learningLifeBibleVerseDay')===String(day))index=saved;populateBibleChapters();showBibleVerse(index);openBibleSubpage('');renderBibleLists()}
 function showBibleVerse(index){dailyVerseRenderedText=bibleVerses[index][0];dailyVerseRenderedVersion='kjv';moneyEl('dailyVerseText').textContent='“'+dailyVerseRenderedText+'”';moneyEl('dailyVerseReference').textContent=bibleVerses[index][1];sessionStorage.setItem('learningLifeBibleVerseIndex',String(index));sessionStorage.setItem('learningLifeBibleVerseDay',String(Math.floor(Date.now()/86400000)));refreshBibleDailyVerse()}

 const bibleVersionNames={kjv:'King James Version (KJV)',web:'World English Bible (WEB)',asv:'American Standard Version (ASV)'};
 function currentBibleVersion(){return localStorage.getItem('learningLifeBibleVersion')||'kjv'}
 function refreshBibleVersionLabels(){const readerName=bibleVersionNames[currentBibleVersion()]||bibleVersionNames.kjv;const reader=moneyEl('bibleReaderVersionLabel'),daily=moneyEl('dailyVerseVersion');if(reader)reader.textContent=readerName;if(daily)daily.textContent=bibleVersionNames[dailyVerseRenderedVersion||'kjv']||bibleVersionNames.kjv;}
 const bibleOfflineDbName='workingLifeBibleOfflineV1';
 function openBibleOfflineDb(){return new Promise((resolve,reject)=>{if(!('indexedDB'in window)){reject(new Error('Offline storage is not available in this browser.'));return}const request=indexedDB.open(bibleOfflineDbName,1);request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains('chapters'))db.createObjectStore('chapters',{keyPath:'key'})};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error('Could not open offline storage.'))})}
 async function bibleOfflineGet(key){const db=await openBibleOfflineDb();return new Promise((resolve,reject)=>{const tx=db.transaction('chapters','readonly');const req=tx.objectStore('chapters').get(key);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close()})}
 async function bibleOfflinePut(record){const db=await openBibleOfflineDb();return new Promise((resolve,reject)=>{const tx=db.transaction('chapters','readwrite');tx.objectStore('chapters').put(record);tx.oncomplete=()=>{db.close();resolve(true)};tx.onerror=()=>{const e=tx.error;db.close();reject(e||new Error('Could not save chapter offline.'))};tx.onabort=()=>{db.close();reject(tx.error||new Error('Offline save was cancelled.'))}})}
 async function bibleOfflineDelete(key){const db=await openBibleOfflineDb();return new Promise((resolve,reject)=>{const tx=db.transaction('chapters','readwrite');tx.objectStore('chapters').delete(key);tx.oncomplete=()=>{db.close();resolve(true)};tx.onerror=()=>{const e=tx.error;db.close();reject(e||new Error('Could not remove offline chapter.'))}})}
 const bibleBooks=[
  ['Genesis','GEN',50],['Exodus','EXO',40],['Leviticus','LEV',27],['Numbers','NUM',36],['Deuteronomy','DEU',34],['Joshua','JOS',24],['Judges','JDG',21],['Ruth','RUT',4],['1 Samuel','1SA',31],['2 Samuel','2SA',24],['1 Kings','1KI',22],['2 Kings','2KI',25],['1 Chronicles','1CH',29],['2 Chronicles','2CH',36],['Ezra','EZR',10],['Nehemiah','NEH',13],['Esther','EST',10],['Job','JOB',42],['Psalms','PSA',150],['Proverbs','PRO',31],['Ecclesiastes','ECC',12],['Song of Solomon','SNG',8],['Isaiah','ISA',66],['Jeremiah','JER',52],['Lamentations','LAM',5],['Ezekiel','EZK',48],['Daniel','DAN',12],['Hosea','HOS',14],['Joel','JOL',3],['Amos','AMO',9],['Obadiah','OBA',1],['Jonah','JON',4],['Micah','MIC',7],['Nahum','NAM',3],['Habakkuk','HAB',3],['Zephaniah','ZEP',3],['Haggai','HAG',2],['Zechariah','ZEC',14],['Malachi','MAL',4],['Matthew','MAT',28],['Mark','MRK',16],['Luke','LUK',24],['John','JHN',21],['Acts','ACT',28],['Romans','ROM',16],['1 Corinthians','1CO',16],['2 Corinthians','2CO',13],['Galatians','GAL',6],['Ephesians','EPH',6],['Philippians','PHP',4],['Colossians','COL',4],['1 Thessalonians','1TH',5],['2 Thessalonians','2TH',3],['1 Timothy','1TI',6],['2 Timothy','2TI',4],['Titus','TIT',3],['Philemon','PHM',1],['Hebrews','HEB',13],['James','JAS',5],['1 Peter','1PE',5],['2 Peter','2PE',3],['1 John','1JN',5],['2 John','2JN',1],['3 John','3JN',1],['Jude','JUD',1],['Revelation','REV',22]
 ];
 let bibleCurrentPassage=null,bibleCurrentOfflineKey=null,bibleCurrentCacheKey=null,dailyVerseRenderedText='',dailyVerseRenderedVersion='kjv',dailyVerseRequestId=0;
 function bibleStatus(message,isError=false){const el=moneyEl('bibleReaderStatus');if(el){el.textContent=message;el.classList.toggle('is-error',!!isError)}}
 function bibleOfflineKey(version,book,chapter){return [version,book,chapter].join(':').toLowerCase()}
 function populateBibleChapters(){const book=moneyEl('bibleBookSelect'),chapter=moneyEl('bibleChapterSelect');if(!book||!chapter)return;const selected=bibleBooks.find(b=>b[1]===book.value)||bibleBooks[0];chapter.innerHTML='';for(let n=1;n<=selected[2];n++){const op=document.createElement('option');op.value=String(n);op.textContent=String(n);chapter.append(op)}}
 function setBibleReaderButtons(){const save=moneyEl('saveBibleOffline'),remove=moneyEl('removeBibleOffline');if(!save||!remove)return;const has=bibleCurrentPassage&&bibleCurrentPassage.verses&&bibleCurrentPassage.verses.length;save.disabled=!has;remove.disabled=!bibleCurrentOfflineKey;}
 function renderBiblePassage(data,version,offline=false,offlineAvailable=false){
  const host=moneyEl('bibleReaderResults');if(!host)return;host.innerHTML='';bibleCurrentPassage=data;const verses=Array.isArray(data.verses)?data.verses:[];const ref=data.reference||'Bible passage';const top=document.createElement('div');top.className='bible-passage-title';const title=document.createElement('h3');title.textContent=ref;const label=document.createElement('small');label.textContent=(bibleVersionNames[version]||version)+(offline?' · Available offline':'');top.append(title,label);host.append(top);
  verses.forEach(v=>{const row=document.createElement('article');row.className='bible-verse-row';const number=document.createElement('strong');number.className='bible-verse-number';number.textContent=String(v.verse||'');const text=document.createElement('p');text.textContent=String(v.text||'').trim();const save=document.createElement('button');save.type='button';save.className='bible-verse-save';save.textContent='♡ Save';save.addEventListener('click',()=>addBibleSavedVerse(text.textContent,`${v.book_name||data.reference} ${v.chapter||''}:${v.verse}`,version));row.append(number,text,save);host.append(row)});
  bibleCurrentCacheKey=data.offlineKey||null;bibleCurrentOfflineKey=(offline||offlineAvailable)?(data.offlineKey||null):null;setBibleReaderButtons();const filter=moneyEl('bibleFindWord');if(filter)filter.value='';bibleStatus(`${verses.length} verses loaded${offline?' from offline storage':'. Save this chapter if you want to read it without internet.'}`);
 }
 function addBibleSavedVerse(text,reference,version){const rows=bibleReadArray(bibleSavedKey);if(rows.some(x=>x.reference===reference&&x.verse===text&&x.version===(version||currentBibleVersion()))){bibleStatus('That verse is already in Saved Verses.');return}rows.push({id:String(Date.now())+'-'+Math.random().toString(36).slice(2,7),verse:text,reference,version:version||currentBibleVersion(),date:new Date().toLocaleDateString()});bibleWriteArray(bibleSavedKey,rows);renderBibleLists();bibleStatus('Verse saved to Saved Verses ♡')}
 async function getBiblePassage(query,cacheInfo=null){
  const version=currentBibleVersion(),status=moneyEl('bibleReaderStatus');bibleStatus('Opening passage…');moneyEl('bibleReaderResults').innerHTML='';bibleCurrentPassage=null;bibleCurrentOfflineKey=null;bibleCurrentCacheKey=null;setBibleReaderButtons();
  const normalizedQuery=String(query||'').trim().replace(/[–—]/g,'-');const cacheKey=cacheInfo?bibleOfflineKey(version,cacheInfo.book,cacheInfo.chapter):(normalizedQuery?bibleOfflineKey(version,'ref',normalizedQuery.toLowerCase()):null);
  if(!navigator.onLine){if(cacheKey){try{const cached=await bibleOfflineGet(cacheKey);if(cached){cached.offlineKey=cacheKey;renderBiblePassage(cached,version,true);return}}catch{}}bibleStatus('You are offline and this passage has not been saved on this device yet.',true);return}
  try{const url=cacheInfo?`https://bible-api.com/data/${version}/${cacheInfo.book}/${cacheInfo.chapter}`:`https://bible-api.com/${encodeURIComponent(normalizedQuery)}?translation=${version}`;const response=await fetch(url,{headers:{Accept:'application/json'}});if(!response.ok)throw new Error(response.status===429?'The Bible service is busy. Please try again in a little while.':'The passage could not be loaded.');const data=await response.json();if(!Array.isArray(data.verses)||!data.verses.length)throw new Error('No verses were found. Check the book, chapter or reference.');data.offlineKey=cacheKey;let alreadySaved=false;if(cacheKey){try{alreadySaved=!!(await bibleOfflineGet(cacheKey))}catch{}}renderBiblePassage(data,version,false,alreadySaved)}
  catch(error){bibleStatus(error.message||'Unable to connect to the Bible service. Try again when you have internet.',true)}
 }
 function openBibleReader(reference=''){openBibleSubpage('reader');if(reference){moneyEl('biblePassageQuery').value=reference;getBiblePassage(reference)}else{moneyEl('biblePassageQuery').value='';moneyEl('bibleReaderResults').innerHTML='';bibleCurrentPassage=null;bibleCurrentOfflineKey=null;bibleCurrentCacheKey=null;setBibleReaderButtons();bibleStatus('Choose a book and chapter, or search for a verse reference.')}}
 function openBibleSubpage(name){const dashboard=moneyEl('bibleDashboardView');if(dashboard)dashboard.classList.toggle('hidden',!!name);document.querySelectorAll('#bibleScreen .bible-subpage').forEach(page=>page.classList.toggle('hidden',page.id!=='biblePage-'+name));moneyEl('bibleScreen').scrollTop=0;renderBibleLists()}
 function searchBibleWithinChapter(){if(!bibleCurrentPassage)return;const query=(moneyEl('bibleFindWord').value||'').trim().toLowerCase();const host=moneyEl('bibleReaderResults');const rows=[...host.querySelectorAll('.bible-verse-row')];let visible=0;rows.forEach(row=>{const show=!query||row.textContent.toLowerCase().includes(query);row.classList.toggle('hidden',!show);if(show)visible++});bibleStatus(query?`${visible} matching verses in this chapter.`:`Showing all ${rows.length} verses.`)}
 function refreshBibleDailyVerse(){
  const index=Number(sessionStorage.getItem('learningLifeBibleVerseIndex')||0),verse=bibleVerses[index]||bibleVerses[0],version=currentBibleVersion(),requestId=++dailyVerseRequestId;
  dailyVerseRenderedText=verse[0];dailyVerseRenderedVersion='kjv';moneyEl('dailyVerseText').textContent='“'+dailyVerseRenderedText+'”';refreshBibleVersionLabels();
  if(version==='kjv')return;
  if(!navigator.onLine){refreshBibleVersionLabels();return}
  fetch(`https://bible-api.com/${encodeURIComponent(verse[1])}?translation=${version}`,{headers:{Accept:'application/json'}})
   .then(r=>{if(!r.ok)throw new Error('Daily verse unavailable');return r.json()})
   .then(data=>{if(requestId!==dailyVerseRequestId)return;if(data.verses&&data.verses.length){dailyVerseRenderedText=String(data.verses.map(v=>v.text.trim()).join(' ')).trim();dailyVerseRenderedVersion=version;moneyEl('dailyVerseText').textContent='“'+dailyVerseRenderedText+'”';refreshBibleVersionLabels()}})
   .catch(()=>{if(requestId!==dailyVerseRequestId)return;dailyVerseRenderedVersion='kjv';refreshBibleVersionLabels()});
 }

 const bibleReflectionKey='learningLifeBibleReflectionsV1';
 const biblePrayerKey='learningLifeBiblePrayersV1';
 const bibleDevotionalKey='learningLifeBibleDevotionalNotesV1';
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
   rows.slice().reverse().forEach(row=>{const item=document.createElement('div');item.className='bible-entry';if(row.title){const heading=document.createElement('b');heading.textContent=row.title;item.append(heading)}const body=document.createElement('div');body.textContent=row.text||row.verse||'';item.append(body);const meta=document.createElement('small');meta.textContent=[row.reference||'',row.version?(bibleVersionNames[row.version]||row.version):'',row.date||''].filter(Boolean).join(' · ');item.append(meta);const del=document.createElement('button');del.type='button';del.textContent='Delete';del.addEventListener('click',()=>{const next=bibleReadArray(kind).filter(x=>x.id!==row.id);bibleWriteArray(kind,next);renderBibleLists()});item.append(del);host.append(item)})
  };
  fill('bibleReflectionList',reflections,bibleReflectionKey);fill('biblePrayerList',prayers,biblePrayerKey);fill('bibleSavedVerses',saved,bibleSavedKey);fill('bibleDevotionalList',bibleReadArray(bibleDevotionalKey),bibleDevotionalKey);
  const planHost=moneyEl('bibleReadingPlan');if(planHost){planHost.innerHTML='';bibleReadingPlan.forEach((entry,i)=>{const row=document.createElement('div');row.className='bible-plan-row';const label=document.createElement('label');const cb=document.createElement('input');cb.type='checkbox';cb.checked=plan.includes(i);cb.addEventListener('change',()=>{const current=bibleReadArray(biblePlanKey);const next=cb.checked?[...new Set([...current,i])]:current.filter(x=>x!==i);bibleWriteArray(biblePlanKey,next);if(window.LevelUp){const key=`working-life:bible_reading:plan-${i}`;if(cb.checked)window.LevelUp.award('bible_reading',`plan-${i}`,`Completed ${entry[0]} reading: ${entry[1]}`);else window.LevelUp.reverseEvent(key);}});const span=document.createElement('span');span.textContent=entry[0]+' · '+entry[1]+' — '+entry[2];label.append(cb,span);const open=document.createElement('button');open.type='button';open.className='bible-plan-open';open.textContent='Read';open.addEventListener('click',()=>openBibleReader(entry[1]));row.append(label,open);planHost.append(row)})}
 }
 function saveBibleEntry(inputId,key,statusId,emptyMessage){const input=moneyEl(inputId),status=moneyEl(statusId);const text=(input?.value||'').trim();if(!text){if(status)status.textContent=emptyMessage;return}const rows=bibleReadArray(key);rows.push({id:String(Date.now())+'-'+Math.random().toString(36).slice(2,7),text,date:new Date().toLocaleDateString()});bibleWriteArray(key,rows);input.value='';if(status)status.textContent='Saved ♡';renderBibleLists()}
 function saveCurrentBibleVerse(){const index=Number(sessionStorage.getItem('learningLifeBibleVerseIndex')||0);const verse=bibleVerses[index];if(!verse)return;const verseText=dailyVerseRenderedText||verse[0],version=dailyVerseRenderedVersion||'kjv';const rows=bibleReadArray(bibleSavedKey);if(rows.some(x=>x.reference===verse[1]&&x.verse===verseText&&x.version===version)){moneyEl('bibleVerseStatus').textContent='This verse is already saved.';return}rows.push({id:String(Date.now()),verse:verseText,reference:verse[1],version,date:new Date().toLocaleDateString()});bibleWriteArray(bibleSavedKey,rows);moneyEl('bibleVerseStatus').textContent='Verse saved ♡';renderBibleLists()}
 moneyEl('saveBibleVerse').addEventListener('click',saveCurrentBibleVerse);
 moneyEl('saveBibleReflection').addEventListener('click',()=>saveBibleEntry('bibleReflectionInput',bibleReflectionKey,'bibleReflectionStatus','Write a reflection first.'));
 moneyEl('saveBiblePrayer').addEventListener('click',()=>saveBibleEntry('biblePrayerInput',biblePrayerKey,'biblePrayerStatus','Write a prayer first.'));
 moneyEl('saveBibleDevotional').addEventListener('click',()=>{const title=(moneyEl('bibleDevotionalTitle').value||'').trim(),text=(moneyEl('bibleDevotionalInput').value||'').trim(),reference=(moneyEl('bibleDevotionalReference').value||'').trim();if(!text){moneyEl('bibleDevotionalStatus').textContent='Write a devotional note first.';return}const rows=bibleReadArray(bibleDevotionalKey);rows.push({id:String(Date.now())+'-'+Math.random().toString(36).slice(2,7),title:title||'Devotional note',text,reference,date:new Date().toLocaleDateString()});bibleWriteArray(bibleDevotionalKey,rows);moneyEl('bibleDevotionalTitle').value='';moneyEl('bibleDevotionalInput').value='';moneyEl('bibleDevotionalReference').value='';moneyEl('bibleDevotionalStatus').textContent='Devotional note saved ♡';renderBibleLists()});
 document.querySelectorAll('[data-bible-open]').forEach(button=>button.addEventListener('click',()=>{const page=button.dataset.bibleOpen;if(page==='reader')openBibleReader();else openBibleSubpage(page)}));
 document.querySelectorAll('[data-bible-back]').forEach(button=>button.addEventListener('click',()=>openBibleSubpage('')));
 moneyEl('searchBiblePassage').addEventListener('click',()=>{const query=(moneyEl('biblePassageQuery').value||'').trim();if(!query){bibleStatus('Enter a passage reference, such as John 3:16.');return}getBiblePassage(query)});
 moneyEl('biblePassageQuery').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();moneyEl('searchBiblePassage').click()}});
 moneyEl('bibleBookSelect').addEventListener('change',populateBibleChapters);
 moneyEl('openBibleChapter').addEventListener('click',()=>getBiblePassage('',{book:moneyEl('bibleBookSelect').value,chapter:moneyEl('bibleChapterSelect').value}));
 moneyEl('bibleFindWord').addEventListener('input',searchBibleWithinChapter);
 moneyEl('saveBibleOffline').addEventListener('click',async()=>{if(!bibleCurrentPassage)return;try{const version=currentBibleVersion();const key=bibleCurrentCacheKey||bibleCurrentPassage.offlineKey;if(!key)throw new Error('Open a Bible passage first so it can be saved.');const record={...bibleCurrentPassage,key,version,savedAt:new Date().toISOString()};await bibleOfflinePut(record);bibleCurrentOfflineKey=key;bibleCurrentCacheKey=key;bibleStatus('This passage is saved for offline reading ♡');setBibleReaderButtons()}catch(error){bibleStatus(error.message||'Could not save this passage offline.',true)}});
 moneyEl('removeBibleOffline').addEventListener('click',async()=>{if(!bibleCurrentOfflineKey)return;try{await bibleOfflineDelete(bibleCurrentOfflineKey);bibleStatus('Offline copy removed.');bibleCurrentOfflineKey=null;setBibleReaderButtons()}catch(error){bibleStatus(error.message||'Could not remove offline copy.',true)}});

 function loadSettings(){
   const name=moneyEl('settingsName'),theme=moneyEl('themeSetting'),textSize=moneyEl('textSizeSetting'),bible=moneyEl('bibleVersionSetting');
   if(name)name.value=localStorage.getItem('learningLifeName')||'';
   const savedTheme=localStorage.getItem('learningLifeTheme')||'light';
   if(theme)theme.value=['light','dark','original','green-nature'].includes(savedTheme)?savedTheme:'light';
   if(textSize)textSize.value=localStorage.getItem('learningLifeTextSize')||'normal';
   const motion=moneyEl('animationSetting');
   if(motion)motion.value=localStorage.getItem('learningLifeAnimations')==='off'?'off':'on';
   if(bible)bible.value=localStorage.getItem('learningLifeBibleVersion')||'kjv';
 }
 function applyPreferences(){
   const saved=localStorage.getItem('learningLifeTheme')||'light';
   const theme=['light','dark','original','green-nature'].includes(saved)?saved:'light';
   document.body.classList.toggle('night-mode',theme==='dark');
   document.body.classList.toggle('light-mode',theme==='light');
   document.body.classList.toggle('original-mode',theme==='original');
   document.body.classList.toggle('blue-sky-mode',theme==='original');
   document.body.classList.toggle('green-nature-mode',theme==='green-nature');
   document.body.dataset.theme=theme;
   const motionOff=localStorage.getItem('learningLifeAnimations')==='off'||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
   document.body.dataset.motion=motionOff?'off':'on';
   document.querySelectorAll('video[autoplay]').forEach(video=>{if(motionOff){video.pause()}else if(!video.paused){return}else{video.play().catch(()=>{})}});
   document.body.classList.toggle('large-text',localStorage.getItem('learningLifeTextSize')==='large');
   const themeColor=document.querySelector('meta[name="theme-color"]');
   if(themeColor)themeColor.content=theme==='dark'?'#17232d':theme==='light'?'#f4f6f8':theme==='green-nature'?'#eaf2e4':'#dff2ff';
 }
 applyPreferences();
 moneyEl('addHabit').addEventListener('click',()=>{const title=prompt('What habit would you like to build?');if(!title||!title.trim())return;habitsData.push({id:Date.now(),title:title.trim(),doneDates:[]});writeArray(extraKeys.habit,habitsData);renderHabits()});
 moneyEl('addReminder').addEventListener('click',()=>{const title=prompt('Reminder:');if(!title||!title.trim())return;const date=prompt('Date (YYYY-MM-DD), or leave blank:','')||'';const time=prompt('Time (e.g. 8:00 AM), or leave blank:','')||'';remindersData.push({id:Date.now(),title:title.trim(),date:date.trim(),time:time.trim(),done:false});writeArray(extraKeys.reminders,remindersData);renderReminders()});
 document.querySelectorAll('[data-reminder-filter]').forEach(b=>b.addEventListener('click',()=>{reminderFilter=b.dataset.reminderFilter;document.querySelectorAll('[data-reminder-filter]').forEach(x=>x.classList.toggle('active',x===b));renderReminders()}));
 moneyEl('addJournal').addEventListener('click',()=>{const title=prompt('Entry title:');if(!title||!title.trim())return;const body=prompt('Write about your day:');if(body===null)return;const entry={id:(crypto.randomUUID?crypto.randomUUID():String(Date.now())),title:title.trim(),body:body.trim(),date:new Date().toLocaleDateString(),createdAt:Date.now()};journalData.push(entry);writeArray(extraKeys.journal,journalData);if(window.LevelUp)window.LevelUp.award('journal_entry',entry.id,'Journal entry: '+entry.title);renderJournal()});
 const themeControl=moneyEl('themeSetting');
 const animationControl=moneyEl('animationSetting');
 if(animationControl)animationControl.addEventListener('change',()=>{localStorage.setItem('learningLifeAnimations',animationControl.value==='off'?'off':'on');applyPreferences()});
 if(themeControl)themeControl.addEventListener('change',()=>{
   const selected=['light','dark','original','green-nature'].includes(themeControl.value)?themeControl.value:'light';
   localStorage.setItem('learningLifeTheme',selected);
   applyPreferences();
   const status=moneyEl('settingsStatus');if(status)status.textContent='Appearance saved ♡';
 });
 moneyEl('saveSettings').addEventListener('click',()=>{
   const name=moneyEl('settingsName').value.trim();
   if(name){localStorage.setItem('learningLifeName',name);const hour=new Date().getHours(),greeting=hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';moneyEl('greeting').innerHTML=`${greeting}, ${escapeHtml(name)}! <span>♡</span>`}
   const selected=['light','dark','original','green-nature'].includes(themeControl?.value)?themeControl.value:'light';
   localStorage.setItem('learningLifeTheme',selected);
   localStorage.setItem('learningLifeTextSize',moneyEl('textSizeSetting').value);
   localStorage.setItem('learningLifeBibleVersion',moneyEl('bibleVersionSetting').value||'kjv');
   localStorage.setItem('learningLifeAnimations',moneyEl('animationSetting')?.value==='off'?'off':'on');
   applyPreferences();moneyEl('settingsStatus').textContent='Settings saved ♡';refreshBibleVersionLabels();refreshBibleDailyVerse()
 });
 window.addEventListener('storage',event=>{if(event.key==='learningLifeTheme'||event.key==='learningLifeTextSize'||event.key==='learningLifeAnimations')applyPreferences()});
 moneyEl('newVerse').addEventListener('click',()=>{const current=Number(sessionStorage.getItem('learningLifeBibleVerseIndex')||0);showBibleVerse((current+1)%bibleVerses.length)});
 moneyEl('readDailyVerse').addEventListener('click',()=>{const index=Number(sessionStorage.getItem('learningLifeBibleVerseIndex')||0);openBibleReader(bibleVerses[index]?.[1]||'Psalm 46:10')});
 function changeSavings(sign){const raw=prompt(sign>0?'Amount to save (₱):':'Amount to withdraw (₱):');if(raw===null)return;const amount=Number(raw);if(!(amount>0)){alert('Enter an amount greater than zero.');return}const current=savingsData.reduce((n,x)=>n+Number(x.amount||0),0);if(sign<0&&amount>current){alert('You cannot withdraw more than your recorded savings.');return}const note=prompt('Short description:','Savings')|| (sign>0?'Savings deposit':'Withdrawal');savingsData.push({id:Date.now(),amount:sign*amount,note:note.trim(),date:todayISO()});writeArray(extraKeys.savings,savingsData);renderSavings();moneyEl('savingsTotal').textContent=peso(savingsData.reduce((n,x)=>n+Number(x.amount||0),0));if(window.LevelUp)window.LevelUp.checkSavingsMilestone()}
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
 moneyEl('reportPeriod')?.addEventListener('change',renderReports);
 moneyEl('workHourlyRate')?.addEventListener('input',()=>{const value=Math.max(0,Number(moneyEl('workHourlyRate').value||0));localStorage.setItem('learningLifeHourlyPayRateV1',String(value));renderReports();});
 function openTransaction(kind,transactionId=null){moneyType=kind;editingMoneyTransactionId=transactionId;const old=transactionId?moneyData.transactions.find(t=>String(t.id)===String(transactionId)):null;if(transactionId&&(!old||old.syncOriginApp||old.debtPaymentId)){alert(old?.debtPaymentId?'This payment is managed by Debt Tracker. Edit it there to keep the debt balance consistent.':'This synced transaction is managed by its original app. Edit it there to keep both apps consistent.');editingMoneyTransactionId=null;return;}moneyEl('moneyModalTitle').textContent=(old?'Edit ':'Add ')+(kind==='income'?'Income':'Expense');moneyEl('moneyIncomeTypeField').classList.toggle('hidden',kind!=='income');moneyEl('moneyIncomeType').value=old?.incomeType||'other';moneyEl('moneyDescription').value=old?.description||'';moneyEl('moneyAmount').value=old?.amount??'';moneyEl('moneyDate').value=old?.date||localDateISO();fillWalletSelect('moneyWallet',old?.wallet);moneyEl('moneyModal').classList.remove('hidden')}
 ['openIncome','transactionAdd'].forEach(id=>moneyEl(id).addEventListener('click',()=>openTransaction('income')));
 moneyEl('openExpense').addEventListener('click',()=>openTransaction('expense'));
 function closeModal(id){moneyEl(id).classList.add('hidden');if(id==='moneyModal'||id==='transferModal')editingMoneyTransactionId=null}
 ['closeMoneyModal','cancelMoney'].forEach(id=>moneyEl(id).addEventListener('click',()=>closeModal('moneyModal')));
 moneyEl('moneyForm').addEventListener('submit',e=>{e.preventDefault();const amount=Number(moneyEl('moneyAmount').value),date=moneyEl('moneyDate').value;if(!(amount>0)||!Number.isFinite(amount)||!date)return;const old=editingMoneyTransactionId?moneyData.transactions.find(t=>String(t.id)===String(editingMoneyTransactionId)):null;if(editingMoneyTransactionId&&(!old||old.syncOriginApp)){alert('This transaction can no longer be edited here.');closeModal('moneyModal');return;}const item={...(old||{}),id:old?old.id:Date.now(),kind:moneyType,description:moneyEl('moneyDescription').value.trim(),incomeType:moneyType==='income'?moneyEl('moneyIncomeType').value:'',amount,wallet:moneyEl('moneyWallet').value,date,updatedAt:new Date().toISOString()};if(old)moneyData.transactions=moneyData.transactions.map(t=>String(t.id)===String(old.id)?item:t);else moneyData.transactions.push(item);editingMoneyTransactionId=null;saveMoney();window.dispatchEvent(new CustomEvent('local-money-changed'));closeModal('moneyModal');renderMoney();showMoneyTab('transactions')});
 function openTransfer(transactionId=null){const old=transactionId?moneyData.transactions.find(t=>String(t.id)===String(transactionId)):null;if(transactionId&&(!old||old.syncOriginApp||old.kind!=='transfer')){alert('This synced transaction is managed by its original app.');return;}editingMoneyTransactionId=transactionId;moneyEl('transferTitle').textContent=old?'Edit Transfer':'Transfer money';moneyEl('transferDate').value=old?.date||localDateISO();moneyEl('transferAmount').value=old?.amount??'';fillWalletSelect('fromWallet',old?.from);fillWalletSelect('toWallet',old?.to||moneyData.wallets[1]?.id);moneyEl('transferModal').classList.remove('hidden')}
 moneyEl('openTransfer').addEventListener('click',()=>openTransfer());
 ['closeTransferModal','cancelTransfer'].forEach(id=>moneyEl(id).addEventListener('click',()=>closeModal('transferModal')));
 moneyEl('transferForm').addEventListener('submit',e=>{e.preventDefault();const from=moneyEl('fromWallet').value,to=moneyEl('toWallet').value,amount=Number(moneyEl('transferAmount').value),date=moneyEl('transferDate').value;if(from===to||!from||!to){alert('Choose two different wallets.');return}if(!(amount>0)||!Number.isFinite(amount)||!date)return;const old=editingMoneyTransactionId?moneyData.transactions.find(t=>String(t.id)===String(editingMoneyTransactionId)):null;if(editingMoneyTransactionId&&(!old||old.syncOriginApp||old.kind!=='transfer')){alert('This transfer can no longer be edited here.');closeModal('transferModal');return}renderMoney();const source=walletById(from),available=(source?.balance||0)+(old?.kind==='transfer'&&old.from===from?Number(old.amount||0):0);if(!source||available<amount){alert('This wallet does not have enough balance for that transfer.');return}const item={...(old||{}),id:old?old.id:Date.now(),kind:'transfer',description:old?.description||'Wallet transfer',amount,from,to,date,updatedAt:new Date().toISOString()};if(old)moneyData.transactions=moneyData.transactions.map(t=>String(t.id)===String(old.id)?item:t);else moneyData.transactions.push(item);editingMoneyTransactionId=null;saveMoney();window.dispatchEvent(new CustomEvent('local-money-changed'));closeModal('transferModal');renderMoney();showMoneyTab('transactions')});
 moneyEl('addWallet').addEventListener('click',addWallet);
 document.querySelectorAll('.filter-chip').forEach(b=>b.addEventListener('click',()=>{moneyFilter=b.dataset.filter;document.querySelectorAll('.filter-chip').forEach(x=>x.classList.toggle('active',x===b));renderMoney()}));


 // Health page: gentle personal routine logging. No weight or appearance tracking.
 const healthStoreKey='learningLifeHealthLogsV1';
 let healthLogs=[];
 try{const saved=JSON.parse(localStorage.getItem(healthStoreKey)||'[]');healthLogs=Array.isArray(saved)?saved:[]}catch{healthLogs=[]}
 let healthTab='today';
 const saveHealthLogs=()=>localStorage.setItem(healthStoreKey,JSON.stringify(healthLogs));
 const healthToday=()=>localDateISO();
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
   const now=new Date(),month=localDateISO().slice(0,7),rows=healthLogs.filter(r=>(r.date||'').slice(0,7)===month);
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
     const previous = moneyData && typeof moneyData === 'object' ? moneyData : {};
     const snapshot = incoming && typeof incoming === 'object' ? incoming : {};
     const mergeDeletionRows = (older, newer) => {
       const merged = new Map();
       [...(Array.isArray(older) ? older : []), ...(Array.isArray(newer) ? newer : [])].forEach(row => {
         if (!row || row.id == null) return;
         const key = String(row.id), prior = merged.get(key);
         const stamp = Date.parse(row.updatedAt || row.deletedAt || '') || 0;
         const priorStamp = Date.parse(prior?.updatedAt || prior?.deletedAt || '') || 0;
         if (!prior || stamp >= priorStamp) merged.set(key, row);
       });
       return [...merged.values()];
     };
     moneyData = {
       ...previous,
       ...snapshot,
       wallets: Array.isArray(snapshot.wallets) ? snapshot.wallets : (Array.isArray(previous.wallets) ? previous.wallets : defaultWallets.map(w => ({...w}))),
       transactions: Array.isArray(previous.transactions) ? previous.transactions : (Array.isArray(snapshot.transactions) ? snapshot.transactions : []),
       deletedWallets: mergeDeletionRows(previous.deletedWallets, snapshot.deletedWallets),
       deletedTransactions: mergeDeletionRows(previous.deletedTransactions, snapshot.deletedTransactions)
     };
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

 window.moneySyncAdapter={app:'working-life',getTransactions(){const map=t=>({id:String(t.id),kind:t.kind,description:t.incomeType==='salary'&&!/^salary\s*[·:-]/i.test(t.description||'')?'Salary · '+(t.description||''):t.description||'',amount:Number(t.amount||0),wallet:walletById(t.wallet)?.name||t.walletName||'Cash',from:walletById(t.from)?.name||t.fromWalletName||'',to:walletById(t.to)?.name||t.toWalletName||'',date:t.date||localDateISO(),updatedAt:t.updatedAt||t.date&&t.date+'T12:00:00'||new Date().toISOString(),originApp:t.syncOriginApp||'working-life',originId:t.syncOriginId||String(t.id),isSyncedCopy:!!t.syncOriginApp,isDeleted:!!t.isDeleted});return [...moneyData.transactions.map(map),...(moneyData.deletedTransactions||[]).map(map)];},applyRemote(rows){const remoteKeys=new Set(rows.map(r=>String(r.origin_app)+'|'+String(r.origin_transaction_id)));let changed=false;const seenCopies=new Set();moneyData.transactions=moneyData.transactions.filter(t=>{if(!t.syncOriginApp)return true;const k=String(t.syncOriginApp)+'|'+String(t.syncOriginId);if(!remoteKeys.has(k)||seenCopies.has(k))return false;seenCopies.add(k);return true;});for(const r of rows){const originId=String(r.origin_transaction_id),idx=moneyData.transactions.findIndex(t=>(t.syncOriginApp===r.origin_app&&String(t.syncOriginId)===originId)||(r.origin_app==='working-life'&&!t.syncOriginApp&&String(t.id)===originId));if(r.is_deleted){if(idx>=0){moneyData.transactions.splice(idx,1);changed=true;}if(r.origin_app==='working-life'){moneyData.deletedTransactions=Array.isArray(moneyData.deletedTransactions)?moneyData.deletedTransactions:[];if(!moneyData.deletedTransactions.some(t=>String(t.syncOriginId||t.id)===originId)){moneyData.deletedTransactions.push({id:originId,isDeleted:true,updatedAt:r.updated_at||new Date().toISOString(),kind:r.kind,description:r.description,amount:Number(r.amount||0),date:r.transaction_date});changed=true;}}continue;}const resolveWallet=name=>{const w=moneyData.wallets.find(x=>x.status!=='archived'&&x.name.toLowerCase()===String(name||'Cash').toLowerCase())||moneyData.wallets.find(x=>(x.aliases||[]).some(a=>String(a).toLowerCase()===String(name||'').toLowerCase()));return w?.id||'';};const payload={kind:r.kind==='income'?'income':r.kind==='expense'?'expense':'transfer',incomeType:r.kind==='income'&&/^salary\s*[·:-]/i.test(r.description||'')?'salary':'',description:r.description||'Synced transaction',amount:Number(r.amount),wallet:resolveWallet(r.wallet),from:resolveWallet(r.from_wallet),to:resolveWallet(r.to_wallet),walletName:r.wallet||'',fromWalletName:r.from_wallet||'',toWalletName:r.to_wallet||'',date:r.transaction_date||localDateISO(),updatedAt:r.updated_at||new Date().toISOString(),syncOriginApp:r.origin_app,syncOriginId:originId};if(idx>=0){const current=moneyData.transactions[idx],localAt=Date.parse(current.updatedAt||'')||0,remoteAt=Date.parse(payload.updatedAt)||0;if(remoteAt>localAt){moneyData.transactions[idx]={...current,...payload,id:current.id};changed=true;}}else{moneyData.transactions.push({id:'sync-'+r.origin_app+'-'+originId,...payload});changed=true;}}if(changed){localStorage.setItem(moneyKey,JSON.stringify(moneyData));renderMoney();}}};

 // Wallet directory: Learning Life is the only app that publishes wallet settings.
 window.walletSyncAdapter={app:'working-life',canManage:true,getWallets(){
   const wallets=Array.isArray(moneyData?.wallets)?moneyData.wallets:[];
   const deleted=Array.isArray(moneyData?.deletedWallets)?moneyData.deletedWallets:[];
   return [...wallets.map(w=>({...w,aliases:Array.isArray(w.aliases)?w.aliases:[]})),...deleted.map(w=>({...w,status:'deleted',updatedAt:w.updatedAt||w.deletedAt||'1970-01-01T00:00:00.000Z'}))];
 },applyWallets(rows){if(!Array.isArray(rows)||!rows.length)return;moneyData.wallets=Array.isArray(moneyData.wallets)?moneyData.wallets:[];moneyData.transactions=Array.isArray(moneyData.transactions)?moneyData.transactions:[];moneyData.deletedWallets=Array.isArray(moneyData.deletedWallets)?moneyData.deletedWallets:[];const incoming=rows.map(r=>({id:String(r.wallet_id),name:String(r.name),icon:r.icon||'👛',status:r.status==='deleted'?'deleted':(r.status==='archived'?'archived':'active'),aliases:Array.isArray(r.aliases)?r.aliases:[],createdAt:r.created_at||new Date().toISOString(),updatedAt:r.updated_at||r.created_at||new Date().toISOString(),balance:0,deletedAt:r.status==='deleted'?(r.updated_at||new Date().toISOString()):''}));const localById=new Map(moneyData.wallets.map(w=>[String(w.id),w]));moneyData.wallets=incoming.filter(w=>w.status!=='deleted').map(w=>({...w,balance:localById.get(w.id)?.balance||0}));moneyData.deletedWallets=incoming.filter(w=>w.status==='deleted').map(w=>({...w}));const resolveName=name=>moneyData.wallets.find(w=>w.name.toLowerCase()===String(name||'').toLowerCase()||(w.aliases||[]).some(a=>String(a).toLowerCase()===String(name||'').toLowerCase()));moneyData.transactions.forEach(t=>{if(t.walletName){const w=resolveName(t.walletName);if(w)t.wallet=w.id;}if(t.fromWalletName){const w=resolveName(t.fromWalletName);if(w)t.from=w.id;}if(t.toWalletName){const w=resolveName(t.toWalletName);if(w)t.to=w.id;}});saveMoney();renderMoney();}};
 // Learning Life consumes, but never creates or edits, LifeLog work sessions.
 window.workSessionsSyncAdapter={app:'working-life',canPublish:false,getSessions(){return workSessionsReportData;},applyRemote(rows){if(!Array.isArray(rows))return;workSessionsReportData=rows.filter(s=>!s.deletedAt);try{localStorage.setItem('learningLifeWorkSessionsReportCacheV1',JSON.stringify(workSessionsReportData));}catch{}renderReports();}};
 window.addEventListener('shared-work-sessions-updated',()=>renderReports());

})();
