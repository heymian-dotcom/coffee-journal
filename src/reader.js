// One-way inbox. Only sealed entries and a non-exportable device key are persisted.
(() => {
 if(!hosted)return;
 const channel='coffee-journal:'+new URL('./',location.href).pathname;
 const ec={name:'ECDH',namedCurve:'P-256'};
 const tag=new TextEncoder().encode('coffee-journal-v1');
 const decoder=new TextDecoder('utf-8',{fatal:true});
 const from64=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),ch=>ch.charCodeAt(0));
 const to64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 const refresh=$('#sync-check'), device=$('#device');
 let session=null, activeStore, status='', busy=false, serial=0, lastTry=0, durable=true;
 const localMode=()=>new URL(location.href).searchParams.get('view')==='local';
 const takeCode=()=>{
   const fragment=new URLSearchParams(location.hash.slice(1));
   if(!fragment.has('connect'))return null;
   const code=fragment.get('connect');
   history.replaceState(null,'',location.pathname);
   return code;
 };
 let activation=takeCode();
 function connecting(show){
   $('#connecting').hidden=!show;
   document.body.classList.toggle('connecting',show);
 }
 // Keep the reader key out of localStorage and out of application exports.
 function getStore(){
   if(activeStore)return activeStore;
   activeStore=new Promise((resolve,reject)=>{
     const req=indexedDB.open(channel,1);
     req.onupgradeneeded=()=>req.result.createObjectStore('reader');
     req.onerror=req.onblocked=()=>reject(new Error('storage'));
     req.onsuccess=()=>resolve(req.result)
   });
   return activeStore
 }
 async function storage(mode,value=null){
   const database=await getStore();
   return new Promise((resolve,reject)=>{
     const t=database.transaction('reader',mode==='get'?'readonly':'readwrite');
     const obj=t.objectStore('reader');
     const req=obj.get('pair');
     let data=null;
     req.onsuccess=()=>{
       data=req.result;
       if(mode==='remove')obj.delete('pair');
       if(mode==='put'||(mode==='update'&&data?.id===value.id)){
         if(data?.feed?.entries?.length>value.feed.entries.length)return;
         try{obj.put(value,'pair');data=value}catch{t.abort()}
       }
     };
     t.onabort=t.onerror=()=>reject(new Error('storage'));
     t.oncomplete=()=>resolve(data)
   })
 }
 async function getFeed(){
   const controller=new AbortController();
   const timeout=setTimeout(()=>controller.abort(),12000);
   try{
     const url=new URL('./journal.enc.json',location.href);
     url.searchParams.set('check',Math.floor(Date.now()/30000));
     const res=await fetch(url,{signal:controller.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
     if(!res.ok)throw Error('network');
     const feed=await res.json();
     if(feed.version!==1||!Array.isArray(feed.entries)||!feed.entries.length||feed.recipient?.d)throw Error('invalid');
     return feed
   }finally{clearTimeout(timeout)}
 }
 async function openKey(code,feed){
   if(!/^[A-Za-z0-9_-]{22}$/.test(code)||to64(from64(code))!==code)throw Error('invalid');
   const pass=await crypto.subtle.importKey('raw',from64(code),'AES-GCM',false,['decrypt']);
   const scalar=await crypto.subtle.decrypt({name:'AES-GCM',iv:from64(feed.unlock.iv)},pass,from64(feed.unlock.box));
   return crypto.subtle.importKey('jwk',{...feed.recipient,d:to64(scalar)},ec,false,['deriveBits'])
 }
 async function readEntry(key,entry){
   const epk=await crypto.subtle.importKey('jwk',entry.epk,ec,false,[]);
   const bits=await crypto.subtle.deriveBits({name:'ECDH',public:epk},key,256);
   const base=await crypto.subtle.importKey('raw',bits,'HKDF',false,['deriveKey']);
   const aes=await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:from64(entry.salt),info:tag},base,
     {name:'AES-GCM',length:256},false,['decrypt']);
   const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:from64(entry.iv)},aes,from64(entry.box));
   return JSON.parse(decoder.decode(raw))
 }
 async function readAll(key,feed){
   const records=new Map();
   // Apply new editions to the original record number. Most recent first in the file.
   for(const entry of [...feed.entries].reverse()){
     const r=await readEntry(key,entry);
     if(isExample(r))throw Error('invalid');
     r.no=records.get(r.id)?.no||records.size+1;
     records.set(r.id,r)
   }
   const snapshot={version:1,next:records.size+1,records:[...records.values()].reverse()};
   if(!records.size||!valid(snapshot))throw Error('invalid');
   return snapshot
 }
 function updateStatus(text=status){
   status=text;
   const label=durable?text:'只限今次使用，裝置未能保存連接';
   for(const node of document.querySelectorAll('#sync-state,#device-state'))node.textContent=label;
   refresh.disabled=busy
 }
 function stamp(){
   const dt=new Date(session.checked);
   return dt.toLocaleDateString('zh-HK',{month:'numeric',day:'numeric'})+' '+dt.toLocaleTimeString('zh-HK',{hour:'2-digit',minute:'2-digit',hour12:false})
 }
 function present(snapshot){
   const initial=!reviewing;
   const latest=initial||current===db.records[0]?.id;
   if(initial){
     if(dlg.open)dlg.close();
     q=filter='';exact=null;pair=[];
     reviewing=true;
     document.body.classList.add('reviewing');
     $('#warning').hidden=true
   }
   db=snapshot;
   if(!byId(current)||(latest&&(!dlg.open||initial)))current=db.records[0].id;
   if(initial||!dlg.open)render(initial?'note':view,initial);
   else dlg.addEventListener('close',()=>{if(reviewing)render(view,false)},{once:true});
   connecting(false)
 }
 async function sync(manual=false){
   if(!session||busy||!reviewing||(!manual&&Date.now()-lastTry<4000))return;
   const ticket=serial;
   busy=true;lastTry=Date.now();updateStatus('正在同步…');
   try{
     const feed=await getFeed();
     if(ticket!==serial)return;
     // A stale edge response must never roll the device back.
     const old=session.feed.entries;
     const offset=feed.entries.length-old.length;
     if(offset<0||JSON.stringify(session.feed.recipient)!==JSON.stringify(feed.recipient)||
       JSON.stringify(session.feed.unlock)!==JSON.stringify(feed.unlock)||
       JSON.stringify(old)!==JSON.stringify(feed.entries.slice(offset)))throw Error('rollback');
     const changed=feed.entries.length>old.length;
     const snapshot=changed?await readAll(session.key,feed):null;
     if(ticket!==serial)return;
     const next={...session,feed:changed?feed:session.feed,checked:Date.now()};
     if(durable){
       const saved=await storage('update',next);
       if(saved?.id!==next.id){location.reload();return}
       if(saved.feed.entries.length>next.feed.entries.length){
         const newer=await readAll(saved.key,saved.feed);
         if(ticket!==serial)return;
         session=saved;present(newer);updateStatus('已同步 · '+stamp());return
       }
     }
     if(ticket!==serial)return;
     session=next;
     if(snapshot)present(snapshot);
     updateStatus('已同步 · '+stamp());
     if(manual||changed)toast(changed?'手記已更新':'已經係最新版本。')
   }catch{
     if(ticket!==serial)return;
     updateStatus((navigator.onLine?'未能更新':'離線')+' · '+stamp());
     if(manual)toast('暫時顯示上次同步嘅手記。')
   }finally{busy=false;updateStatus()}
 }
 function connectDialog(message=''){
   modal('連接私人手記',`<form id="pair-form" class="modbody">
    <p class="hint">只喺自己裝置連接。之後打開 App 就會自動讀取最新手記，唔需要逐杯匯入。</p>
    <label for="access">專屬連結或連接碼</label>
    <input id="access" type="password" required autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="貼上連結或連接碼">
    <p id="pair-error" role="alert" class="error">${txt(message)}</p>
    <button type="submit" class="primary">連接手記</button>
    <p class="hint">持有連結或連接碼嘅人都可以睇到私人手記。請勿轉發或者喺共用裝置連接。</p>
   </form>`,'connect-dialog');
   $('#pair-form').onsubmit=e=>{
     e.preventDefault();
     const raw=$('#access').value.trim();
     let code=raw;
     if(raw.includes('#'))code=new URLSearchParams(raw.slice(raw.indexOf('#')+1)).get('connect')||'';
     $('#access').value='';$('#pair-form button').disabled=true;
     $('#pair-error').textContent='正在連接…';
     pairDevice(code,e.currentTarget)
   }
 }
 async function pairDevice(code,form=null){
   const ticket=++serial;
   let feed;
   try{
     feed=await getFeed();
     const secret=await openKey(code,feed);
     const snapshot=await readAll(secret,feed);
     if(ticket!==serial||(form&&!form.isConnected))return;
     const next={id:uid(),key:secret,feed,checked:Date.now()};
     let saved;
     try{saved=await storage('put',next);durable=true}catch{durable=false}
     if(saved?.id&&saved.id!==next.id){location.reload();return}
     if(ticket!==serial)return;
     history.replaceState(null,'',location.pathname);
     session=next;
     if(dlg.open)dlg.close();
     present(snapshot);
     updateStatus('已同步 · '+stamp());
     toast(durable?'已連接私人手記。':'已開啟，呢部裝置未能記住連接。')
   }catch{
     if(ticket!==serial)return;
     connecting(false);
     if(!form||form.isConnected)connectDialog(feed?'未能解鎖。請重新複製完整連結或連接碼。':'未能取得手記。請連線後再試。')
   }
 }
 function settings(){
   modal('私人手記',`<div class="modbody reader-details">
    <h3>已連接 · ${db.records.length} 杯</h3><p id="device-state"></p>
    <p>喺品嚐對話完成紀錄後，App 會喺開啟或回到畫面時檢查更新。離線可以睇上次同步嘅內容。</p>
    <p>呢部裝置已經解鎖，其他使用呢個瀏覽器嘅人都可能睇到。連結同連接碼可以重用，請自行保管。</p>
    <button id="local-view" class="outline">切換到本機手記</button>
    <p class="hint">本機手記同私人回顧分開儲存。切換後可以撳「返回私人手記」再睇。</p>
    <button class="danger" id="unpair">解除呢部裝置嘅連接</button>
    <p class="error" id="forget-error" role="alert"></p></div>`);
   updateStatus();
   const localButton=$('#local-view');
   if(!durable){
     localButton.hidden=true;
     localButton.nextElementSibling.textContent='請自行保存專屬連結。關閉呢個畫面後可能需要重新連接。'
   }
   localButton.onclick=()=>location.replace(location.pathname+'?view=local');
   $('#unpair').onclick=async()=>{
     if(!confirm('清除呢部裝置嘅解鎖資料同離線副本？如要重新連接，需要原本嘅專屬連結或連接碼。'))return;
     serial++;
     try{
       if(durable)await storage('remove');
       try{localStorage.setItem(channel+'-reset',uid())}catch{}
       session=null;page.replaceChildren();dlg.close();location.replace(location.pathname)
     }catch{$('#forget-error').textContent='未能解除連接，請重試。'}
   }
 }
 async function start(){
   connecting(true);
   if(activation!==null){const first=activation;activation=null;await pairDevice(first);return}
   let paired;
   try{paired=await storage('get')}catch{}
   if(paired&&localMode()){
     const showReturn=()=>{for(const button of document.querySelectorAll('.pair-entry'))button.textContent='返回私人手記'};
     document.addEventListener('journal:rendered',showReturn);
     showReturn();
     connecting(false);return
   }
   if(paired){
     try{
       const snapshot=await readAll(paired.key,paired.feed);
       session=paired;
       present(snapshot);
       updateStatus('上次同步 · '+stamp());
       sync();return
     }catch{connectDialog('未能解鎖上次嘅副本。請重新連接。')}
   }
   connecting(false)
 }
 document.querySelector('footer .pair-entry').hidden=false;
 refresh.innerHTML=icon('sync')+'同步';device.innerHTML=icon('lock',16)+'私人手記';
 refresh.onclick=()=>sync(true);device.onclick=settings;
 document.addEventListener('journal:rendered',()=>updateStatus());
 document.addEventListener('click',e=>{
   if(!reviewing&&e.target.closest('[data-act=pair]')){
     if(localMode() && e.target.closest('[data-act=pair]').textContent.includes('返回'))location.replace(location.pathname);
     else connectDialog()
   }
 });
 window.addEventListener('hashchange',()=>{
   const code=takeCode();
   if(code!==null&&!editing)pairDevice(code)
 });
 window.addEventListener('storage',e=>{if(e.key===channel+'-reset'||e.key===null)location.reload()});
 window.addEventListener('online',()=>sync(true));
 window.addEventListener('offline',()=>{if(session)updateStatus('離線 · '+stamp())});
 window.addEventListener('pageshow',e=>{if(e.persisted)sync()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
 start()
})();
