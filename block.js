/* Play block: a fixed window on 29 Dec 2026 (17:01-18:01 Europe/Berlin) plus a live block
   switch the admin page sets on the sync worker. Polls the worker so open tabs pick it up.
   Read-only: it never touches progress, settings or the lesson data. */
(function(){
  var START=Date.UTC(2026,11,29,16,1,0);
  var END=Date.UTC(2026,11,29,17,1,0);
  var FIXED_MSG="Anna ab mit zum Strand jetzt, müssen Foto Posen üben";
  var API="https://valentyping-sync.v-bargstaedt.workers.dev/block";
  var EVTS=['keydown','keypress','keyup','beforeinput','paste','input'];
  var overlay=null,keyHandler=null,server=null,shownMsg=null;

  function fixedOn(){var t=Date.now();return t>=START&&t<END;}
  function wanted(){
    if(fixedOn())return FIXED_MSG;
    if(server&&server.until>Date.now())return String(server.message||'Paused');
    return null;
  }
  function stopKeys(e){e.preventDefault();e.stopImmediatePropagation();e.stopPropagation();}
  function show(msg){
    if(overlay){
      if(shownMsg!==msg){overlay.firstChild.textContent=msg;overlay.setAttribute('aria-label',msg);shownMsg=msg;}
      return;
    }
    overlay=document.createElement('div');
    overlay.id='playBlock';
    overlay.setAttribute('role','alertdialog');
    overlay.setAttribute('aria-label',msg);
    overlay.tabIndex=-1;
    overlay.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#7a0f12;color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;padding:6vmin;font:900 clamp(30px,7vw,110px)/1.15 system-ui,"Segoe UI",Arial,sans-serif;letter-spacing:.5px;cursor:default;user-select:none';
    var d=document.createElement('div');
    d.textContent=msg;
    overlay.appendChild(d);
    (document.body||document.documentElement).appendChild(overlay);
    shownMsg=msg;
    keyHandler=stopKeys;
    EVTS.forEach(function(t){window.addEventListener(t,keyHandler,true);document.addEventListener(t,keyHandler,true);});
    try{if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();}catch(e){}
    try{overlay.focus();}catch(e){}
  }
  function hide(){
    if(overlay&&overlay.parentNode)overlay.parentNode.removeChild(overlay);
    overlay=null;shownMsg=null;
    if(keyHandler){EVTS.forEach(function(t){window.removeEventListener(t,keyHandler,true);document.removeEventListener(t,keyHandler,true);});keyHandler=null;}
  }
  function apply(){var m=wanted();if(m)show(m);else if(overlay)hide();}
  function poll(){
    fetch(API+'?t='+Date.now(),{cache:'no-store'}).then(function(r){return r.json()}).then(function(j){
      server=(j&&j.block&&j.block.until>Date.now())?j.block:null;
      apply();
    }).catch(function(){});
  }
  function start(){
    apply();
    poll();
    setInterval(apply,1000);
    setInterval(poll,20000);
    document.addEventListener('visibilitychange',function(){if(!document.hidden)poll()});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
