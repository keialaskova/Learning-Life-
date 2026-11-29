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
   const cooking = $('welcomeVideo'); cooking.muted = true; cooking.play().catch(() => {});
 }
 function escapeHtml(value) { return value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
 function updateDateTime() {
   const now = new Date();
   $('todayDate').textContent = new Intl.DateTimeFormat('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'}).format(now);
   $('clock').textContent = new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit'}).format(now);
 }
 setInterval(updateDateTime,30000);
 const checks = [...document.querySelectorAll('.task-check')];
 function updateCount() { $('taskCount').textContent = checks.filter(c => c.checked).length + '/' + checks.length; }
 checks.forEach(c => c.addEventListener('change',updateCount)); updateCount();
 $('soundToggle').addEventListener('click', () => {
   const video = $('welcomeVideo'); video.muted = !video.muted;
   $('soundToggle').textContent = video.muted ? '♪' : '♫';
   $('soundToggle').setAttribute('aria-label',video.muted ? 'Turn sound on' : 'Mute video');
   video.play().catch(() => {});
 });

 // Money Tracker: persistent browser-local records, separate from savings records.
 const moneyKey='learningLifeMoneyV1';
 const defaultWallets=[{id:'cash',name:'Cash',icon:'👛',balance:0},{id:'gcash',name:'GCash',icon:'📘',balance:0},{id:'maya',name:'Maya',icon:'💵',balance:0}];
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
 function setPage(page){if(!['home','calendar','money','more','notes','goals','tasks','habit','reminders','reports','journal','settings','bible','savings','about','schedule'].includes(page))page='home';
   const ds=moneyEl('dashboardScreen'),ms=moneyEl('moneyScreen'),cs=moneyEl('calendarScreen');
   const calendar=page==='calendar',money=page==='money',home=page==='home';
   ds.classList.remove('hidden');
   const banner=ds.querySelector('.top-banner'),homeContent=ds.querySelector('main.dashboard');
   if(banner)banner.classList.toggle('hidden',!home);
   if(homeContent)homeContent.classList.toggle('hidden',!home);
   ms.classList.toggle('hidden',!money);
   cs.classList.toggle('hidden',!calendar);
   ['more','notes','goals','tasks','habit','reminders','reports','journal','settings','bible','savings','about','schedule'].forEach(k=>moneyEl(k+'Screen').classList.toggle('hidden',page!==k));
   document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===page || (['notes','goals','tasks','habit','reminders','reports','journal','settings','bible','savings','about','schedule'].includes(page)&&b.dataset.page==='more')));
   if(money){showMoneyTab('overview');renderMoney()}
   if(calendar)renderCalendar();
   if(page==='schedule')renderSchedulePage();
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
 function renderGoals(){const host=moneyEl('goalsList');if(!host)return;host.innerHTML='';const done=goalsData.filter(g=>g.done).length,total=goalsData.length;moneyEl('goalProgressText').textContent=`${done} / ${total} Completed`;moneyEl('goalProgressBar').style.width=(total?done/total*100:0)+'%';if(!total){host.append(makeEmpty('Your goals will appear here. Tap + to add a goal ♡'));return}goalsData.forEach(g=>{const row=document.createElement('label');row.className='goal-row'+(g.done?' completed':'');const check=document.createElement('input');check.type='checkbox';check.checked=!!g.done;check.addEventListener('change',()=>{g.done=check.checked;saveFeature('goals',goalsData);renderGoals()});const title=document.createElement('span');title.textContent=g.title;const del=document.createElement('button');del.type='button';del.className='feature-delete';del.textContent='×';del.setAttribute('aria-label','Delete goal');del.addEventListener('click',e=>{e.preventDefault();goalsData=goalsData.filter(x=>x.id!==g.id);saveFeature('goals',goalsData);renderGoals()});row.append(check,title,del);host.append(row)})}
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
 function renderBible(){const day=Math.floor(Date.now()/86400000);let index=day%bibleVerses.length;const saved=Number(sessionStorage.getItem('learningLifeBibleVerseIndex'));if(Number.isInteger(saved)&&saved>=0&&saved<bibleVerses.length&&sessionStorage.getItem('learningLifeBibleVerseDay')===String(day))index=saved;showBibleVerse(index)}
 function showBibleVerse(index){moneyEl('dailyVerseText').textContent='“'+bibleVerses[index][0]+'”';moneyEl('dailyVerseReference').textContent=bibleVerses[index][1];sessionStorage.setItem('learningLifeBibleVerseIndex',String(index));sessionStorage.setItem('learningLifeBibleVerseDay',String(Math.floor(Date.now()/86400000)))}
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
 const prettyDay=d=>new Intl.DateTimeFormat('en-US',{weekday:'short',month:'short',day:'numeric'}).format(d);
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
     if(calendarEvents.some(e=>e.date===key))btn.classList.add('has-event');
     btn.addEventListener('click',()=>{selectedCalendarDate=date;renderCalendar()});grid.append(btn);
   }
   dayLabel.textContent=prettyDay(selectedCalendarDate);
   list.innerHTML='';
   const entries=calendarEvents.filter(e=>e.date===dateKey(selectedCalendarDate)).sort((a,b)=>a.time.localeCompare(b.time));
   if(!entries.length){const empty=document.createElement('p');empty.className='schedule-empty';empty.textContent='Nothing planned yet. Add a little plan for this day ♡';list.append(empty)}
   entries.forEach(e=>{const row=document.createElement('div');row.className='schedule-row';const dot=document.createElement('span');dot.className='schedule-dot';const time=document.createElement('strong');time.textContent=new Date('2000-01-01T'+e.time).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});const title=document.createElement('span');title.className='schedule-event-title';title.textContent=e.title;const del=document.createElement('button');del.type='button';del.className='schedule-delete';del.textContent='×';del.setAttribute('aria-label','Delete '+e.title);del.addEventListener('click',()=>{calendarEvents=calendarEvents.filter(x=>x.id!==e.id);localStorage.setItem(calendarStoreKey,JSON.stringify(calendarEvents));renderCalendar()});row.append(dot,time,title,del);list.append(row)});
 }

 let schedulePageFilter='Today';
 function renderSchedulePage(){
   const list=moneyEl('schedulePageList'),heading=moneyEl('schedulePageHeading'),count=moneyEl('schedulePageCount');
   if(!list||!heading||!count)return;
   const todayKey=dateKey(new Date());
   let entries=[...calendarEvents];
   if(schedulePageFilter==='Today')entries=entries.filter(e=>e.date===todayKey);
   else if(schedulePageFilter==='Upcoming')entries=entries.filter(e=>e.date>=todayKey);
   entries.sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.time||'').localeCompare(b.time||''));
   heading.textContent=schedulePageFilter==='Today'?"Today's plans":schedulePageFilter==='Upcoming'?'Upcoming plans':'All plans';
   count.textContent=entries.length+(entries.length===1?' plan':' plans');
   list.innerHTML='';
   if(!entries.length){
     const empty=document.createElement('p');empty.className='schedule-empty';
     empty.textContent=schedulePageFilter==='Today'?'Nothing planned for today yet. Add a little plan ♡':'No schedules here yet. Add a little plan ♡';
     list.append(empty);return;
   }
   entries.forEach(e=>{
     const row=document.createElement('div');row.className='schedule-row schedule-page-row';
     const date=document.createElement('small');date.className='schedule-page-date';
     const parsed=new Date((e.date||todayKey)+'T12:00:00');date.textContent=prettyDay(parsed);
     const time=document.createElement('strong');time.textContent=new Date('2000-01-01T'+e.time).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
     const title=document.createElement('span');title.className='schedule-event-title';title.textContent=e.title;
     const del=document.createElement('button');del.type='button';del.className='schedule-delete';del.textContent='×';del.setAttribute('aria-label','Delete '+e.title);
     del.addEventListener('click',()=>{
       calendarEvents=calendarEvents.filter(x=>x.id!==e.id);
       localStorage.setItem(calendarStoreKey,JSON.stringify(calendarEvents));
       renderSchedulePage();renderCalendar();
     });
     row.append(date,time,title,del);list.append(row);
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
 moneyEl('moneyForm').addEventListener('submit',e=>{e.preventDefault();const amount=Number(moneyEl('moneyAmount').value);if(!(amount>0))return;moneyData.transactions.push({id:Date.now(),kind:moneyType,description:moneyEl('moneyDescription').value.trim(),amount,wallet:moneyEl('moneyWallet').value,date:moneyEl('moneyDate').value});saveMoney();closeModal('moneyModal');renderMoney();showMoneyTab('transactions')});
 moneyEl('openTransfer').addEventListener('click',()=>{moneyEl('transferDate').value=new Date().toISOString().slice(0,10);fillWalletSelect('fromWallet');fillWalletSelect('toWallet',moneyData.wallets[1]?.id);moneyEl('transferModal').classList.remove('hidden')});
 ['closeTransferModal','cancelTransfer'].forEach(id=>moneyEl(id).addEventListener('click',()=>closeModal('transferModal')));
 moneyEl('transferForm').addEventListener('submit',e=>{e.preventDefault();const from=moneyEl('fromWallet').value,to=moneyEl('toWallet').value,amount=Number(moneyEl('transferAmount').value);if(from===to){alert('Choose two different wallets.');return}if(!(amount>0)){return}renderMoney();const source=walletById(from);if(!source||source.balance<amount){alert('This wallet does not have enough balance for that transfer.');return}moneyData.transactions.push({id:Date.now(),kind:'transfer',description:'Wallet transfer',amount,from,to,date:moneyEl('transferDate').value});saveMoney();closeModal('transferModal');renderMoney();showMoneyTab('transactions')});
 moneyEl('addWallet').addEventListener('click',()=>{const name=prompt('Wallet name (for example, Seabank):');if(!name||!name.trim())return;const clean=name.trim();if(moneyData.wallets.some(w=>w.name.toLowerCase()===clean.toLowerCase())){alert('That wallet already exists.');return}moneyData.wallets.push({id:'wallet-'+Date.now(),name:clean,icon:'👛',balance:0});saveMoney();renderMoney()});
 document.querySelectorAll('.filter-chip').forEach(b=>b.addEventListener('click',()=>{moneyFilter=b.dataset.filter;document.querySelectorAll('.filter-chip').forEach(x=>x.classList.toggle('active',x===b));renderMoney()}));

})();
