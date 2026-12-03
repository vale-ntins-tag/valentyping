(function(){
'use strict';
const KEY='valentyping.v1';
const defaults={settings:{shiftRule:true,caps:true,showKb:true,words:25},history:[],letters:{}};
let state=load();
function load(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.settings)return{settings:Object.assign({},defaults.settings,s.settings),history:s.history||[],letters:s.letters||{}}}catch(e){}
  return JSON.parse(JSON.stringify(defaults))}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}}

// ---- German QWERTZ layout: [id, label, shiftLabel, width, hand]
const LEFT='^12345qwertasdfg<yxcvb', 
      H=(id)=>LEFT.indexOf(id)>=0?'L':'R';
const rows=[
 [['^','^','°'],['1','1','!'],['2','2','"'],['3','3','§'],['4','4','$'],['5','5','%'],['6','6','&'],['7','7','/'],['8','8','('],['9','9',')'],['0','0','='],['ß','ß','?'],['´','´','`'],['Backspace','⌫','',2,'R']],
 [['Tab','Tab','',1.5,'L'],'q','w','e','r','t','z','u','i','o','p','ü',['+','+','*'],['Enter','↵','',1.5,'R']],
 [['Caps','Caps','',1.8,'L'],'a','s','d','f','g','h','j','k','l','ö','ä',['#','#',"'"]],
 [['ShiftLeft','Shift','',1.4,'L'],['<','<','>'],'y','x','c','v','b','n','m',[',',',',';'],['.','.',':'],['-','-','_'],['ShiftRight','Shift','',2.4,'R']],
 [['Space','','',8,'X']]
];
const keyEls={};
function buildKb(){
  const kb=document.getElementById('kb');kb.innerHTML='';
  rows.forEach(r=>{
    const row=document.createElement('div');row.className='krow';
    r.forEach(k=>{
      if(typeof k==='string')k=[k,k.toUpperCase(),'']; 
      const [id,label,sl,w,hand]=k;
      const el=document.createElement('div');
      el.className='k '+(hand||H(id));
      el.style.width=(44*(w||1)+5*((w||1)-1))+'px';
      el.innerHTML=(sl?'<small>'+esc(sl)+'</small>':'')+'<span>'+esc(label)+'</span>';
      if('fj'.includes(id)&&id.length===1)el.classList.add('home');
      keyEls[id]=el;row.appendChild(el);
    });
    kb.appendChild(row);
  });
}
function esc(s){return s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))}

// ---- Words
function pickWords(n){
  const W=window.WORDS,out=[];
  let last='';
  while(out.length<n){
    // frequency-weighted: bias toward the common end but cover the whole list
    const r=Math.random();const i=Math.floor(Math.pow(r,1.8)*W.length);
    let w=W[i];if(w===last)continue;
    if(!state.settings.caps)w=w.toLowerCase();
    out.push(w);last=w;
  }
  return out;
}

// ---- Typing state
let words=[],text=[],pos=0,spans=[],started=false,startT=0,lastT=0,total=0,errors=0,done=false,curErr=false;
const shiftDown={ShiftLeft:false,ShiftRight:false};
function newLesson(){
  words=pickWords(state.settings.words);
  text=words.join(' ').split('');
  pos=0;started=false;total=0;errors=0;done=false;curErr=false;
  const box=document.getElementById('textBox');box.innerHTML='';spans=[];
  let wi=0;
  words.forEach((w,i)=>{
    const ws=document.createElement('span');ws.className='w';
    (w+(i<words.length-1?' ':'')).split('').forEach(ch=>{
      const s=document.createElement('span');s.className='c';s.textContent=ch;ws.appendChild(s);spans.push(s);
    });
    box.appendChild(ws);box.appendChild(document.createTextNode(' '));
  });
  mark();
}
function lowerOf(ch){return ch.toLowerCase()}
function needShiftSide(ch){ // side of the Shift key to use for an uppercase letter
  const l=lowerOf(ch);
  if(l===ch)return null;
  return H(l)==='L'?'ShiftRight':'ShiftLeft';
}
function clearLights(){Object.values(keyEls).forEach(e=>e.classList.remove('next'))}
function mark(){
  spans.forEach((s,i)=>{s.classList.toggle('cur',i===pos&&!done)});
  clearLights();
  const ch=text[pos];if(ch===undefined)return;
  const l=lowerOf(ch);
  const k=ch===' '?keyEls.Space:keyEls[l];
  if(k)k.classList.add('next');
  const side=needShiftSide(ch);
  if(side&&keyEls[side])keyEls[side].classList.add('next');
  const note=document.getElementById('shiftNote');
  if(side&&state.settings.shiftRule)note.textContent='Capital: use the '+(side==='ShiftLeft'?'LEFT':'RIGHT')+' Shift';
  else note.textContent='';
}
function flash(el,cls){if(!el)return;el.classList.add(cls);setTimeout(()=>el.classList.remove(cls),120)}

function onKeyDown(e){
  const panelOpen=!document.getElementById('panel').classList.contains('hidden')||!document.getElementById('dataPanel').classList.contains('hidden');
  if(panelOpen)return;
  if(e.code==='ShiftLeft'||e.code==='ShiftRight'){shiftDown[e.code]=true;flash(keyEls[e.code],'press');return}
  if(e.key==='Escape'){newLesson();e.preventDefault();return}
  if(e.ctrlKey||e.metaKey||e.altKey&&!e.getModifierState('AltGraph'))return;
  if(e.key.length!==1)return;
  e.preventDefault();
  if(done)return;
  const now=performance.now();
  if(!started){started=true;startT=now;lastT=now}
  const exp=text[pos];
  let ok=e.key===exp;
  let shiftWrong=false;
  if(ok&&state.settings.shiftRule){
    const side=needShiftSide(exp);
    if(side){
      const other=side==='ShiftLeft'?'ShiftRight':'ShiftLeft';
      if(!shiftDown[side]||shiftDown[other]){ok=false;shiftWrong=true}
    }
  }
  total++;
  const L=exp===' '?' ':lowerOf(exp);
  const st=state.letters[L]||(state.letters[L]={n:0,err:0,ms:0,t:0});
  const kel=exp===' '?keyEls.Space:keyEls[lowerOf(e.key)];
  if(ok){
    const dt=now-lastT;
    st.n++;if(dt<2500){st.ms+=dt;st.t++}
    lastT=now;
    spans[pos].className='c '+(curErr?'fixed':'ok');
    curErr=false;pos++;
    flash(kel,'press');
    if(pos>=text.length){finish(now)}else mark();
  }else{
    errors++;st.err++;curErr=true;
    spans[pos].classList.add('bad');setTimeout(()=>spans[pos]&&spans[pos].classList.remove('bad'),180);
    flash(kel,'pressbad');
    if(shiftWrong){const note=document.getElementById('shiftNote');note.textContent='Wrong Shift! Use the '+(needShiftSide(exp)==='ShiftLeft'?'LEFT':'RIGHT')+' Shift for this letter.'}
  }
}
function onKeyUp(e){if(e.code==='ShiftLeft'||e.code==='ShiftRight')shiftDown[e.code]=false}

function finish(now){
  done=true;mark();
  const min=(now-startT)/60000;
  const wpm=(text.length/5)/min;
  const acc=100*(total-errors)/total;
  const score=Math.round(wpm*Math.pow(acc/100,3)*100);
  const prev=state.history[state.history.length-1];
  state.history.push({t:Date.now(),wpm:+wpm.toFixed(1),acc:+acc.toFixed(2),score,chars:text.length});
  if(state.history.length>500)state.history.shift();
  save();
  render(prev);
  setTimeout(newLesson,900);
}
function delta(el,diff,unit,digits){
  if(diff===null){el.textContent='';return}
  const up=diff>=0;el.className=up?'up':'down';
  el.textContent='('+(up?'↑':'↓')+Math.abs(diff).toFixed(digits)+unit+')';
}
function render(prev){
  const h=state.history,last=h[h.length-1];
  document.getElementById('mCount').textContent=h.length;
  if(!last)return;
  document.getElementById('mSpeed').textContent=last.wpm.toFixed(1)+' wpm';
  document.getElementById('mAcc').textContent=last.acc.toFixed(1)+'%';
  document.getElementById('mScore').textContent=last.score.toLocaleString('en-US');
  if(!prev&&h.length>1)prev=h[h.length-2];
  delta(document.getElementById('dSpeed'),prev?last.wpm-prev.wpm:null,'',1);
  delta(document.getElementById('dAcc'),prev?last.acc-prev.acc:null,'%',2);
  delta(document.getElementById('dScore'),prev?last.score-prev.score:null,'',0);
}

// ---- UI
const $=id=>document.getElementById(id);
function applySettings(){
  const s=state.settings;
  $('sShift').checked=s.shiftRule;$('sCaps').checked=s.caps;$('sKb').checked=s.showKb;$('sWords').value=s.words;
  $('kb').classList.toggle('hidden',!s.showKb);
  $('shiftNote').classList.toggle('hidden',!s.showKb);
}
['sShift','sCaps','sKb'].forEach(id=>$(id).addEventListener('change',()=>{
  state.settings.shiftRule=$('sShift').checked;state.settings.caps=$('sCaps').checked;state.settings.showKb=$('sKb').checked;
  save();applySettings();newLesson();
}));
$('sWords').addEventListener('change',()=>{state.settings.words=Math.max(5,Math.min(80,+$('sWords').value||25));save();newLesson()});
$('btnSettings').onclick=()=>$('panel').classList.remove('hidden');
$('closeSettings').onclick=()=>{$('panel').classList.add('hidden');$('textBox').focus()};
$('btnData').onclick=()=>{$('dataMsg').textContent='';$('dataPanel').classList.remove('hidden')};
$('closeData').onclick=()=>{$('dataPanel').classList.add('hidden');$('textBox').focus()};
$('btnNew').onclick=()=>{newLesson();$('textBox').focus()};
$('btnExport').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));
  a.download='valentyping-progress.json';a.click();
};
$('fileImport').onchange=e=>{
  const f=e.target.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=()=>{try{const s=JSON.parse(r.result);if(!s.settings||!s.history)throw 0;state={settings:Object.assign({},defaults.settings,s.settings),history:s.history,letters:s.letters||{}};save();applySettings();render();newLesson();$('dataMsg').textContent='Imported.'}catch(x){$('dataMsg').textContent='That file is not a Valentyping export.'}};
  r.readAsText(f);
};
$('btnReset').onclick=()=>{if(confirm('Delete all saved progress on this device?')){state=JSON.parse(JSON.stringify(defaults));save();applySettings();$('mSpeed').textContent=$('mAcc').textContent=$('mScore').textContent='-';['dSpeed','dAcc','dScore'].forEach(i=>$(i).textContent='');render();newLesson();$('dataMsg').textContent='Reset.'}};
window.addEventListener('keydown',onKeyDown);
window.addEventListener('keyup',onKeyUp);
window.addEventListener('blur',()=>{shiftDown.ShiftLeft=shiftDown.ShiftRight=false});
buildKb();applySettings();newLesson();render();
window.__vt={state:()=>state,type:ch=>onKeyDown({key:ch,code:'',getModifierState:()=>false,preventDefault(){}}),shift:(c,d)=>{shiftDown[c]=d},text:()=>text.join('')};
})();
