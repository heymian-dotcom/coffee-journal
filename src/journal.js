const $=s=>document.querySelector(s), page=$('#page'), dlg=$('#popup'), seed=JSON.parse($('#seed').textContent);
const key='brew-journal-v1-'+seed.space, dict={name:'咖啡名稱或莊園',country:'產地',region:'產區',process:'處理法',variety:'品種',elevation:'海拔',producer:'生產者',roaster:'烘焙商',roast:'烘焙資料',brew:'沖煮方式及參數',date:'品嚐日期',logged:'建檔日期',card:'豆卡風味',condition:'品嚐狀態',tags:'我的風味標籤',initial:'第一啖',mid:'含喺口中',finish:'吞嚥後',minutes:'相隔時間（分鐘）',follow:'稍後觀察',acid:'酸質',sweet:'甜感',texture:'質感與厚薄',dry:'乾香',wet:'濕香',opinion:'個人感受',nextTry:'下次想試',round1:'熱飲觀察',round2:'溫飲觀察',round3:'近室溫觀察'};
const menus={note:'品嚐手記',library:'咖啡庫',trend:'風味分析',guide:'杯測練習'};
const fields=Object.keys(dict);
const txt=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const now=()=>{let d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const list=s=>[...new Set((s||'').split(/[,，、;；\n]+/).map(t=>t.trim()).filter(Boolean))];
const num=r=>String(r.no).padStart(3,'0');
const theDate=r=>(r.date||r.logged||'').replaceAll('-','.');
const showDate=r=>theDate(r)?theDate(r)+(r.date?' 品嚐':' 建檔'):'';
const isExample=r=>r?.id==='example-01';
function emptyExample(d){
 if(d.records.length===1 && isExample(d.records[0])){d.records=[];d.next=1}
}
const validDate=x=>!x||(/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x);
function valid(d){
 if(d?.version!==1||!Array.isArray(d.records)||!Number.isSafeInteger(d.next)||d.next<1)return false;
 let ids=new Set(),numbers=new Set();
 return d.records.every(r=>{
  if(!r||typeof r.id!=='string'||!(/^[a-z0-9-]{1,80}$/i.test(r.id))||ids.has(r.id)||numbers.has(r.no)||!Number.isSafeInteger(r.no)||r.no<1||r.no>=d.next||!fields.every(k=>typeof r[k]==='string')||!r.name.trim()||!validDate(r.date)||!validDate(r.logged)||!/^(?:\d{1,5})?$/.test(r.minutes))return false;
  ids.add(r.id);numbers.add(r.no);return true
 })
}
let reviewing=false;
const hosted=/^https?:$/.test(location.protocol) && window.isSecureContext && !document.documentElement.hasAttribute('data-offline-copy');
let db=seed, cached=null,canSave=true;
function warn(s){$('#warning').hidden=false;$('#warning').textContent=s;}
try{
 cached=localStorage.getItem(key);
 if(cached!==null){const d=JSON.parse(cached);if(!valid(d))throw Error('format');db=d}
 localStorage.setItem(key+'-probe','1');localStorage.removeItem(key+'-probe');
}catch(e){canSave=false;warn('瀏覽器未能讀寫本機資料。今次改動只會留喺分頁，請用「備份」下載完整手記。')}
let current=db.records[0]?.id, view='note', q='',filter='',exact=null,group='tags',pair=[],timer, playAt=0, editing=null;
const currentRecord=()=>db.records.find(r=>r.id===current)||db.records[0];
const byId=id=>db.records.find(r=>r.id===id);
const opts=(values,active)=>values.map(([v,l])=>`<option value="${txt(v)}"${v===active?' selected':''}>${txt(l)}</option>`).join('');
const btn=(action,label,ic='',extra='',cls='')=>`<button type="button" class="${cls}" data-act="${action}" ${extra}>${ic?icon(ic):''}${label}</button>`;
const pillList=(s,cls='')=>list(s).map(t=>`<span class="tag ${cls}">${txt(t)}</span>`).join('')||'<span class="muted">未記錄</span>';
const infoRow=(r,k,label='')=>`<div class="info"><dt>${label||dict[k]}</dt><dd>${r[k]?txt(r[k]):'<span class="muted">未記錄</span>'}</dd></div>`;
const title=(s,ic)=>`<h2>${ic?icon(ic,21):''}${s}</h2>`;
let tout;
function toast(s){clearTimeout(tout);$('#toast').textContent=s;$('#toast').classList.add('open');tout=setTimeout(()=>$('#toast').classList.remove('open'),3600)}
function commit(next,s){
 if(reviewing)return;
 if(!valid(next)){toast('資料格式有誤，請檢查日期同分鐘。');return false}
 if(canSave){
  try{
   if(localStorage.getItem(key)!==cached){alert('另一個分頁已更改資料。請先複製未儲存嘅文字，再重新載入。');return false}
   const raw=JSON.stringify(next);localStorage.setItem(key,raw);cached=raw;
  }catch(e){canSave=false;warn('本機儲存空間不足。請先下載完整手記備份。')}
 }
 db=next;toast(canSave?s:'只存於今次分頁，請立即下載備份。');return true
}
window.addEventListener('storage',e=>{if(!reviewing&&(e.key===key||e.key===null)&&e.newValue!==cached)warn('其他分頁已修改資料。請先複製未儲存嘅內容，再重新載入。')});
$('#share').innerHTML=icon('share')+'<span>分享</span>';
$('#backup').innerHTML=icon('save')+'<span>備份</span>';
$('#add').innerHTML=icon('plus')+'新增紀錄';
function render(next=view,reset=true){
 view=next;
 $('#nav').innerHTML=Object.entries(menus).map(([k,l])=>`<button data-go="${k}" ${view===k?'aria-current="page"':''}>${l}${k==='library'?'<b>'+db.records.length+'</b>':''}</button>`).join('');
 $('#storage').innerHTML=reviewing?icon('lock',16)+'私人回顧 · 連線時自動同步':icon('box',16)+(canSave?'紀錄只儲存喺呢個瀏覽器，轉裝置前請先備份。':'今次改動只留喺分頁，請先備份。');
 page.innerHTML=({note:notePage,library:libraryPage,trend:trendPage,guide:guidePage})[view]();
 if(view==='library'&&db.records.length)renderResults();
 if(view==='trend'&&db.records.length)renderStats();
 document.dispatchEvent(new Event('journal:rendered'));
 if(reset)window.scrollTo(0,0);
}
function blank(){return `<section class="empty">${drawing(2)}<h2>記低第一杯咖啡</h2><p>由第一啖嘅感覺開始，或者匯入之前嘅手記。</p>${btn('new','新增紀錄','plus','','primary')} ${btn('backup','匯入備份','upload')}</section>`}
function intro(num,head,sub){return `<div class="intro"><span class="kicker">${num}</span><h1>${head}</h1><p>${sub}</p></div>`}
function stages(r){
 return [['第一啖',r.initial],['含喺口中',r.mid],['吞嚥後',r.finish],[r.minutes?r.minutes+' 分鐘後':'稍後觀察',r.follow]]
}
function drawStage(r,i){if(i===0&&!/檸檬|柑橘|lemon/i.test(r.initial))return drawing(2);return drawing(i)}

function notePage(){
 const r=currentRecord();if(!r)return blank();
 current=r.id;
 let region=[r.country,r.region].filter(Boolean).join('  ·  ');
 const meta=[r.variety,r.process,r.elevation].filter(Boolean);
 let summary=`<div class="above"><div class="crumb"><button data-go="library">${icon('grid',16)} 咖啡庫</button>${icon('forward',15)}<span>手記 ${num(r)}</span></div>
 <div id="sync-state" class="reader-only" role="status"></div>
 <div class="actions local-actions">${hosted&&isExample(r)?btn('pair','連接手記','lock','','pair-entry'):''}${btn('print','列印','print','','hidephone')}${isExample(r)&&hosted?'':btn('repeat','再飲一次','repeat')}${btn('edit','編輯','edit','','outline')}</div></div>
 <section class="cover">${$('#mountains').innerHTML}
 <div class="covertxt"><div class="kicker">${icon('pin',16)} ${txt(region||'產地未記錄')}</div><h1>${txt(r.name)}</h1>
 ${meta.length?'<div class="meta">'+meta.map(txt).join('<i></i>')+'</div>':''}
 <div class="roaster">${r.roaster?icon('bean',17)+txt(r.roaster):''}<span>${isExample(r)?'示範資料':txt(showDate(r))}</span></div></div></section>`;
 let line=`<section class="panel timeline"><div class="row">${title('風味時間軸','flow')}${btn('play','重溫','play','','small')}</div>
 <div class="stages">${stages(r).map(([l,s],i)=>`<div class="stage">${drawStage(r,i)}<div><h3>${l}</h3><p>${s?txt(s):'<span class="muted">未記錄</span>'}</p></div></div>`).join('')}</div></section>`;
 let compare=`<section class="panel notes">${title('風味對照','leaf')}<div class="sub">我飲到</div><div class="tags">${pillList(r.tags)}</div><div class="sub">豆卡標示</div><div class="tags">${pillList(r.card,'cardtag')}</div>
 ${r.condition?'<div class="condition">'+icon('info',16)+'<span>'+txt(r.condition)+'</span></div>':''}</section>`;
 let personal=`<section class="panel personal">${title('感官筆記','journal')}<dl>${['acid','sweet','texture','dry','wet'].map(k=>infoRow(r,k)).join('')}</dl>
 ${r.opinion?'<div class="quote"><strong>個人感受</strong><p>'+txt(r.opinion)+'</p></div>':''}
 ${['round1','round2','round3'].some(k=>r[k])?'<h3>溫度變化</h3><dl>'+['round1','round2','round3'].map(k=>infoRow(r,k)).join('')+'</dl>':''}</section>`;
 let bean=`<section class="panel">${title('咖啡資料','bean')}<dl>${['country','region','producer','variety','process','elevation','roaster','roast','brew'].map(k=>infoRow(r,k,k==='brew'?'沖煮資料':'')).join('')}</dl></section>`;
 let tips=`<section class="panel coaching"><div class="row">${title('品嚐回顧','book')}<button data-go="guide">杯測練習 ${icon('arrow',17)}</button></div>

 <p><strong>下次想試</strong>　${txt(r.nextTry||'先唔睇豆卡，記低感覺，再分開寫自己鍾意嘅地方。')}</p></section>`;
 return summary+`<div class="layout">${line+compare+personal+bean+tips}</div>`
}
function libraryPage(){
 if(!db.records.length)return blank();
 const countries=[...new Set(db.records.map(r=>r.country).filter(Boolean))].sort();
 return intro('ARCHIVE','咖啡庫','每次品嚐獨立存檔。同一款豆再飲一次，可以保留前後兩份手記。')+
 `<section class="toolbar"><label class="search">${icon('search',20)}<input type="search" id="query" aria-label="搜尋手記" placeholder="搜尋咖啡、產地、烘焙商或味道" value="${txt(q)}"></label><select id="filter" aria-label="篩選產地">${opts([['','所有產地'],...countries.map(v=>[v,v])],filter)}</select></section><div id="results" aria-live="polite"></div>`;
}
function renderResults(){
 let rows=db.records.filter(r=>(!filter||r.country===filter)&&(exact?(exact==='tags'?list(r.tags).includes(q):r[exact]===q):q.trim().toLowerCase().split(/\s+/).every(t=>fields.map(k=>r[k]).join(' ').toLowerCase().includes(t))));
 $('#results').innerHTML=`<div class="row libCount">${rows.length} 筆紀錄 ${exact?' · '+dict[exact]+'相符':''} ${q||filter?btn('clear','清除篩選','x'):''}</div>`+(rows.map(r=>`<button data-act="open" data-id="${r.id}" class="libraryrow"><span class="idx">№ ${num(r)}</span><span class="nametag"><strong>${txt(r.name)}</strong>${txt([r.country,r.variety,r.process].filter(Boolean).join(' · '))}</span><span class="tags">${pillList(r.tags)}</span><span class="date">${showDate(r)}</span>${icon('forward')}</button>`).join('')||'<p>搵唔到符合條件嘅手記。</p>');
}
function trendPage(){
 if(!db.records.length)return blank();
 const choose=opts([['tags','我的風味'],['country','產地'],['process','處理法'],['variety','品種'],['roaster','烘焙商']],group);
 return intro('FLAVOUR ATLAS','風味分析','由自己寫低嘅標籤開始，睇吓邊啲味道成日出現。')+
 `<div class="statslayout"><section class="panel"><div class="row">${title('出現次數','chart')}<select aria-label="分析項目" id="group">${choose}</select></div><div id="hist"></div></section><section class="panel"><div class="row">${title('逐杯比較','compare')}</div><div id="comparison"></div></section></div>`
}
function renderStats(){
 const counts=new Map(),records=db.records;
 for(const r of records){
 let a=group==='tags'?list(r.tags):[r[group]].filter(Boolean);
 for(const t of a)counts.set(t,(counts.get(t)||0)+1)
 }
 let sorted=[...counts].sort((a,b)=>b[1]-a[1]);
 $('#hist').innerHTML='<p class="subtle">共 '+records.length+' 杯，橫條顯示有幾多杯提過呢一項。'+(group==='tags'?'每杯可以有多個標籤，豆卡風味唔計入去。':'')+'</p>'+
 (sorted.map(([s,n])=>`<button class="barrow" data-act="find" data-term="${txt(s)}" title="查閱相關手記"><span>${txt(s)}</span><span class="bar"><i style="width:${100*n/records.length}%"></i></span><b>${n} 杯</b></button>`).join('')||'<p>未有相關資料，編輯手記後就會顯示。</p>')+
 '<p class="subtle">'+(records.length===1?'目前只有一杯，未足以判斷長期喜好。':'點選橫條，查看相關紀錄。')+'</p>';
 if(!byId(pair[0]))pair[0]=currentRecord().id;
 if(!byId(pair[1])||pair[0]===pair[1])pair[1]=records.find(r=>r.id!==pair[0])?.id;
 const select=(i)=>`<select class="pair" data-i="${i}" aria-label="比較第 ${i+1} 杯">${opts(records.map(r=>[r.id,num(r)+' · '+r.name]),pair[i])}</select>`;
 let rs=pair.map(byId).filter(Boolean);
 $('#comparison').innerHTML=`<div class="chooses">${select(0)}${rs.length>1?select(1):btn('repeat','再飲一次','repeat','data-id="'+pair[0]+'"','outline')}</div>
 ${rs.length===1?'<p class="subtle">新增第二杯就可以並排比較。</p>':''}
 <table><thead><tr><th>手記</th>${rs.map(r=>`<th><button data-act="open" data-id="${r.id}">${txt(r.name)}${icon('forward',14)}</button></th>`).join('')}</tr></thead>
 <tbody>${['tags','acid','sweet','texture','finish','follow','opinion','condition'].map(k=>`<tr><th>${dict[k]}</th>${rs.map(r=>`<td>${k==='follow'&&r.minutes?r.minutes+' 分鐘後　':''}${txt(r[k]||'未記錄')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function guidePage(){
 const rows=[
 ['乾香與濕香','聞乾粉，再聞沖好嘅咖啡。','沖水前後聞到嘅氣味可以分開寫，聞唔清楚就留空。'],
 ['風味、酸質與甜感','用熟悉嘅食物形容味道。','先寫感覺，記低有幾強，最後先睇豆卡。'],
 ['口感','分辨厚薄同質感。','飲落輕定厚？口腔感覺順滑、粗糙，定係收乾？'],
 ['餘韻','記下吞嚥後剩低嘅感覺。','留意邊種味最遲消失，過一段時間嘅感覺可以另外記低。'],
 ['個人評價','回想最深刻嘅一刻。','先形容自己嘅感覺，然後講鍾意邊一點同原因。']
 ];
 return intro('TASTING PRACTICE','杯測練習','參考 SCA 咖啡價值評估（CVA），用一杯咖啡練習描述感官，再寫自己嘅評價。')+
 `<section class="panel guide"><div class="row">${title('由熱到涼，分三輪試','cup')}${btn('new','開始記錄','plus','','outline')}</div><div class="rounds">${[['熱｜啱入口','先收起豆卡，記低第一印象。每次飲差唔多份量。'],['暖｜再飲一啖','比較酸甜強弱、口感厚薄同質感有冇變。'],['涼｜近室溫','吞完留意剩低咩味，幾時開始淡。最後寫低自己鍾唔鍾意。']].map(([a,b],i)=>`<div><b>0${i+1}</b><h3>${a}</h3><p>${b}</p></div>`).join('')}</div></section>
 <section class="panel guide">${title('逐項練習','journal')}<p>正式杯測有統一嘅樣本準備、研磨、粉水比同沖煮條件，會評估乾香同濕香，亦建議隨冷卻至少試三輪。日常手記唔推算正式杯測分數。</p>
 <div class="review"><b>項目</b><b>觀察重點</b><b>下次做法</b></div>${rows.map(row=>{return '<div class="review">'+row.map(x=>'<span>'+x+'</span>').join('')+'</div>'}).join('')}
 <div class="links"><a target="_blank" rel="noopener noreferrer" href="https://sca.coffee/s/AW_SCA-102_Sample-Preparation_281024_Secured.pdf">SCA 102 樣本準備與品嚐方法 ↗</a><a target="_blank" rel="noopener noreferrer" href="https://sca.coffee/s/CVA-Cupping-Forms-Traditional-Chinese.pdf">SCA 繁體中文評估表 ↗</a></div></section>`
}
function modal(head,body,cls=''){
 if(!dlg.open)dlg.showModal();
 dlg.className=cls;
 dlg.innerHTML=`<div class="modhead"><h2 id="dialogtitle">${txt(head)}</h2>${btn('close','','x','aria-label="關閉"','roundbtn')}</div>${body}`;
 dlg.scrollTop=0;
}
function stageModal(){
 const r=currentRecord(), parts=stages(r), [l,s]=parts[playAt];
 modal('重溫 · '+r.name,`<div class="replay" aria-live="polite">${drawStage(r,playAt)}<div class="kicker">0${playAt+1} / 04</div><h2>${l}</h2><p>${txt(s||'未記錄')}</p></div><div class="modfoot">${btn('prev','上一段','back',playAt===0?'disabled':'')}${btn('auto',timer?'暫停':'播放',timer?'pause':'play','','outline')}${btn('next',playAt===3?'由頭睇':'下一段','forward')}</div>`,'slide');
}
function pause(){clearInterval(timer);timer=undefined}
function play(){
 pause();if(playAt===3)playAt=0;
 timer=setInterval(()=>{playAt++;if(playAt===3)pause();stageModal()},5500);stageModal();
}
dlg.addEventListener('close',()=>{pause();editing=null;dlg.innerHTML=''});
function askClose(){
 if(editing?.dirty&&!confirm('放棄今次未儲存嘅改動？'))return;
 dlg.close()
}
dlg.addEventListener('cancel',e=>{e.preventDefault();askClose()});
function editor(mode,src){
 if(reviewing)return;
 const isEdit=mode==='edit', repeat=mode==='repeat';
 const beans=['country','region','variety','process','producer','elevation','roaster','roast','card'];
 const r=isEdit?{...src}:Object.fromEntries(fields.map(k=>[k,'']));
 if(!isEdit){r.logged=now();r.date=now()}
 if(isEdit&&isExample(src)){r.logged=now();r.condition=''}
 if(repeat)for(const k of [...beans,'name'])r[k]=src[k];
 editing={isEdit,r,dirty:false};
 function input(k,type='text',placeholder='',cls=''){
  const attr=`name="${k}" placeholder="${txt(placeholder)}"`+(k==='name'?' required maxlength="180"':'')+(k==='minutes'?' min="0" max="99999" step="1"':'');
  return `<label class="${cls}">${dict[k]}${k==='name'?' *':''}${type==='area'?`<textarea rows="2" ${attr}>${txt(r[k])}</textarea>`:`<input type="${type}" ${attr} value="${txt(r[k])}">`}</label>`;
 }
 modal(isEdit?'編輯手記':repeat?'再飲一次':'新增紀錄',`<form id="entry"><div class="modbody">
 <p class="hint">${repeat?'已經帶入豆卡資料。今次嘅品嚐會另外存檔。':'只需填咖啡名稱。建議先寫自己嘅感覺，最後先睇豆卡。'}</p>
 <div class="formgrid">${input('name','text','可以先用樣本編號')}${input('date','date')}${input('condition','text','聞香狀態、其他影響','span2')}</div>
 <h3>風味時間軸</h3>
 <div class="formgrid">${input('initial','area','第一個印象係咩？')}${input('mid','area','口腔感覺有咩變化？')}${input('finish','area','吞完之後仲有咩味？')}${input('follow','area','之後有咩感覺？')}${input('minutes','number','稍後觀察相隔幾耐？')}${input('tags','text','每個標籤用頓號或逗號分開')}${input('opinion','area','鍾意邊部分？點解？')}${input('nextTry','area','重試時想留意咩？')}</div>
 <details><summary>感官筆記與三輪溫度變化</summary><div class="formgrid">${['dry','wet','acid','sweet','texture','round1','round2','round3'].map(k=>input(k,'area')).join('')}</div></details>
 <details><summary>咖啡資料與豆卡標示</summary><div class="formgrid">${beans.map(k=>input(k,'text',k==='card'?'每個風味用頓號或逗號分開':'',k==='card'?'span2':'')).join('')}${input('brew','area','','span2')}</div></details>
 </div><div class="modfoot">${isEdit?btn('delete','刪除','trash','','danger'):''}<span class="spacer"></span>${btn('close','取消')}<button type="submit" class="primary">${icon('check')}儲存手記</button></div></form>`,'editor');
 const form=$('#entry');form.oninput=e=>{editing.dirty=true;e.target.setCustomValidity('')};
 form.onsubmit=e=>{
  e.preventDefault();if(reviewing)return;const fd=new FormData(form);let row={...r};
  for(let k of fields)if(fd.has(k))row[k]=String(fd.get(k)).trim();
  if(!row.name){let n=form.elements.name;n.setCustomValidity('請填寫咖啡名稱或樣本編號');n.reportValidity();return}
  if(row.minutes)row.minutes=String(Number(row.minutes));
  row.tags=list(row.tags).join('、');row.card=list(row.card).join('、');
  let next=structuredClone(db);
  if(isEdit){if(isExample(row))row.id=uid();next.records=next.records.map(x=>x.id===src.id?row:x)}
  else{emptyExample(next);row.id=uid();row.no=next.next++;next.records.unshift(row)}
  if(commit(next,'已儲存手記 '+num(row))){current=row.id;q=filter='';exact=null;pair=[];dlg.close();render('note')}
 };
}
function download(name,content,mime){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:mime}));a.download=name;dlg.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function exportData(format){
 if(reviewing)return;
 let name='coffee-journal-'+now()+'.'+format;
 if(format==='json')return download(name,JSON.stringify(db,null,2),'application/json');
 if(format==='csv'){
  const csvcell=x=>{let s=String(x??'');return '"'+(/^[\s]*[+=@-]/.test(s)?"'":'')+s.replace(/"/g,'""')+'"'};
  let data=[['編號',...Object.values(dict)],...db.records.map(r=>[r.no,...fields.map(k=>r[k])])];
  return download(name,'\uFEFF'+data.map(row=>row.map(csvcell).join(',')).join('\r\n'),'text/csv;charset=utf-8')
 }
 const doc=document.documentElement.cloneNode(true);
 doc.setAttribute('data-offline-copy','');
 doc.querySelectorAll('link[rel="manifest"],link[rel="apple-touch-icon"],link[rel="icon"],#install-banner img').forEach(el=>el.remove());
 for(const id of ['install-banner','install-help','offline-indicator'])doc.querySelector('#'+id).hidden=true;
 doc.querySelectorAll('.pair-entry').forEach(el=>el.hidden=true);
 doc.querySelector('body').classList.remove('reviewing','connecting');
 for(const selector of ['#page','#popup','#toast','#warning','#nav','#storage'])doc.querySelector(selector).replaceChildren();
 doc.querySelector('#popup').removeAttribute('open');doc.querySelector('#warning').hidden=true;
 doc.querySelector('#seed').textContent=JSON.stringify({...db,space:uid()}).replace(/</g,'\\u003c');
 download(name,'<!doctype html>\n'+doc.outerHTML,'text/html;charset=utf-8');
}
function shareSheet(){
 if(reviewing)return;
 const r=currentRecord();
 const host=location.protocol==='https:'||location.protocol==='http:';
 const address=host?location.origin+location.pathname:'';
 const note=r?[r.name,[r.country,r.region,r.variety,r.process].filter(Boolean).join(' · '),r.tags,...stages(r).filter(a=>a[1]).map(a=>a.join('　'))].filter(Boolean).join('\n'):'';
 modal('分享',`<div class="modbody sharebox">
 ${host?'<h3>分享品啡手記網站</h3><p class="hint">網址本身唔包含你新增嘅紀錄。每位朋友可以喺自己裝置獨立使用。</p><input id="share-link" aria-label="手記網址" readonly value="'+txt(address)+'">'+btn('copy','複製網址','share','data-source="share-link"','primary'):'<p class="hint">離線版可以複製一杯嘅文字。請勿直接轉發包含成個資料庫嘅備份。</p>'}
 ${r?'<h3>分享呢一杯</h3><p class="hint">只會複製下面嘅文字。你可以先修改，唔影響原本手記。</p><textarea aria-label="分享前預覽" id="share-note" rows="7">'+txt(note)+'</textarea>'+btn('copy','複製品嚐筆記','journal','data-source="share-note"','outline'):''}
 <p id="share-status" class="share-status" role="status"></p></div>`);
}
async function copyShare(){
 const input=$('#'+this.dataset.source);
 const msg=$('#share-status');
 try{await navigator.clipboard.writeText(input.value);msg.textContent='已複製，可以貼俾朋友。'}
 catch{input.focus();input.select();msg.textContent='請複製已選取嘅文字。'}
}
function backup(){
 if(reviewing)return;
 modal('備份與轉移',`<div class="modbody backup"><p>現有 ${db.records.length} 筆手記。資料只存喺目前瀏覽器，轉裝置、移動檔案或清除瀏覽資料前，請先下載副本。</p>
 ${btn('html','下載完整手記','save','','primary')}<p>另存一個包含所有紀錄嘅 HTML 檔。用瀏覽器打開就可以繼續記，新舊副本各自獨立。</p>
 ${btn('json','匯出 JSON','save','','outline')}${btn('csv','匯出 CSV','save','','outline')}<p>JSON 方便匯入本手記。CSV 可以用試算表開啟，兩者都唔會自動同步。</p>
 <hr><h3>匯入 JSON 備份</h3><p>合併會保留現有資料，同一筆有改動會另存副本。還原會以備份取代現有資料。</p>
 <input id="file" aria-label="選取 JSON 備份" type="file" accept=".json,application/json"><div class="error" role="alert" id="filemsg"></div><div class="actions">${btn('merge','合併紀錄','upload','','outline')}${btn('restore','還原備份','repeat','','outline')}</div></div>`);
}
async function loadfile(replace){
 if(reviewing)return;
 const input=$('#file'),file=input.files[0],msg=$('#filemsg');
 if(!file){msg.textContent='請先選取 JSON 檔案。';return}
 try{
  const data=JSON.parse(await file.text());if(!valid(data))throw Error('format');
  if(reviewing||!input.isConnected)return;
  let next=structuredClone(db),count=0;
  if(replace){
   if(!confirm('確定以備份嘅 '+data.records.length+' 筆紀錄取代目前 '+db.records.length+' 筆紀錄？'))return;
   next.records=data.records;next.next=data.next;count=data.records.length
  }else{
   if(data.records.some(r=>!isExample(r)))emptyExample(next);
   const same=(a,b)=>fields.every(k=>a[k]===b[k]);
   for(const r of [...data.records].reverse()){
    if(isExample(r)&&next.records.length)continue;
    let old=next.records.find(x=>x.id===r.id);
    if(old&&next.records.some(x=>same(r,x)))continue;
    next.records.unshift({...r,id:old?uid():r.id,no:next.next++});count++
   }
  }
  if(commit(next,(replace?'已還原 ':'已新增 ')+count+' 筆手記')){current=db.records[0]?.id;pair=[];q=filter='';exact=null;dlg.close();render('library')}
 }catch(e){msg.textContent='讀取失敗。請用本手記匯出嘅 JSON 備份。'}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 const {go,act,id,term}=b.dataset;
 if(reviewing && ['new','edit','repeat','delete','backup','share','merge','restore','csv','json','html','copy','pair'].includes(act))return;
 if(go){q=filter='';exact=null;pair=[];render(go);return}
 switch(act){
 case 'new':case 'edit':case 'repeat':editor(act,byId(id)||currentRecord());break;
 case 'close':askClose();break;
 case 'print':window.print();break;
 case 'delete':{
  const r=editing.r;
  if(!confirm('確定刪除「'+r.name+'」呢次手記？刪除後無法復原。'))break;
  if(commit({...db,records:db.records.filter(x=>x.id!==r.id)},'手記已刪除')){dlg.close();pair=[];current=db.records[0]?.id;render('library')}
  break;
 }
 case 'backup':backup();break;
 case 'share':shareSheet();break;
 case 'copy':copyShare.call(b);break;
 case 'csv':case 'json':case 'html':exportData(act);break;
 case 'merge':case 'restore':loadfile(act==='restore');break;
 case 'clear':q=filter='';exact=null;render('library',false);break;
 case 'open':current=id;render('note');break;
 case 'find':q=term;exact=group;filter='';render('library');break;
 case 'play':playAt=0;play();break;
 case 'auto':if(timer){pause();stageModal()}else play();break;
 case 'prev':case 'next':pause();playAt=(playAt+(act==='next'?1:3))%4;stageModal();break;
 }
});
page.addEventListener('input',e=>{if(e.target.id==='query'){q=e.target.value;exact=null;renderResults()}});
page.addEventListener('change',e=>{
 const s=e.target;
 if(s.id==='filter'){filter=s.value;renderResults()}
 if(s.id==='group'){group=s.value;renderStats()}
 if(s.matches('.pair')){
  let i=Number(s.dataset.i);
  if(pair[1-i]===s.value)pair[1-i]=pair[i];pair[i]=s.value;renderStats()
 }
});
render();
