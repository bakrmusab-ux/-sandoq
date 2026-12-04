'use strict';
{
const $=id=>document.getElementById(id);
const DAYS=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const CUR={usd:{n:'الدولار',s:'$'},iqd:{n:'الدينار',s:'د.ع'}};
const fmt=n=>Math.round(+n||0).toLocaleString('en-US');
const toEn=s=>String(s).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
const parse=s=>{const v=toEn(s).replace(/[^\d.]/g,'');return v?Math.round(parseFloat(v)):0};
const iso=d=>new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
const shift=(s,k)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+k);return iso(d)};
const dmy=s=>s.split('-').reverse().join('/');
const dayN=s=>DAYS[new Date(s+'T12:00:00').getDay()];
const hm=t=>t?new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):'';
const dt=t=>t?dayN(iso(new Date(t)))+' '+dmy(iso(new Date(t))).slice(0,5)+' ':'';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ini=n=>(String(n||'؟').trim()[0]||'؟');

const CFG=window.SANDOOQ_CONFIG||{};
const sb=window.supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:false,autoRefreshToken:false}});
const KEY='sandooq.session';
let S=null;try{S=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
if(S&&S.channel==='demo'){S=null;try{localStorage.removeItem(KEY);localStorage.removeItem('sandooq.demo.db')}catch(e){}}
let cur='usd',date=iso(new Date()),docs=[],names=new Set(),filterBy=null,view='day',busy=false,editing=null,editDir='in',undoRow=null,seen=new Set(),first=true,ch=null,online=[],teamData=null,logs=[],loadSeq=0;
try{const c=localStorage.getItem('sandooq.cur');if(c==='usd'||c==='iqd')cur=c}catch(e){}
const isMgr=()=>S&&S.role==='manager';
const mine=x=>isMgr()||(S&&x.by===S.id);

async function rpc(fn,args){
  const {data,error}=await sb.rpc(fn,{tok:S&&S.token,...args});
  if(error){const m=String(error.message||'');if(m.includes('AUTH')){logout(true)}throw new Error(m)}
  return data;
}
const live=(t,on)=>{$('status').textContent=t;$('dot').classList.toggle('on',!!on)};
let tt=null;
function toast(msg,undo){$('tmsg').textContent=msg;$('tundo').style.display=undo?'':'none';$('toast').classList.add('show');clearTimeout(tt);tt=setTimeout(()=>$('toast').classList.remove('show'),undo?6000:2800)}
function fail(e){const m=String(e&&e.message||e);if(m.includes('FORBIDDEN'))toast('ما عندك صلاحية لهذي العملية');else if(m.includes('AUTH'))toast('انتهت الجلسة، سجّل دخول مرة ثانية');else toast('ما انحفظت، تأكد من الإنترنت وجرّب مرة ثانية')}
function ask(title,text,okLabel,noCancel){return new Promise(res=>{$('cT').textContent=title;$('cP').textContent=text;$('cOk').textContent=okLabel||'تأكيد';$('cNo').hidden=!!noCancel;$('cOk').className=noCancel?'primary':'danger';const d=$('cdlg');
  const done=v=>{d.close();$('cOk').onclick=$('cNo').onclick=null;res(v)};$('cOk').onclick=()=>done(true);$('cNo').onclick=()=>done(false);d.showModal()})}
function fmtIn(inp){inp.addEventListener('input',()=>{const n=parse(inp.value);inp.value=n?fmt(n):''})}
fmtIn($('am'));fmtIn($('eAm'));

/* ---------- auth ---------- */
function showAuth(join){$('vApp').hidden=true;$('vAuth').hidden=false;$('loginBox').hidden=!!join;$('joinBox').hidden=!join;if(join&&joinCode)$('jc').value=fmtCode(joinCode);setTimeout(()=>(join?(joinCode?$('jn'):$('jc')):$('lp')).focus(),50)}
const fmtCode=c=>{const d=toEn(c).replace(/\D/g,'');return d.length>4?d.slice(0,4)+' '+d.slice(4,8):d};
function saveSession(s){S=s;try{localStorage.setItem(KEY,JSON.stringify(s))}catch(e){}keepInUrl()}
const IOS=/iphone|ipad|ipod/i.test(navigator.userAgent);
// iPhone home-screen apps get their own storage, so the session rides in the saved URL
function keepInUrl(){if(IOS&&S&&S.token)history.replaceState(null,'',location.pathname+'#s='+S.token)}
function logout(silent){try{if(S)sb.rpc('mark',{tok:S.token,st:'out'})}catch(e){}S=null;try{localStorage.removeItem(KEY)}catch(e){}history.replaceState(null,'',location.pathname);if(ch){sb.removeChannel(ch);ch=null}document.body.classList.remove('mgr');showAuth(false);if(silent)$('lErr').textContent='انتهت الجلسة أو انوقف حسابك، تواصل وي المدير.'}
$('lBtn').addEventListener('click',async()=>{
  const u=$('lu').value.trim(),p=toEn($('lp').value);const weak=p==='1998';if(!u||!p)return;$('lBtn').disabled=true;$('lErr').textContent='';
  try{const {data,error}=await sb.rpc('manager_login',{u,p});if(error)throw error;saveSession(data);start();if(weak)setTimeout(()=>openPass(true),700)}
  catch(e){$('lErr').textContent=String(e.message).includes('BADLOGIN')?'الاسم أو الرمز غلط':'ما گدرنا نتصل، تأكد من الإنترنت'}
  $('lBtn').disabled=false});
$('lp').addEventListener('keydown',e=>{if(e.key==='Enter')$('lBtn').click()});
let joinCode=null;
$('jBtn').addEventListener('click',async()=>{
  const n=$('jn').value.trim(),code=toEn($('jc').value).replace(/\D/g,'');if(code.length!==8){$('jErr').textContent='كود الفريق 8 أرقام';$('jc').focus();return}if(n.length<2){$('jErr').textContent='اكتب اسمك';return}$('jBtn').disabled=true;$('jErr').textContent='';
  try{const {data,error}=await sb.rpc('join_team',{code,nm:n});if(error)throw error;history.replaceState(null,'',location.pathname);saveSession(data);start();if(IOS&&!standalone)setTimeout(iosGuide,600)}
  catch(e){const m=String(e.message);$('jErr').textContent=m.includes('BADCODE')?'الكود غلط أو قديم، اطلب الكود الجديد من المدير':m.includes('BADNAME')?'الاسم لازم يكون بين 2 و 40 حرف':'ما گدرنا نتصل، تأكد من الإنترنت'}
  $('jBtn').disabled=false});
$('jn').addEventListener('keydown',e=>{if(e.key==='Enter')$('jBtn').click()});
$('jc').addEventListener('input',()=>{const v=fmtCode($('jc').value);$('jc').value=v;if(v.length===9)$('jn').focus()});
$('toJoin').onclick=()=>{$('jErr').textContent='';showAuth(true)};$('toLogin').onclick=()=>showAuth(false);

/* ---------- day ---------- */
const totals=(c,list)=>{let i=0,o=0;for(const x of list||docs){if(x.cur!==c)continue;x.dir==='in'?i+=+x.amt:o+=+x.amt}return{i,o,n:i-o}};
function render(){
  $('dday').textContent=dayN(date)+' '+dmy(date);$('date').value=date;
  for(const c of ['usd','iqd']){const t=totals(c);$(c+'In').textContent=fmt(t.i);$(c+'Out').textContent=fmt(t.o);const v=$(c+'Net');v.textContent=fmt(t.n);v.classList.toggle('neg',t.n<0);$(c+'Mt').style.width=(t.i+t.o?Math.round(t.i/(t.i+t.o)*100):50)+'%'}
  document.querySelectorAll('[data-c]').forEach(b=>b.classList.toggle('on',b.dataset.c===cur));
  const ids=[...new Map(docs.map(x=>[x.by||'',x.who||'']))];
  if(filterBy!==null&&!ids.some(([i])=>i===filterBy))filterBy=null;
  $('chips').style.display=ids.length>1||filterBy!==null?'':'none';
  $('chips').innerHTML=`<button data-u="*" class="${filterBy===null?'on':''}">الكل</button>`+ids.map(([i,w])=>`<button data-u="${esc(i)}" class="${filterBy===i?'on':''}">${esc(i===S.id?'أنا':(w||'بدون اسم'))}</button>`).join('');
  const q=$('q').value.trim(),ok=x=>(filterBy===null||(x.by||'')===filterBy)&&(!q||String(x.name).includes(q));
  const U=docs.filter(x=>x.cur==='usd'&&ok(x)),I=docs.filter(x=>x.cur==='iqd'&&ok(x)),n=Math.max(U.length,I.length);
  const cells=(x,sep)=>{if(!x)return`<td class="e${sep?' sep':''}"></td><td class="e"></td><td class="e"></td>`;
    const nw=!first&&!seen.has(x.id)?' new':'',b=x.bal?' b1':'',w=x.by===S.id?'أنت':(x.who||''),id=esc(x.id);
    return `<td class="nm${sep?' sep':''}${b}${nw}" data-id="${id}">${esc(x.name)}<span class="w">${esc(w)}${w?' · ':''}<span class="num">${hm(x.ts)}</span></span></td>`+
      `<td class="x cin${b}${nw}" data-id="${id}">${x.dir==='in'?fmt(x.amt):''}</td><td class="x cout${b}${nw}" data-id="${id}">${x.dir==='out'?fmt(x.amt):''}</td>`};
  const tu=totals('usd',U),ti=totals('iqd',I);
  let body='';for(let k=0;k<n;k++)body+=`<tr>${cells(U[k])}${cells(I[k],true)}</tr>`;
  if(!n)body=`<tr><td colspan="6" class="e" style="text-align:center;color:var(--mute);height:70px">${q||filterBy!==null?'ماكو نتائج':'ماكو حركات بهذا اليوم بعد'}</td></tr>`;
  $('led').innerHTML=`<colgroup><col style="width:17%"><col style="width:15%"><col style="width:15%"><col style="width:17%"><col style="width:18%"><col style="width:18%"></colgroup>`+
    `<thead><tr><th>الاسم</th><th class="x">دخول $</th><th class="x">خروج $</th><th class="sep">الاسم</th><th class="x">دخول د.ع</th><th class="x">خروج د.ع</th></tr></thead><tbody>${body}</tbody>`+
    `<tfoot><tr><td>المجموع</td><td class="x cin">${fmt(tu.i)}</td><td class="x cout">${fmt(tu.o)}</td><td class="sep">المجموع</td><td class="x cin">${fmt(ti.i)}</td><td class="x cout">${fmt(ti.o)}</td></tr>`+
    `<tr class="net"><td>صافي $</td><td class="x" colspan="2">${fmt(tu.n)}</td><td class="sep">صافي د.ع</td><td class="x" colspan="2">${fmt(ti.n)}</td></tr></tfoot>`;
  docs.forEach(x=>seen.add(x.id));first=false;
}
async function loadDay(quiet){
  const seq=++loadSeq,d=date;
  try{const data=await rpc('get_day',{day:d});if(seq!==loadSeq)return;docs=data||[];docs.forEach(x=>names.add(x.name));render();if(!quiet)live(ch&&chOk?'متصل · مباشر':'متصل',true)}
  catch(e){if(seq===loadSeq)live('ما گدرنا نوصل، تأكد من الإنترنت')}
}
function setDate(d){date=d;docs=[];first=true;seen=new Set();render();loadDay();if(view==='team')loadTeam();if(view==='log')loadLog()}
function notify(d){try{ch&&ch.send({type:'broadcast',event:'chg',payload:{d:d||date}})}catch(e){}}

async function add(dir){
  const name=$('nm').value.trim(),amt=parse($('am').value);
  if(!name){$('nm').focus();return toast('اكتب الاسم')}
  if(!amt){$('am').focus();return toast('اكتب المبلغ')}
  $('nm').value='';$('am').value='';$('nm').focus();
  const tmp={id:'tmp'+Date.now(),cur,dir,name,amt,bal:name==='رصيد',by:S.id,who:S.name,ts:new Date().toISOString()};
  docs=docs.concat(tmp);render();
  try{await rpc('add_entry',{day:date,c:cur,dr:dir,nm:name,a:amt});names.add(name);renderNames();notify();await loadDay(true)}
  catch(e){docs=docs.filter(x=>x!==tmp);render();fail(e)}
}
function renderNames(){$('names').innerHTML=[...names].slice(0,500).map(n=>`<option value="${esc(n)}">`).join('')}

function openEdit(id){const x=docs.find(d=>d.id===id);if(!x||String(x.id).startsWith('tmp'))return;if(!mine(x))return toast('تگدر تعدل بس على حركاتك');editing=x;$('eNm').value=x.name;$('eAm').value=fmt(x.amt);setDir(x.dir);$('dlg').showModal()}
function setDir(v){editDir=v;$('eIn').classList.toggle('on',v==='in');$('eOut').classList.toggle('on',v==='out')}
$('eIn').onclick=()=>setDir('in');$('eOut').onclick=()=>setDir('out');$('eCancel').onclick=()=>$('dlg').close();
$('eSave').onclick=async()=>{const x=editing;if(!x)return;const name=$('eNm').value.trim(),amt=parse($('eAm').value);if(!name||!amt)return toast('الاسم والمبلغ مطلوبات');$('dlg').close();
  if(name===x.name&&amt===+x.amt&&editDir===x.dir)return;
  try{await rpc('update_entry',{eid:x.id,nm:name,a:amt,dr:editDir});toast('انحفظ التعديل');notify();loadDay(true)}catch(e){fail(e)}};
$('eDel').onclick=async()=>{const x=editing;if(!x)return;$('dlg').close();
  try{undoRow=await rpc('delete_entry',{eid:x.id});toast('انحذفت الحركة',true);notify();loadDay(true)}catch(e){fail(e)}};
$('tundo').onclick=async()=>{const r=undoRow;undoRow=null;$('toast').classList.remove('show');if(!r)return;try{await rpc('undo_delete',{r});notify();loadDay(true)}catch(e){fail(e)}};

async function carry(){if(busy)return;const nd=shift(date,1);
  if(!await ask('ترحيل الرصيد',`صافي اليوم ينحفظ كرصيد أول يوم ${dayN(nd)} ${dmy(nd)} (دولار ودينار). إذا مرحّل قبل، يتحدث.`,'رحّل'))return;
  busy=true;try{await rpc('carry',{day:date});notify(nd);toast('انرحّل الرصيد إلى '+dmy(nd))}catch(e){fail(e)}busy=false}
async function resetDay(){if(!isMgr()||busy)return;if(!docs.length)return toast('اليوم فارغ أصلاً');
  if(!await ask('تصفير اليوم؟',`راح تنمسح كل حركات يوم ${dayN(date)} ${dmy(date)} (${docs.length} حركة). تنحفظ نسخة بالسجل وتگدر تسترجعها.`,'نعم، صفّر'))return;
  busy=true;try{const n=await rpc('reset_day',{day:date});toast('انصفّر اليوم ('+n+' حركة) وانحفظت نسخة بالسجل');notify();loadDay(true)}catch(e){fail(e)}busy=false}
async function copySum(){const u=totals('usd'),i=totals('iqd');
  const t=`صندوق ${dayN(date)} ${dmy(date)}\nمجموع دخول دولار: ${fmt(u.i)} $\nمجموع خروج دولار: ${fmt(u.o)} $\nصافي الدولار: ${fmt(u.n)} $\nمجموع دخول الدينار: ${fmt(i.i)} د.ع\nمجموع خروج الدينار: ${fmt(i.o)} د.ع\nصافي الدينار: ${fmt(i.n)} د.ع`;
  try{await navigator.clipboard.writeText(t);toast('انسخ الملخص')}catch(e){try{await navigator.share({text:t})}catch(_){toast('ما گدرت أنسخ')}}}

/* ---------- team ---------- */
const inviteLink=code=>location.origin+location.pathname+'#join='+code;
function qrSvg(text){const q=qrcode(0,'M');q.addData(text);q.make();return q.createSvgTag({cellSize:4,margin:2,scalable:true})}
async function loadTeam(){if(!isMgr())return;try{teamData=await rpc('team',{day:date});renderTeam()}catch(e){fail(e)}}
function renderTeam(){
  if(view!=='team'||!teamData)return;
  $('qr').innerHTML=qrSvg(inviteLink(teamData.invite));$('code8').textContent=fmtCode(teamData.invite);
  $('ut').textContent='الفريق · '+dayN(date)+' '+dmy(date);
  const onIds=new Set(online.map(p=>p.id));
  const on=[...new Map(online.map(p=>[p.id,p])).values()];
  $('online').innerHTML=on.length?on.map(p=>{const n=p.id===S.id?'أنت':p.name;return`<span class="pp"><span class="av on">${esc(ini(n))}</span>${esc(n)}</span>`}).join(''):'<span style="color:var(--mute)">ماكو أحد متصل غيرك</span>';
  const ms=teamData.members||[];
  $('mems').innerHTML=ms.length?ms.map(m=>{const n=m.id===S.id?m.name+' (أنت)':m.name,isOn=onIds.has(m.id);
    const st=isOn?'<span class="badge ok">متصل</span>':'<span class="badge">غير متصل</span>';
    const btn=m.role==='manager'?'<span class="role">مدير</span>':`<button data-mid="${esc(m.id)}" data-on="${m.active?0:1}" style="min-height:34px;font-size:13px;${m.active?'color:var(--out)':''}">${m.active?'إيقاف':'تفعيل'}</button>`;
    return`<div class="mem${m.active?'':' off'}"><div class="mh"><span class="av${isOn?' on':''}">${esc(ini(m.name))}</span><span><div class="t">${esc(n)}</div>
      <div class="m">${m.last_in?'دخل '+dt(m.last_in)+'<span class="num">'+hm(m.last_in)+'</span>':'ما دخل بعد'}${m.last_out?' · خرج <span class="num">'+hm(m.last_out)+'</span>':''}${m.active?'':' · موقوف'}</div></span>
      <span class="sp">${m.active?st:''}${btn}</span></div>
      ${+m.n?`<div class="ug"><span class="h">${m.n} حركة</span><span class="h a">دخول</span><span class="h a">خروج</span><span>دولار $</span><span class="a num cin">${fmt(m.usd_in)}</span><span class="a num cout">${fmt(m.usd_out)}</span><span>دينار د.ع</span><span class="a num cin">${fmt(m.iqd_in)}</span><span class="a num cout">${fmt(m.iqd_out)}</span></div>`:''}</div>`}).join(''):'<div class="empty">ماكو أعضاء بعد</div>';
}
$('mems').addEventListener('click',async e=>{const b=e.target.closest('button[data-mid]');if(!b)return;const on=b.dataset.on==='1';
  if(!on&&!await ask('إيقاف الموظف؟','ما يگدر يدخل للتطبيق بعد، وحركاته تبقى محفوظة.','إيقاف'))return;
  try{await rpc('set_active',{mid:b.dataset.mid,on_:on});loadTeam()}catch(er){fail(er)}});
async function shareQr(){if(!teamData)return;const link=inviteLink(teamData.invite);
  try{const q=qrcode(0,'M');q.addData(link);q.make();const n=q.getModuleCount(),cs=12,pad=48,W=n*cs+pad*2,H=W+110;
    const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,W,H);x.fillStyle='#14234b';
    for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))x.fillRect(pad+k*cs,pad+r*cs,cs,cs);
    x.textAlign='center';x.direction='rtl';x.font='bold 30px "IBM Plex Sans Arabic",Tahoma';x.fillText('صندوق اليوم · امسح وادخل',W/2,W+20);x.direction='ltr';x.font='bold 44px "IBM Plex Sans Arabic",Tahoma';x.fillText(fmtCode(teamData.invite),W/2,W+72);
    const blob=await new Promise(r=>c.toBlob(r,'image/png'));const f=new File([blob],'باركود-صندوق-اليوم.png',{type:'image/png'});
    if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'باركود صندوق اليوم'});return}
    await navigator.share({title:'صندوق اليوم',text:'ادخل لصندوق اليوم من هذا الرابط، أو اكتب كود الفريق: '+fmtCode(teamData.invite),url:link})}catch(e){if(e&&e.name!=='AbortError'){copyLink()}}}
async function copyLink(){if(!teamData)return;try{await navigator.clipboard.writeText('صندوق اليوم\nالرابط: '+inviteLink(teamData.invite)+'\nكود الفريق: '+fmtCode(teamData.invite));toast('انسخ الرابط والكود')}catch(e){toast('ما گدرت أنسخ')}}
$('qrShare').onclick=shareQr;$('qrCopy').onclick=copyLink;
$('qrNew').onclick=async()=>{if(!await ask('باركود جديد؟','الباركود والكود القدام يبطلون، واللي دخلوا قبل يبقون داخلين.','سوّي جديد'))return;try{await rpc('new_invite');loadTeam();toast('انعمل باركود جديد')}catch(e){fail(e)}};
function openPass(first){$('p0').value=first?'1998':'';$('p1').value='';$('pErr').textContent='';$('pNote').hidden=!first;$('pNo').textContent=first?'بعدين':'إلغاء';$('pdlg').showModal();setTimeout(()=>$(first?'p1':'p0').focus(),50)}
$('chPass').onclick=()=>openPass(false);$('keyBtn').onclick=()=>openPass(false);
$('pNo').onclick=()=>$('pdlg').close();
$('pOk').onclick=async()=>{const a=toEn($('p0').value),b=toEn($('p1').value);if(b.length<4){$('pErr').textContent='الرمز الجديد لازم 4 أحرف أو أكثر';return}if(b==='1998'){$('pErr').textContent='اختار رمز غير 1998';return}
  try{await rpc('change_pass',{oldp:a,newp:b});$('pdlg').close();toast('تغيّر الرمز')}catch(e){$('pErr').textContent=String(e.message).includes('BADLOGIN')?'الرمز الحالي غلط':'ما انحفظ'}};
$('logout1').onclick=async()=>{if(await ask('تسجيل خروج؟','تحتاج اسمك ورمزك حتى ترجع تدخل.','خروج'))logout()};

/* ---------- log ---------- */
function logText(l){const x=l.data||{},c=CUR[x.cur]||{s:''},a=x.amt!=null?fmt(x.amt)+' '+c.s:'',on=x.d?' · يوم '+dmy(x.d):'';
  switch(l.act){
    case'add':return[x.dir==='in'?'+':'−',x.dir==='in'?'add':'del',`${x.dir==='in'?'دخول':'خروج'} ${a} · ${x.name}${on}`];
    case'edit':return['✎','edit',`تعديل ${x.name}: ${fmt(x.from)} ← ${fmt(x.amt)} ${c.s}${on}`];
    case'del':return['×','del',`حذف ${x.dir==='in'?'دخول':'خروج'} ${a} · ${x.name}${on}`];
    case'reset':return['↺','reset',`تصفير يوم ${dmy(x.d)} (${x.count} حركة)`];
    case'restore':return['↻','restore',`استرجاع يوم ${dmy(x.d)} (${x.count} حركة)`];
    case'carry':return['→','carry',`ترحيل رصيد ${dmy(x.d)} إلى ${dmy(x.to)}`];
    case'open':return['↗','open','فتح التطبيق (دخول)'];
    case'close':return['↙','close','سكّر التطبيق (خروج)'];
    case'join':return['+','join',`انضم للفريق: ${x.name}`];
    case'kick':return['⊘','kick',`إيقاف ${x.name}`];
    case'enable':return['✓','join',`تفعيل ${x.name}`];
    case'invite':return['▦','edit','باركود جديد للفريق'];
    default:return['•','edit',l.act]}}
async function loadLog(){if(!isMgr())return;try{logs=await rpc('get_log',{day:date})||[];renderLog()}catch(e){fail(e)}}
function renderLog(){if(view!=='log')return;if(!logs.length){$('logl').innerHTML='<div class="empty">ماكو عمليات بيوم '+dayN(date)+' '+dmy(date)+'</div>';return}
  const cnt=a=>logs.filter(l=>l.act===a).length;
  $('logl').innerHTML=`<div class="lday">${dayN(date)} ${dmy(date)} · ${cnt('add')} إضافة · ${cnt('edit')} تعديل · ${cnt('del')} حذف · ${cnt('open')} دخول · ${cnt('close')} خروج</div>`+logs.map(l=>{const[ic,k,t]=logText(l),w=l.by===S.id?'أنت':(l.who||'');
    const h='';
    const btn=l.act==='reset'&&!l.restored?`<button data-aid="${esc(l.data.aid)}">استرجاع</button>`:'';
    return h+`<div class="lgi"><span class="ic ${k}">${ic}</span><span><div class="t">${esc(t)}</div><div class="m">${esc(w)} · <span class="num">${hm(l.ts)}</span></div></span>${btn}</div>`}).join('')}
$('logl').addEventListener('click',async e=>{const b=e.target.closest('button[data-aid]');if(!b)return;b.disabled=true;
  try{const d=await rpc('restore_day',{aid:b.dataset.aid});toast('انسترجع يوم '+dmy(d));notify(d);showView('day');setDate(d)}catch(er){fail(er);b.disabled=false}});

function showView(v){if(v!=='day'&&!isMgr())v='day';view=v;$('vDay').hidden=v!=='day';$('vLog').hidden=v!=='log';$('vTeam').hidden=v!=='team';
  $('datebar').style.visibility='';document.querySelector('.bar').hidden=v!=='day';
  $('tDay').classList.toggle('on',v==='day');$('tLog').classList.toggle('on',v==='log');$('tTeam').classList.toggle('on',v==='team');
  if(v==='team')loadTeam();if(v==='log')loadLog();scrollTo(0,0)}

/* ---------- realtime ---------- */
let chOk=false;
function connect(){
  if(ch)sb.removeChannel(ch);chOk=false;
  ch=sb.channel('sq-'+S.channel,{config:{broadcast:{self:false},presence:{key:S.id}}});
  ch.on('broadcast',{event:'chg'},({payload})=>{if(!payload||payload.d===date)loadDay(true);if(view==='team')loadTeam();if(view==='log')loadLog()});
  ch.on('presence',{event:'sync'},()=>{const st=ch.presenceState();online=Object.values(st).flat().map(p=>({id:p.id,name:p.name})).filter(p=>p.id);renderTeam()});
  ch.subscribe(async s=>{if(s==='SUBSCRIBED'){chOk=true;live('متصل · مباشر',true);try{await ch.track({id:S.id,name:S.name})}catch(e){}}else if(s==='CHANNEL_ERROR'||s==='TIMED_OUT'){chOk=false;live('متصل · تحديث كل 20 ثانية',true)}});
}
setInterval(()=>{if(S&&!document.hidden&&!$('vApp').hidden){loadDay(true);if(view==='team')loadTeam()}},20000);
let lastMark='';
function mark(st){if(!S||st===lastMark)return;lastMark=st;sb.rpc('mark',{tok:S.token,st}).then(()=>{},()=>{})}
document.addEventListener('visibilitychange',()=>{if(!S)return;mark(document.hidden?'out':'in');if(!document.hidden)loadDay(true)});
addEventListener('pagehide',()=>mark('out'));

/* ---------- PDF (paper layout) ---------- */
function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
function buildPages(){
  const U=docs.filter(x=>x.cur==='usd'),I=docs.filter(x=>x.cur==='iqd'),rows=Math.max(U.length,I.length,1);
  const fu=x=>x?`<span class="am ${x.dir==='in'?'bl':'rd'}"><i>$</i><span>${fmt(x.amt)}</span></span>`:'',fi=x=>x?`<span class="am ${x.dir==='in'?'bl':'rd'}"><i>د.ع.</i><span>${fmt(x.amt)}</span></span>`:'';
  const head=`<div class="ph"><span class="pd">اليوم\\${dayN(date)}</span><span class="pt num">${dmy(date)}</span><span></span></div>`;
  const th=`<thead><tr><th style="width:17%">الاسم</th><th style="width:16.5%">دخول دولار</th><th style="width:16.5%">خروج دولار</th><th class="sep" style="width:17%">الاسم</th><th style="width:16.5%">دخول دينار</th><th style="width:16.5%">خروج دينار</th></tr></thead>`;
  const ROW=22,TOP=26+58+28,BOT=34,H=1123,SUMH=6*32+16;
  const pages=[];let i=0;
  while(i<rows||!pages.length){
    const cap=Math.floor((H-TOP-BOT)/ROW);let body='';const start=i;
    for(;i<rows&&i-start<cap;i++){const u=U[i],q=I[i];
      body+=`<tr><td class="n">${u?esc(u.name):''}</td><td class="x">${u&&u.dir==='in'?fu(u):''}</td><td class="x">${u&&u.dir==='out'?fu(u):''}</td>`+
        `<td class="n sep">${q?esc(q.name):''}</td><td class="x">${q&&q.dir==='in'?fi(q):''}</td><td class="x rd">${q&&q.dir==='out'?fi(q):''}</td></tr>`}
    const used=TOP+(i-start)*ROW;
    let fits=false;
    if(i>=rows){fits=used+SUMH+BOT<=H;const spare=Math.max(0,Math.min(6,Math.floor((H-BOT-used-(fits?SUMH:0))/ROW)));for(let k=0;k<spare;k++)body+='<tr><td></td><td></td><td></td><td class="sep"></td><td></td><td></td></tr>'}
    pages.push({html:head+`<table>${th}<tbody>${body}</tbody></table>`,fits});
    if(i>=rows)break;
  }
  const u=totals('usd'),q=totals('iqd');
  const sum=`<table class="sum"><tr class="b"><td class="l">مجموع دخول دولار</td><td class="v num">$ ${fmt(u.i)}</td></tr><tr class="r"><td class="l">مجموع خروج دولار</td><td class="v num">$ ${fmt(u.o)}</td></tr><tr class="w"><td class="l">صافي الدولار</td><td class="v num">$ ${fmt(u.n)}</td></tr>`+
    `<tr class="b"><td class="l">مجموع دخول الدينار</td><td class="v num">د.ع. ${fmt(q.i)}</td></tr><tr class="r"><td class="l">مجموع خروج الدينار</td><td class="v num">د.ع. ${fmt(q.o)}</td></tr><tr class="w"><td class="l">صافي الدينار</td><td class="v num">د.ع. ${fmt(q.n)}</td></tr></table>`;
  const lastP=pages[pages.length-1];
  if(lastP.fits)lastP.html+=sum;else pages.push({html:head+sum});
  return pages.map((p,k)=>`<div class="pg">${p.html}<div class="pf"><span>صندوق اليوم</span><span>${pages.length>1?'صفحة '+(k+1)+' من '+pages.length:''}</span></div></div>`);
}
async function makePdf(){
  if(busy)return;if(!docs.length)return toast('ماكو حركات بهذا اليوم');
  busy=true;const b=$('bPdf'),lbl=b.querySelector('span'),old=lbl.textContent;lbl.textContent='جارِ التجهيز…';b.disabled=true;
  try{
    if(!window.jspdf)await loadScript('lib/jspdf.umd.min.js');
    if(!window.html2canvas)await loadScript('lib/html2canvas.min.js');
    await document.fonts.ready;
    const root=$('pdfroot');root.innerHTML=buildPages().join('');
    const pdf=new window.jspdf.jsPDF({unit:'mm',format:'a4',compress:true});const els=root.querySelectorAll('.pg');
    for(let k=0;k<els.length;k++){lbl.textContent='صفحة '+(k+1)+'/'+els.length;
      const cv=await window.html2canvas(els[k],{scale:3,backgroundColor:'#ffffff',logging:false,scrollX:0,scrollY:0});
      if(k)pdf.addPage();pdf.addImage(cv.toDataURL('image/jpeg',0.95),'JPEG',0,0,210,297,undefined,'FAST')}
    root.innerHTML='';
    const blob=pdf.output('blob'),fname=`صندوق-${dayN(date)}-${date}.pdf`,file=new File([blob],fname,{type:'application/pdf'});
    lbl.textContent=old;b.disabled=false;busy=false;
    if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:'صندوق '+dayN(date)+' '+dmy(date)})}catch(e){}return}
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fname;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  }catch(e){toast('ما گدرت أسوي الـ PDF، تأكد من الإنترنت')}
  lbl.textContent=old;b.disabled=false;busy=false;
}
window.__buildPages=buildPages;

/* ---------- install ---------- */
function iosGuide(){ask('خطوة أخيرة: ثبّت التطبيق','من Safari اضغط زر المشاركة ⬆️ بالأسفل، انزل واختار «إضافة إلى الشاشة الرئيسية»، ثم «إضافة». بعدها افتحه من الأيقونة وراح تدخل تلقائياً.','تمام',true)}
let deferred=null;const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent);
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;if(!standalone)$('inst').hidden=false});
if(isIOS&&!standalone)$('inst').hidden=false;
$('instBtn').onclick=async()=>{if(deferred){deferred.prompt();await deferred.userChoice;deferred=null;$('inst').hidden=true}
  else if(isIOS)toast('من Safari: اضغط زر المشاركة ⬆️ ثم "إضافة إلى الشاشة الرئيسية"');else toast('من قائمة المتصفح ⋮ اختار "تثبيت التطبيق"')};
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});

/* ---------- wiring ---------- */
$('bIn').onclick=()=>add('in');$('bOut').onclick=()=>add('out');
$('addf').addEventListener('submit',e=>e.preventDefault());
$('nm').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('am').focus()}});
$('am').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add('in')}});
document.querySelectorAll('[data-c]').forEach(b=>b.addEventListener('click',()=>{cur=b.dataset.c;try{localStorage.setItem('sandooq.cur',cur)}catch(e){}render()}));
$('prev').onclick=()=>setDate(shift(date,-1));$('next').onclick=()=>setDate(shift(date,1));
$('date').addEventListener('change',()=>{if($('date').value)setDate($('date').value)});
$('q').addEventListener('input',render);
$('led').addEventListener('click',e=>{const c=e.target.closest('td[data-id]');if(c)openEdit(c.dataset.id)});
$('chips').addEventListener('click',e=>{const b=e.target.closest('button[data-u]');if(!b)return;filterBy=b.dataset.u==='*'?null:b.dataset.u;render()});
$('bCopy').onclick=copySum;$('bPdf').onclick=makePdf;$('bReset').onclick=resetDay;
$('tDay').onclick=()=>showView('day');$('tTeam').onclick=()=>showView('team');$('tLog').onclick=()=>showView('log');

async function start(){
  $('vAuth').hidden=true;$('vApp').hidden=false;document.body.classList.toggle('mgr',isMgr());
  $('meName').textContent='· '+S.name;showView('day');render();loadDay();connect();lastMark='';mark('in');
  try{(await rpc('recent_names')||[]).forEach(n=>names.add(n));renderNames()}catch(e){}
}
(async()=>{
  const hs=location.hash.match(/s=([0-9a-f-]{36})/i);
  if(hs&&(!S||S.token!==hs[1]))S={token:hs[1],id:'',name:'',role:'user',channel:''};
  const m=location.hash.match(/join=([0-9]{8})/);
  if(m&&!S){joinCode=m[1];showAuth(true);return}
  if(m)history.replaceState(null,'',location.pathname);keepInUrl();
  if(!S){showAuth(false);return}
  try{const s=await rpc('whoami');S={...S,...s};saveSession(S)}catch(e){if(!S||!S.id){if(S)logout(true);return}}
  start();
})();
}
