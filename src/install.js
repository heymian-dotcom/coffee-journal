// Installation is user-initiated. Safari uses its native Share menu.
(() => {
 const banner = $('#install-banner'), action=$('#install-help'), offline=$('#offline-indicator');
 const served = /^https?:$/.test(location.protocol) && window.isSecureContext && !document.documentElement.hasAttribute('data-offline-copy');
 if (!served) return;
 const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
   (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
 const android = /Android/.test(navigator.userAgent);
 const standalone = matchMedia('(display-mode: standalone)');
 const installed = () => standalone.matches || navigator.standalone === true;
 const hideKey=key+'-install-dismissed';
 let pending=null, dismissed=false, added=false;
 try { dismissed=localStorage.getItem(hideKey)==='yes' } catch {}
 let offlineText='正在準備離線使用…';
 function update(){
   const running=installed()||added;
   banner.hidden=running||dismissed;
   action.hidden=running;
   offline.hidden=!running;
   offline.textContent=offlineText;
   const note=$('#offline-msg');
   if(note)note.textContent=offlineText;
   const promptButton=$('#native-install');
   if (promptButton) promptButton.hidden=!pending;
 }
 function markOffline(msg){offlineText=msg;update()}
 window.addEventListener('beforeinstallprompt',event=>{
   event.preventDefault();pending=event;update()
 });
 window.addEventListener('appinstalled',()=>{
   added=true; pending=null; update();
   if(dlg.open&&$('#offline-msg'))dlg.close();
   toast('已加入品啡手記，之後可以用圖示開啟。')
 });
 standalone.addEventListener?.('change',update);
 $('#install-hide').onclick=()=>{
   dismissed=true;
   try{localStorage.setItem(hideKey,'yes')}catch{}
   update()
 };
 const steps={
  ios:['iPhone 或 iPad',['喺 Safari 開啟呢個網址，撳工具列嘅「分享」圖示。部分版本要先撳「⋯」。','向下捲動，揀「加入主畫面」。搵唔到可以撳「編輯動作」加入。','如有「以網頁 App 開啟」，請開啟佢，再撳「加入」。']],
  android:['Android',['喺 Chrome 打開呢個網址，再撳右上角「⋮」。','揀「安裝應用程式」或「加至主畫面」。','確認安裝，返主畫面撳「品啡手記」。']],
  desktop:['電腦',['喺 Chrome 或 Edge 開啟呢個網址，撳網址列嘅安裝圖示，確認安裝。','Mac 用 Safari 可以喺「檔案」揀「加入 Dock」。']]
 };
 function instructions(platform){
   const [label,items]=steps[platform];
   return '<details '+(platform===(apple?'ios':android?'android':'desktop')?'open':'')+'><summary>'+label+'</summary><ol>'+items.map(text=>'<li>'+text+'</li>').join('')+'</ol></details>'
 }
 async function install(){
   if(!pending){showHelp();return}
   const event=pending;pending=null;
   try{
     await event.prompt();
     const choice=await event.userChoice;
     if(choice.outcome==='accepted'){
       if (dlg.open&&$('#offline-msg'))dlg.close();
     }else showHelp();
   }catch{showHelp()}
   update()
 }
 function showHelp(){
   modal('加入主畫面',`<div class="modbody install-details">
     <div class="appbadge"><img src="./icons/icon-192.png" width="56" height="56" alt="">
     <div><h3>品啡手記</h3><p id="offline-msg" role="status"></p></div></div>
     <button id="native-install" type="button" class="primary" hidden>安裝應用程式</button>
     ${(apple?['ios','android','desktop']:android?['android','ios','desktop']:['desktop','ios','android']).map(instructions).join('')}
     <p class="hint">如果喺其他 App 入面睇緊，請先用 Safari 或 Chrome 開啟。安裝後，第一次由主畫面開啟時請保持連線，等離線版準備好。</p>
     <p class="hint">部分裝置會分開儲存瀏覽器同主畫面 App 嘅資料。私人手記如未顯示，請喺 App 撳「連接手記」，貼上專屬連結或連接碼。本機手記可以用 JSON 備份轉移。</p>
     ${btn('backup','備份與轉移','save','','outline')}</div>`,'install-dialog');
   $('#native-install').onclick=install;
   update()
 }
 action.onclick=showHelp;
 $('#install-start').onclick=()=>pending&&!apple?install():showHelp();
 update();
 if('serviceWorker' in navigator){
   navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
    .then(()=>navigator.serviceWorker.ready)
    .then(()=>markOffline('離線版已準備好'))
    .catch(()=>markOffline('離線版未能啟用，請保持連線並重新載入。'));
   setTimeout(()=>{if(offlineText.startsWith('正在'))markOffline('未確認離線狀態，請保持連線。')},16000)
 }else markOffline('呢個瀏覽器暫時未支援離線使用。')
})();
