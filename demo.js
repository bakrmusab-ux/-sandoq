// وضع تجريبي: يشتغل بدون Supabase، والبيانات تنحفظ بهذا التلفون بس. الأسماء والمبالغ وهمية للتجربة.
(function(){
const C=window.SANDOOQ_CONFIG||{};
if(!String(C.url||'').startsWith('__'))return;
C.url='https://demo.invalid';C.key='demo';window.SANDOOQ_DEMO=true;
const K='sandooq.demo.db';
const seed=[["usd", "رصيد", 250000, 0], ["usd", "سجاد", 0, 5000], ["usd", "بطاقة جهاز", 500, 0], ["usd", "حيدر", 1000, 0], ["usd", "أبو زهراء", 2000, 0], ["usd", "مصطفى", 7500, 0], ["usd", "زيد", 7500, 0], ["usd", "حيدر", 0, 2000], ["usd", "نور", 7500, 0], ["usd", "ياسر", 0, 500], ["usd", "بطاقة جهاز", 3000, 0], ["usd", "بطاقة جهاز", 0, 1000], ["usd", "أبو حسن", 1500, 0], ["usd", "مصطفى", 5000, 0], ["usd", "رضا", 0, 500], ["iqd", "رصيد", 40000000, 0], ["iqd", "مرتضى", 2500000, 0], ["iqd", "منتظر", 0, 500000], ["iqd", "أبو علي", 250000, 0], ["iqd", "مصطفى", 0, 2500000], ["iqd", "رضا", 1000000, 0], ["iqd", "مكتب الأمل", 0, 250000], ["iqd", "زيد", 0, 1000000], ["iqd", "مرتضى", 1000000, 0], ["iqd", "أبو زهراء", 0, 100000], ["iqd", "مصطفى", 0, 50000], ["iqd", "مرتضى", 0, 5000000], ["iqd", "رضا", 0, 250000], ["iqd", "مصطفى", 0, 1000000], ["iqd", "عباس", 5000000, 0], ["iqd", "مصطفى", 0, 500000], ["iqd", "مكتب الأمل", 0, 50000], ["iqd", "منتظر", 0, 2500000], ["iqd", "بطاقة", 0, 250000], ["iqd", "بطاقة", 0, 50000], ["iqd", "رضا", 0, 100000], ["iqd", "مكتب الأمل", 50000, 0], ["iqd", "سجاد", 0, 100000], ["iqd", "رضا", 0, 500000], ["iqd", "سجاد", 50000, 0], ["iqd", "ياسر", 1000000, 0], ["iqd", "بطاقة جهاز", 5000000, 0], ["iqd", "بطاقة", 0, 250000], ["iqd", "نور", 0, 2500000], ["iqd", "ياسر", 100000, 0], ["iqd", "كرار", 0, 100000]];
const uid=()=>Math.random().toString(16).slice(2)+Date.now().toString(16);
function fresh(){const m={id:'m1',name:'مازن',username:'مازن',role:'manager',pass:'1998',token:'00000000-0000-4000-8000-000000000001',active:true};
  const code8=()=>String(Math.floor(Math.random()*1e8)).padStart(8,'0');
  const db={members:[m],invite:code8(),channel:'demo',entries:[],logs:[],archives:[]};let t=Date.parse('2026-12-01T08:00:00+03:00');
  for(const[c,n,i,o]of seed){for(const[dir,a]of[['in',i],['out',o]])if(a){t+=60000;db.entries.push({id:uid(),d:'2026-12-01',cur:c,dir,name:n,amt:a,bal:n==='رصيد',carried:false,by:'m1',ts:new Date(t).toISOString()})}}
  return db}
let D;try{D=JSON.parse(localStorage.getItem(K)||'null')}catch(e){}if(!D)D=fresh();if(!/^\d{8}$/.test(D.invite))D.invite=String(Math.floor(Math.random()*1e8)).padStart(8,'0');
const save=()=>{try{localStorage.setItem(K,JSON.stringify(D))}catch(e){}};save();
const now=()=>new Date().toISOString();
const auth=t=>{const m=D.members.find(x=>x.token===t&&x.active);if(!m)throw'AUTH';m.last_seen=now();return m};
const mgr=t=>{const m=auth(t);if(m.role!=='manager')throw'FORBIDDEN';return m};
const log=(m,act,data)=>D.logs.unshift({id:uid(),ts:now(),by:m.id,act,data:data||{}});
const sess=m=>({token:m.token,id:m.id,name:m.name,role:m.role,channel:D.channel});
const who=id=>(D.members.find(x=>x.id===id)||{}).name||'';
const own=(m,e)=>{if(m.role!=='manager'&&e.by!==m.id)throw'FORBIDDEN'};
const R={
 manager_login:a=>{let u=String(a.u).trim().toLowerCase();if(u==='mazen')u='مازن';const m=D.members.find(x=>x.username===u&&x.active);if(!m||m.pass!==a.p)throw'BADLOGIN';return sess(m)},
 join_team:a=>{if(String(a.code).replace(/\D/g,'')!==D.invite)throw'BADCODE';const n=String(a.nm).trim();if(n.length<2)throw'BADNAME';const m={id:uid(),name:n,role:'user',token:crypto.randomUUID?crypto.randomUUID():'0000'+uid(),active:true,created_at:now()};D.members.push(m);log(m,'join',{name:n});return sess(m)},
 whoami:a=>sess(auth(a.tok)),
 change_pass:a=>{const m=mgr(a.tok);if(m.pass!==a.oldp)throw'BADLOGIN';m.pass=a.newp},
 mark:a=>{const m=auth(a.tok);if(a.st==='in'){m.last_in=now();log(m,'open')}else{m.last_out=now();log(m,'close')}},
 get_day:a=>{auth(a.tok);return D.entries.filter(e=>e.d===a.day).sort((x,y)=>(y.bal-x.bal)||x.ts.localeCompare(y.ts)).map(e=>({...e,who:who(e.by)}))},
 recent_names:a=>{auth(a.tok);return[...new Set(D.entries.filter(e=>!e.bal).map(e=>e.name))]},
 add_entry:a=>{const m=auth(a.tok);const e={id:uid(),d:a.day,cur:a.c,dir:a.dr,name:a.nm.trim(),amt:a.a,bal:a.nm.trim()==='رصيد',carried:false,by:m.id,ts:now()};D.entries.push(e);log(m,'add',{d:a.day,cur:a.c,dir:a.dr,name:e.name,amt:a.a});return e.id},
 update_entry:a=>{const m=auth(a.tok);const e=D.entries.find(x=>x.id===a.eid);if(!e)throw'NOTFOUND';own(m,e);log(m,'edit',{d:e.d,cur:e.cur,name:a.nm,amt:a.a,from:e.amt});Object.assign(e,{name:a.nm.trim(),amt:a.a,dir:a.dr,bal:a.nm.trim()==='رصيد'})},
 delete_entry:a=>{const m=auth(a.tok);const e=D.entries.find(x=>x.id===a.eid);if(!e)return null;own(m,e);D.entries=D.entries.filter(x=>x!==e);log(m,'del',{d:e.d,cur:e.cur,dir:e.dir,name:e.name,amt:e.amt});return e},
 undo_delete:a=>{const m=auth(a.tok);own(m,a.r);if(!D.entries.some(x=>x.id===a.r.id))D.entries.push(a.r);log(m,'add',{d:a.r.d,cur:a.r.cur,dir:a.r.dir,name:a.r.name,amt:a.r.amt})},
 carry:a=>{const m=auth(a.tok);const d=new Date(a.day+'T12:00:00');d.setDate(d.getDate()+1);const nd=d.toISOString().slice(0,10);D.entries=D.entries.filter(e=>!(e.d===nd&&e.carried));
   for(const c of['usd','iqd']){const n=D.entries.filter(e=>e.d===a.day&&e.cur===c).reduce((s,e)=>s+(e.dir==='in'?e.amt:-e.amt),0);if(n)D.entries.push({id:uid(),d:nd,cur:c,dir:n>0?'in':'out',name:'رصيد',amt:Math.abs(n),bal:true,carried:true,by:m.id,ts:nd+'T00:00:00Z'})}log(m,'carry',{d:a.day,to:nd})},
 reset_day:a=>{const m=mgr(a.tok);const rows=D.entries.filter(e=>e.d===a.day);if(!rows.length)return 0;const aid=uid();D.archives.push({id:aid,d:a.day,rows});D.entries=D.entries.filter(e=>e.d!==a.day);log(m,'reset',{d:a.day,aid,count:rows.length});return rows.length},
 restore_day:a=>{const m=mgr(a.tok);const ar=D.archives.find(x=>x.id===a.aid&&!x.restored);if(!ar)throw'NOTFOUND';ar.rows.forEach(r=>{if(!D.entries.some(x=>x.id===r.id))D.entries.push(r)});ar.restored=now();log(m,'restore',{d:ar.d,aid:ar.id,count:ar.rows.length});return ar.d},
 get_log:a=>{mgr(a.tok);const day=x=>new Date(new Date(x).getTime()+3*36e5).toISOString().slice(0,10);return D.logs.filter(l=>day(l.ts)===a.day).map(l=>({...l,who:who(l.by),restored:l.data.aid?!!(D.archives.find(x=>x.id===l.data.aid)||{}).restored:null}))},
 team:a=>{mgr(a.tok);return{invite:D.invite,members:D.members.map(m=>{const es=D.entries.filter(e=>e.by===m.id&&e.d===a.day),s=(c,dr)=>es.filter(e=>e.cur===c&&e.dir===dr).reduce((x,e)=>x+e.amt,0);
   return{id:m.id,name:m.name,role:m.role,active:m.active,last_in:m.last_in,last_out:m.last_out,last_seen:m.last_seen,n:es.length,usd_in:s('usd','in'),usd_out:s('usd','out'),iqd_in:s('iqd','in'),iqd_out:s('iqd','out')}})}},
 set_active:a=>{const m=mgr(a.tok);const t=D.members.find(x=>x.id===a.mid);if(!t||t.role==='manager')throw'FORBIDDEN';t.active=a.on_;if(!a.on_)t.token='x'+uid();log(m,a.on_?'enable':'kick',{name:t.name})},
 new_invite:a=>{const m=mgr(a.tok);D.invite=String(Math.floor(Math.random()*1e8)).padStart(8,'0');log(m,'invite');return D.invite}
};
window.supabase={createClient(){return{
  rpc:async(f,a)=>{try{const data=R[f](a||{});save();return{data:data===undefined?null:JSON.parse(JSON.stringify(data)),error:null}}catch(e){return{data:null,error:{message:String(e)}}}},
  channel(){const c={on(){return c},subscribe(cb){setTimeout(()=>cb('SUBSCRIBED'),10);return c},track:async()=>{},send(){},presenceState:()=>({})};return c},
  removeChannel(){}}}};
addEventListener('DOMContentLoaded',()=>{const b=document.createElement('div');b.textContent='نسخة تجريبية ببيانات وهمية · تنحفظ بهذا التلفون بس';b.style.cssText='position:fixed;top:0;inset-inline:0;z-index:20;background:#f0b43c;color:#14234b;text-align:center;font:600 12.5px "IBM Plex Sans Arabic",sans-serif;padding:calc(3px + env(safe-area-inset-top)) 0 3px';document.body.appendChild(b)});
})();
