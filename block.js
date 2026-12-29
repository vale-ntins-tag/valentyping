/* Temporary play block: 29 Dec 2026 17:01-18:01 Europe/Berlin (CET). Self-expiring, read-only. */
(function(){
  var START=Date.UTC(2026,11,29,16,1,0);
  var END=Date.UTC(2026,11,29,17,1,0);
  var MSG="Anna ab mit zum Strand jetzt, müssen Foto Posen üben";
  var EVTS=['keydown','keypress','keyup','beforeinput','paste','input'];
  var overlay=null,timer=null,keyHandler=null;
  function blocked(){var t=Date.now();return t>=START&&t<END;}
  function stopKeys(e){e.preventDefault();e.stopImmediatePropagation();e.stopPropagation();}
  function show(){
    if(overlay)return;
    overlay=document.createElement('div');
    overlay.id='playBlock';
    overlay.setAttribute('role','alertdialog');
    overlay.setAttribute('aria-label',MSG);
    overlay.tabIndex=-1;
    overlay.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#7a0f12;color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;padding:6vmin;font:900 clamp(30px,7vw,110px)/1.15 system-ui,"Segoe UI",Arial,sans-serif;letter-spacing:.5px;cursor:default;user-select:none';
    var d=document.createElement('div');
    d.textContent=MSG;
    overlay.appendChild(d);
    (document.body||document.documentElement).appendChild(overlay);
    keyHandler=stopKeys;
    EVTS.forEach(function(t){window.addEventListener(t,keyHandler,true);document.addEventListener(t,keyHandler,true);});
    try{if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();}catch(e){}
    try{overlay.focus();}catch(e){}
  }
  function hide(){
    if(overlay&&overlay.parentNode)overlay.parentNode.removeChild(overlay);
    overlay=null;
    if(keyHandler){EVTS.forEach(function(t){window.removeEventListener(t,keyHandler,true);document.removeEventListener(t,keyHandler,true);});keyHandler=null;}
  }
  function tick(){
    if(blocked())show();else if(overlay)hide();
    if(Date.now()>=END){if(timer){clearInterval(timer);timer=null;}hide();}
  }
  function start(){
    if(Date.now()>=END)return;
    tick();
    if(!timer)timer=setInterval(tick,1000);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
