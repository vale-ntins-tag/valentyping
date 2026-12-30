/* Play block: a fixed window on 29 Dec 2026 (17:01-18:01 Europe/Berlin) plus a live block
 switch the admin page sets on the sync worker. Polls the worker so open tabs pick it up.
 Read-only: it never touches progress, settings or the lesson data.
 30 Dec 2026: remembers the last block, measures time against the server instead of the device
 clock, and does not keep playing when the block check itself cannot be reached. */
(function(){
 var START=Date.UTC(2026,11,29,16,1,0);
 var END=Date.UTC(2026,11,29,17,1,0);
 var FIXED_MSG="Anna ab mit zum Strand jetzt, müssen Foto Posen üben";
 var API="https://valentyping-sync.v-bargstaedt.workers.dev/block";
 var EVTS=['keydown','keypress','keyup','beforeinput','paste','input'];
 var K_BLOCK='vp.block.v3',K_SKEW='vp.clock.v3',K_SEEN='vp.block.seen.v3';
 var POLL_MS=10000,MAX_FAILS=4,SKEW_AGE=300000;
 var overlay=null,subEl=null,keyHandler=null,shownMsg=null,shownSub=null;
 var state=null,fails=0,online=true,skew=0,skewAt=0,seen=false;

 function read(k){try{return localStorage.getItem(k)}catch(e){return null}}
 function write(k,v){try{localStorage.setItem(k,v)}catch(e){}}
 function readJson(k){try{var v=localStorage.getItem(k);return v?JSON.parse(v):null}catch(e){return null}}
 function now(){return Date.now()+skew;}

 function stopKeys(e){e.preventDefault();e.stopImmediatePropagation();e.stopPropagation();}
 function show(msg,sub){
 if(overlay&&overlay.parentNode){
 if(shownMsg!==msg){overlay.firstChild.textContent=msg;overlay.setAttribute('aria-label',msg);shownMsg=msg;}
 if(shownSub!==sub){subEl.textContent=sub||'';subEl.style.display=sub?'block':'none';shownSub=sub;}
 return;
 }
 overlay=null;subEl=null;
 overlay=document.createElement('div');
 overlay.id='playBlock';
 overlay.setAttribute('role','alertdialog');
 overlay.setAttribute('aria-label',msg);
 overlay.tabIndex=-1;
 overlay.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#7a0f12;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:6vmin;font:900 clamp(30px,7vw,110px)/1.15 system-ui,"Segoe UI",Arial,sans-serif;letter-spacing:.5px;cursor:default;user-select:none';
 var d=document.createElement('div');
 d.textContent=msg;
 overlay.appendChild(d);
 subEl=document.createElement('div');
 subEl.textContent=sub||'';
 subEl.style.cssText='font:600 clamp(13px,3vw,22px)/1.3 system-ui,"Segoe UI",Arial,sans-serif;letter-spacing:0;opacity:.75;margin-top:.7em;display:'+(sub?'block':'none');
 overlay.appendChild(subEl);
 (document.body||document.documentElement).appendChild(overlay);
 shownMsg=msg;shownSub=sub||'';
 keyHandler=stopKeys;
 EVTS.forEach(function(t){window.addEventListener(t,keyHandler,true);document.addEventListener(t,keyHandler,true);});
 try{if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();}catch(e){}
 try{overlay.focus();}catch(e){}
 }
 function hide(){
 if(overlay&&overlay.parentNode)overlay.parentNode.removeChild(overlay);
 overlay=null;subEl=null;shownMsg=null;shownSub=null;
 if(keyHandler){EVTS.forEach(function(t){window.removeEventListener(t,keyHandler,true);document.removeEventListener(t,keyHandler,true);});keyHandler=null;}
 }
 function wanted(){
 var t=now();
 if(t>=START&&t<END)return {m:FIXED_MSG,s:''};
 if(state&&Number(state.until)>t)return {m:String(state.message||'Paused'),s:''};
 if(seen&&online&&fails>=MAX_FAILS)return {m:'Just a moment',s:'Checking the connection'};
 return null;
 }
 function apply(){
 var w=wanted();
 if(w)show(w.m,w.s);else if(overlay)hide();
 }
 function serverDate(r){
 var d=r&&r.headers&&r.headers.get?r.headers.get('date'):null,t=d?Date.parse(d):NaN;
 if(isFinite(t)){skew=t-Date.now();skewAt=Date.now();write(K_SKEW,JSON.stringify({skew:skew,at:skewAt}));}
 }
 function probe(){
 var urls=[location.origin+location.pathname+'?n='+Date.now(),location.origin+'/favicon.ico?n='+Date.now()];
 var i=0;
 function next(){
 if(i>=urls.length){online=false;apply();return;}
 fetch(urls[i++],{method:i===1?'HEAD':'GET',cache:'no-store'}).then(function(r){
 serverDate(r);online=true;apply();
 }).catch(next);
 }
 next();
 }
 function poll(){
 fetch(API+'?t='+Date.now(),{cache:'no-store'}).then(function(r){return r.json()}).then(function(j){
 fails=0;online=true;seen=true;write(K_SEEN,'1');
 var b=(j&&j.block&&Number(j.block.until)>0)?j.block:null;
 state=b?{until:Number(b.until),message:String(b.message||'Paused')}:null;
 write(K_BLOCK,JSON.stringify(state||{}));
 probe();
 apply();
 }).catch(function(){
 fails++;probe();apply();
 });
 }
 function start(){
 var s=readJson(K_SKEW);
 if(s&&isFinite(s.skew)&&s.at&&Date.now()-s.at<SKEW_AGE){skew=Number(s.skew);skewAt=Number(s.at);}
 var b=readJson(K_BLOCK);
 if(b&&isFinite(b.until))state={until:Number(b.until),message:String(b.message||'Paused')};
 seen=read(K_SEEN)==='1';
 apply();
 poll();
 setInterval(apply,1000);
 setInterval(poll,POLL_MS);
 document.addEventListener('visibilitychange',function(){if(!document.hidden)poll();});
 window.addEventListener('online',function(){poll();});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
