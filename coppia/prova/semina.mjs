// Coppia finta (luca e anna, password demo1234). La lancia avvia.sh: node semina.mjs <porta> setup, poi node semina.mjs <porta>
const B='http://localhost:'+process.argv[2],modo=process.argv[3];let ck={};
const f=async(m,p,b)=>{const r=await fetch(B+'/api/v1'+p,{method:m,headers:{'content-type':'application/json',cookie:Object.entries(ck).map(x=>x.join('=')).join('; '),'x-csrf-token':ck['csrf-token']||ck.csrf||Object.entries(ck).find(([k])=>/csrf/i.test(k))?.[1]||''},body:b&&JSON.stringify(b)});for(const c of r.headers.getSetCookie()){const[k,...v]=c.split(';')[0].split('=');ck[k]=v.join('=')}const j=await r.json().catch(()=>({}));if(!r.ok)console.log(m,p,r.status,JSON.stringify(j).slice(0,200));return j};
if(modo==='setup'){await f('POST','/auth/setup',{username:'luca',display_name:'Luca',password:'demo1234',language:'it',timezone:'Europe/Rome'})}
await f('POST','/auth/login',{username:'luca',password:'demo1234'});await f('GET','/auth/me');
if(modo==='setup'){await f('POST','/auth/users',{username:'anna',display_name:'Anna',password:'demo1234',family_role:'mom'});await f('PUT','/preferences',{currency:'EUR'});process.exit()}
const us=(await f('GET','/auth/users')).data,L=us.find(u=>u.username==='luca').id,A=us.find(u=>u.username==='anna').id;
await f('PUT','/preferences',{disabled_modules:['tasks','meals','recipes','pantry','inventory','birthdays','notes','contacts','documents','housekeeping','waste','rewards','health','schedule']});
const cat=(await f('GET','/shopping/categories')).data||[];
const li=(await f('POST','/shopping',{name:'Spesa'})).data;const it=[['Zucca','Obst & Gemüse'],['Arance','Obst & Gemüse'],['Latte','Milchprodukte'],['Burro','Milchprodukte'],['Riso',null],['Detersivo piatti',null],['Pane','Backwaren'],['Caffè',null]];
for(const[n,c]of it)await f('POST',`/shopping/${li.id}/items`,{name:n,...(c&&cat.some(x=>x.name===c)?{category:c}:{})});
const ev=[['Ritirare il pacco','2026-12-22T11:00','2026-12-22T11:30',[L]],['Cena da Giulia','2026-12-22T20:30','2026-12-22T23:00',[L,A]],['Idraulico','2026-12-23T10:00','2026-12-23T11:00',[A]],['Cena della vigilia','2026-12-24T20:00','2026-12-24T23:30',[L,A]],['Pranzo di Natale','2026-12-25T13:00','2026-12-25T16:00',[L,A]],['Treno per Bologna','2026-12-27T15:10','2026-12-27T17:00',[A]],['Rifugio','2026-12-31T17:00','2026-12-31T23:59',[L,A]]];
for(const[t,s,e,a]of ev)await f('POST','/calendar',{title:t,start_datetime:s,end_datetime:e,assigned_to:a});
const g=(await f('POST','/split-expenses/groups',{name:'Casa',type:'household',default_currency:'EUR'})).data;if(g){await f('POST',`/split-expenses/groups/${g.id}/members`,{user_id:A,role:'admin'});
for(const[t,e,p,d]of[['Spesa al supermercato',62.4,L,'2026-12-21'],['Bolletta della luce',48,A,'2026-12-18'],['Cena fuori',54,L,'2026-12-19'],['Benzina',23.8,A,'2026-12-21'],['Lampadine',19.6,L,'2026-12-15']])await f('POST',`/split-expenses/groups/${g.id}/expenses`,{title:t,amount:e.toFixed(2),currency:'EUR',payer_id:p,participants:[L,A],expense_date:d,split_method:'equal'})}
const ac=(await f('POST','/budget/accounts',{name:'Conto Luca',type:'checking',starting_balance:1200})).data;
for(const[t,a,d]of[['Stipendio',1500,'2026-12-01'],['Affitto',-600,'2026-12-02'],['Supermercato',-62.4,'2026-12-21'],['Cena fuori',-54,'2026-12-19']])await f('POST','/budget',{title:t,amount:a,date:d,account_id:ac?.id});
// Tutti i moduli accesi, e qualcosa da vedere in Attività e Note.
await f('PUT','/preferences',{disabled_modules:[],hidden_modules:[]});
for(const t of ["Pagare l'affitto",'Annaffiare le piante','Chiamare il tecnico della caldaia'])await f('POST','/tasks',{title:t,due_date:'2026-12-23'});
for(const t of ['Misure per la libreria','Regali da fare'])await f('POST','/notes',{title:t,content:'Parete 214 cm',color:'#FFFBCC'});
console.log('dati finti pronti');
