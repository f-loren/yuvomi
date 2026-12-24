// Giro di controllo della Vista semplice su telefono e computer finti: node controllo.cjs <porta>. Ogni riga dice ok o NO.
const {apri}=require('./lab.cjs');
const nuova=async(o)=>{const s=await apri({porta:+(process.argv[2]||3180),cartella:__dirname+'/.run/foto',...o});await s.c.addInitScript(()=>localStorage.setItem('yuvomi-vista','semplice'));return s};
const W=ms=>new Promise(r=>setTimeout(r,ms));
const ok=(n,c,x='')=>console.log(c?'ok  ':'NO  ',n,x);
const lunghe=s=>s.p.route(/\/api\/v1\/(tasks|notes)(\?.*)?$/,async r=>{if(r.request().method()!=='GET')return r.continue();const a=await r.fetch();const j=await a.json();const d=j.data;if(Array.isArray(d)&&d.length){const o=[];for(let i=0;i<8;i++)d.forEach(x=>o.push({...x,id:x.id+i*1000}));j.data=o}return r.fulfill({response:a,json:j})});
(async()=>{
const tel=async()=>{const s=await nuova({tipo:'tel'});const p=s.p;await lunghe(s);
 await s.vai('/tasks');let m=await p.evaluate(()=>{const c=document.querySelector('#main-content');c.scrollTop=2500;return c.scrollHeight});await W(500);
 ok('tasks lunga: barra ferma',await p.evaluate(()=>Math.round(document.querySelector('.kitchen-tabs-bar').getBoundingClientRect().top)===0),m);
 ok('tasks: strumenti in alto',await p.evaluate(()=>Math.round(document.querySelector('.tasks-toolbar').getBoundingClientRect().top)===0));await s.foto('tel-tasks-giu');
 await s.vai('/notes');const n=await p.evaluate(()=>{const q=x=>{const r=document.querySelector(x).getBoundingClientRect();return[Math.round(r.top),Math.round(r.bottom)]};const c=document.querySelector('#main-content');return{t:q('.notes-toolbar'),p:q('.notes-page'),s:q('.notes-scroll'),m:[c.scrollHeight,c.clientHeight]}});
 ok('note: strumenti a 0, pagina intera',n.t[0]===0&&n.p[1]<=915&&n.m[0]===n.m[1],JSON.stringify(n));await s.foto('tel-notes');
 await p.evaluate(()=>document.querySelector('.notes-scroll').scrollTop=900);await W(300);await s.foto('tel-notes-giu');
 // titolo accessibile
 ok('h1 letto',await p.evaluate(()=>getComputedStyle(document.querySelector('.notes-toolbar h1')).visibility==='visible'));
 console.log(s.errori);await s.chiudi()};
const badge=async()=>{const s=await nuova({tipo:'tel'});const p=s.p;
 await p.route(/\/api\/v1\/dashboard(\?.*)?$/,async r=>{const a=await r.fetch();const j=await a.json();(j.data??j).overdueTaskCount=2;j.overdueTaskCount=2;return r.fulfill({response:a,json:j})});
 await s.vai('/');await s.vai('/tasks');await W(500);
 const v=()=>p.evaluate(()=>{const e=document.querySelector('.nav-bottom [data-nav-id="liste"]');return{l:e.getAttribute('aria-label'),b:e.querySelector('.nav-badge')?.textContent??null,h:e.getAttribute('href'),n:e.dataset.navHref,c:e.getAttribute('aria-current')}});
 let x=await v();ok('voce Liste su tasks',x.l==='Liste'&&!x.b&&x.n==='/tasks'&&x.c==='page',JSON.stringify(x));
 await p.click('.nav-bottom [data-nav-id="calendar"]');await W(1200);await p.click('.nav-bottom [data-nav-id="liste"]');await W(1200);
 ok('Liste riapre l\'ultima',new URL(p.url()).pathname==='/tasks');
 await p.click('.kitchen-tabs-bar .sub-tab >> nth=0');await W(1200);x=await v();ok('dopo Spesa',x.n==='/shopping'&&x.c==='page',JSON.stringify(x));
 // Altro annunciato
 await p.click('.nav-bottom [data-nav-id="altro"]');await W(1000);ok('annuncio',await p.evaluate(()=>document.getElementById('route-announcer').textContent)==='Altro');await s.foto('tel-altro');
 ok('altro: ultima riga sopra la barra',await p.evaluate(()=>{const c=document.querySelector('#main-content');c.scrollTop=1e5;const r=[...document.querySelectorAll('.coppia-riga')].pop().getBoundingClientRect();return r.bottom<document.querySelector('.nav-bottom').getBoundingClientRect().top}));await s.foto('tel-altro-fondo');
 // Soldi
 await p.click('.nav-bottom [data-nav-id="budget"]');await W(2000);await p.locator('[data-coppia="accounts"]').click();await W(1800);
 ok('Conti',p.url().includes('tab=accounts')&&await p.evaluate(()=>document.activeElement.tagName)!=='BODY',await p.evaluate(()=>document.activeElement.id+document.activeElement.className)+' '+p.url());await s.foto('tel-conti');
 await p.goBack();await W(1800);ok('indietro di sistema',p.url().includes('tab=split-expenses')&&await p.locator('[data-coppia="accounts"]').isVisible(),p.url());
 await p.locator('[data-coppia="loans"]').click();await W(1800);const h1=await p.evaluate(()=>history.length);await p.click('.coppia-indietro');await W(1800);
 ok('‹ Soldi',p.url().includes('split-expenses')&&await p.evaluate(()=>document.activeElement.tagName)!=='BODY',p.url()+' '+h1+'/'+await p.evaluate(()=>history.length));
 await p.goBack();await W(1500);ok('poi Altro',p.url().endsWith('/altro'),p.url());
 await s.vai('/budget?tab=plan');await p.click('.coppia-indietro');await W(1500);ok('‹ da indirizzo',p.url().includes('split-expenses'),p.url());
 console.log(await p.evaluate(()=>[...document.querySelectorAll('main h1,main h2,main h3,main h4')].map(e=>e.tagName+' '+e.innerText).join(' / ')));
 console.log(s.errori);await s.chiudi()};
const voce=async()=>{const s=await nuova({tipo:'tel'});const p=s.p;
 await s.vai('/altro');await p.click('.coppia-cerca');await W(500);await p.fill('#search-input','Voce');await W(1200);
 await p.locator('#search-results >> text=Voce').first().click();await W(2500);
 ok('Crea voce',p.url().includes('tab=budget')&&/Nuova voce/i.test(await p.evaluate(()=>document.querySelector('.modal-panel')?.innerText??'')),p.url());await s.foto('tel-voce');
 await s.vai('/settings/modules/navigation');ok('nav mobile nascosta',await p.evaluate(()=>document.querySelectorAll('.settings-mobile-nav-slots').length===1&&!document.querySelector('.settings-mobile-nav-slots').offsetParent));await s.foto('tel-nav');
 await s.vai('/settings?view=domains');await p.locator('[data-coppia="tutte"]').click();await W(400);await p.locator('.settings-overview__row:visible').last().click();await W(1200);await p.goBack();await W(1200);
 ok('elenco resta aperto',await p.evaluate(()=>!document.querySelector('.settings-overview').classList.contains('coppia-corto')&&!document.querySelector('[data-coppia="tutte"]')&&!!document.querySelector('.coppia-impostazioni')));
 // toast e pulsante
 await s.vai('/tasks');await p.evaluate(()=>{const c=document.querySelector('.shell-bottom-stack .toast-container')??document.querySelector('.toast-container');const d=document.createElement('div');d.className='toast toast--success';d.textContent='Prova di un messaggio lungo abbastanza';c.append(d)});await W(300);
 const q=await p.evaluate(()=>{const r=x=>{const b=document.querySelector(x).getBoundingClientRect();return[Math.round(b.top),Math.round(b.bottom)]};return{f:r('.fab-layer .page-fab'),t:r('.shell-bottom-stack')}});ok('messaggio sopra il +',q.t[1]<=q.f[0],JSON.stringify(q));await s.foto('tel-toast');
 // testo 200%
 await p.evaluate(()=>document.documentElement.style.fontSize='200%');await W(600);await s.foto('tel-200');
 console.log(await p.evaluate(()=>[...document.querySelectorAll('.kitchen-tabs-bar .sub-tab')].map(e=>[Math.round(e.getBoundingClientRect().width),e.querySelector('.sub-tab__label').scrollWidth>e.querySelector('.sub-tab__label').clientWidth])));
 console.log(s.errori);await s.chiudi()};
const largo=async(tipo,extra)=>{const s=await nuova({tipo:'pc',extra});const p=s.p;await lunghe(s);
 for(const u of ['/tasks','/notes']){await s.vai(u);const g=()=>p.evaluate(()=>{const c=document.querySelector('#main-content');const r=x=>{const b=document.querySelector(x).getBoundingClientRect();return[Math.round(b.top),Math.round(b.bottom)]};const k=location.pathname.slice(1);return{split:!!document.querySelector('.tasks-page--split'),bar:r('.kitchen-tabs-bar'),tb:r(`.${k}-toolbar`),pag:r(`.${k}-page`),m:[c.scrollHeight,c.clientHeight]}});console.log(tipo,u,JSON.stringify(await g()));await p.evaluate(()=>{document.querySelector('#main-content').scrollTop=1500});await W(400);const x=await g();ok('strumenti sotto la barra',x.bar[0]===0&&x.tb[0]>=x.bar[1]-1,JSON.stringify(x));await s.foto(tipo+u.replace('/','-'))}
 console.log(s.errori);await s.chiudi()};
await Promise.all([tel(),badge(),voce()].map(x=>x.catch(e=>console.log('ERR',e.message.slice(0,400)))));
await largo('tab',{viewport:{width:820,height:1180}}).catch(e=>console.log(e.message));await largo('pc',{}).catch(e=>console.log(e.message));
process.exit();
})()
