(function(){
'use strict';
const KEY='valentyping.v1';
const defaults={settings:{
  mode:'guided',targetWpm:30,autoAdjust:true,autoN:10,allKeys:false,focusWeak:true,paraPct:0,lang:'de',listSize:10000,longOnly:false,repeat:1,nounCaps:true,capPct:0,punctPct:0,numPct:30,symPct:40,benford:true,words:25,customText:'',
  shiftRule:true,shiftHint:true,showNext:false,errorMode:'stop',spaceSkips:false,
  font:'Consolas, "DejaVu Sans Mono", monospace',whitespace:'none',cursor:'block',sound:'none',volume:50,dailyGoal:0,showKb:true,heat:true,quoteSet:'all'
},history:[],cpos:0,unlockK:6,unlockKen:6,adjAt:0};
let state=load();
let syncDirty=false,dirtyTests=0;
function load(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.settings){const st=Object.assign({},defaults.settings,s.settings);if(s.settings.stopOnError===false)st.errorMode='continue';if(s.settings.caps!==undefined&&s.settings.nounCaps===undefined)st.nounCaps=s.settings.caps;return{settings:st,history:s.history||[],cpos:s.cpos||0,unlockK:s.unlockK||6,unlockKen:s.unlockKen||6,adjAt:s.adjAt||0,settingsAt:s.settingsAt||0}}}catch(e){}
  return JSON.parse(JSON.stringify(defaults))}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}}
const $=id=>document.getElementById(id);
const S=()=>state.settings;

// ---- German QWERTZ layout
const LEFT='^12345qwertasdfg<yxcvb';
const H=id=>LEFT.indexOf(id)>=0?'L':'R';
const rows=[
 [['^','^','°'],['1','1','!'],['2','2','"'],['3','3','§'],['4','4','$'],['5','5','%'],['6','6','&'],['7','7','/'],['8','8','('],['9','9',')'],['0','0','='],['ß','ß','?'],['´','´','`'],['Backspace','⌫','',2,'R']],
 [['Tab','Tab','',1.5,'L'],'q','w','e','r','t','z','u','i','o','p','ü',['+','+','*'],['Enter','↵','',1.5,'R']],
 [['Caps','Caps','',1.8,'L'],'a','s','d','f','g','h','j','k','l','ö','ä',['#','#',"'"]],
 [['ShiftLeft','Shift','',1.4,'L'],['<','<','>'],'y','x','c','v','b','n','m',[',',',',';'],['.','.',':'],['-','-','_'],['ShiftRight','Shift','',2.4,'R']],
 [['Ctrl','Ctrl','',1.4,'L'],['Alt','Alt','',1.4,'L'],['Space','','',6,'X'],['AltGr','AltGr','',1.4,'R'],['Ctrl2','Ctrl','',1.4,'R']]
];
const keyEls={},charMap={};
const ALT={'@':'q','€':'e','{':'7','[':'8',']':'9','}':'0','\\':'ß','~':'+','|':'<'};
function esc(s){return s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))}
function buildKb(){
  const kb=$('kb');kb.innerHTML='';
  rows.forEach(r=>{
    const row=document.createElement('div');row.className='krow';
    r.forEach(k=>{
      if(typeof k==='string')k=[k,k.toUpperCase(),''];
      const [id,label,sl,w,hand]=k;
      const el=document.createElement('div');
      el.className='k '+(hand||H(id));
      el.style.width=(44*(w||1)+5*((w||1)-1))+'px';
      el.innerHTML=(sl?'<small>'+esc(sl)+'</small>':'')+'<span>'+esc(label)+'</span>';
      if(id==='f'||id==='j')el.classList.add('home');
      keyEls[id]=el;row.appendChild(el);
      if(id.length===1&&id!=='^'&&id!=='´'){
        charMap[id]={k:id,s:false};
        if(sl&&sl!=='`')charMap[sl]={k:id,s:true};
        const up=id.toUpperCase();if(up.length===1&&up!==id)charMap[up]={k:id,s:true};
      }
    });
    kb.appendChild(row);
  });
  Object.keys(ALT).forEach(c=>charMap[c]={k:ALT[c],s:false,a:true});
  charMap[' ']={k:'Space',s:false};
}
function shiftSide(ch){const m=charMap[ch];return m&&m.s?(H(m.k)==='L'?'ShiftRight':'ShiftLeft'):null}

// ---- Lesson generation
function rnd(a){return a[Math.floor(Math.random()*a.length)]}
function pool(){
  applyLang();
  let W=wordsAll().slice(0,Math.max(100,S().listSize));
  if(S().longOnly){const L=W.filter(w=>w.length>=8);if(L.length>50)W=L}
  return W;
}
const ORDER_DE='enisratdhulcgmobwfkzpvüäößjyxq'.split(''),ORDER_EN='etaoinsrhldcumfpgwybvkxjqz'.split('');
let ORDER=ORDER_DE;
function isEn(){return S().lang==='en'&&window.WORDS_EN}
function wordsAll(){return isEn()?window.WORDS_EN:window.WORDS}
function applyLang(){ORDER=isEn()?ORDER_EN:ORDER_DE}
function UK(){return(isEn()?state.unlockKen:state.unlockK)||6}
function setUK(k){if(isEn())state.unlockKen=k;else state.unlockK=k}
const GC={};
let focusLetter=null,P=pool(),lastW='',WP=null,letterConf={};
function letterStats(){
  const agg={};
  state.history.slice(-40).forEach(x=>{const l=x.l||{};Object.keys(l).forEach(ch=>{const k=ch.toLowerCase();if(ORDER.indexOf(k)<0)return;const a=agg[k]||(agg[k]={n:0,e:0,ms:0,t:0});a.n+=l[ch][0];a.e+=l[ch][1];a.ms+=l[ch][2];a.t+=l[ch][3]})});
  const conf={};
  ORDER.forEach(k=>{const a=agg[k];if(!a||a.t<6||a.ms<=0){conf[k]=null;return}
    const sp=12000/(a.ms/a.t),acc=a.n/(a.n+a.e);
    conf[k]=Math.min(1,sp/S().targetWpm)*Math.min(1,acc/0.95)});
  return conf;
}
function updateUnlock(){
  letterConf=letterStats();
  applyLang();let K=UK(),added=null;
  if(S().allKeys)K=ORDER.length;
  while(K<ORDER.length){
    let ok=true;for(let i=0;i<K;i++){const c=letterConf[ORDER[i]];if(c===null||c<1){ok=false;break}}
    if(!ok)break;added=ORDER[K];K++;
  }
  if(K!==UK()){setUK(K);save()}
  return added;
}
function buildPool(){
  const guided=S().mode==='guided',K=S().allKeys?ORDER.length:UK();
  const un=new Set(ORDER.slice(0,K));
  const ALL=wordsAll();
  const locked=w=>{let n=0;for(const ch of w.toLowerCase())if(!un.has(ch))n++;return n};
  let words;
  if(guided){
    const ck=(isEn()?'en':'de')+'|'+K;
    if(!GC[ck]){let g=ALL.filter(w=>locked(w)===0);if(g.length<150)g=g.concat(ALL.slice(0,20000).filter(w=>locked(w)===1).slice(0,300));GC[ck]=g}
    words=GC[ck].slice();
  }else words=P;
  const weak={};
  ORDER.forEach((k,i)=>{
    if(guided&&!un.has(k))return;
    const c=letterConf[k];
    if(c===null||c===undefined){if(guided&&i>=K-3)weak[k]=0.5;return}
    if(c<1)weak[k]=1-c;
  });
  if(guided&&words.length<10){
    const ls=ORDER.slice(0,K),extra=[];
    for(let i=0;i<80;i++){let n=3+Math.floor(Math.random()*5),s='';for(let j=0;j<n;j++){let pick=rnd(ls);const wk=ls.filter(l=>weak[l]);if(wk.length&&Math.random()<0.4)pick=rnd(wk);s+=pick}extra.push(s)}
    words=words.concat(extra);
  }
  focusLetter=null;
  if(guided||S().focusWeak){
    let best=2;
    ORDER.slice(0,K).forEach(k=>{const c=letterConf[k];if(c!==null&&c!==undefined&&c<1&&c<best){best=c;focusLetter=k}});
    if(!focusLetter&&guided){for(let i=K-1;i>=0;i--){const c=letterConf[ORDER[i]];if(c===null||c===undefined){focusLetter=ORDER[i];break}}}
  }
  if(focusLetter){
    const fl=focusLetter,ls=ORDER.slice(0,K);
    const cnt=words.filter(w=>w.toLowerCase().indexOf(fl)>=0).length;
    if(cnt<30){const have=new Set(words),real=ALL.slice(0,25000).filter(w=>!have.has(w)&&w.toLowerCase().indexOf(fl)>=0&&locked(w)<=1);
      for(let i=real.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[real[i],real[j]]=[real[j],real[i]]}
      words=words.concat(real.slice(0,60))}
    if(words.filter(w=>w.toLowerCase().indexOf(fl)>=0).length<5){const extra=[];for(let i=0;i<25;i++){let n=3+Math.floor(Math.random()*4),s2='';for(let j=0;j<n;j++){let c=(Math.random()<0.3?fl:rnd(ls));if(s2.length&&c===s2[s2.length-1])c=rnd(ls);s2+=c}if(s2.indexOf(fl)<0)s2=s2.slice(0,1)+fl+s2.slice(2);extra.push(s2)}words=words.concat(extra)}
  }
  const focus=guided||S().focusWeak;
  const cum=[];let tot=0;
  const nW=words.length,ws=[],isF=[];let F=0,O=0;
  words.forEach((w,wi)=>{
    const lw=w.toLowerCase(),rk=1-wi/nW,base=(1+6*rk*rk)*(w.length>10?0.3:1);let wt=base,f=false;
    if(focus){const seen={};for(const ch of lw){if(weak[ch]&&!seen[ch]){seen[ch]=1;wt+=base*3*weak[ch]}}
      if(focusLetter&&lw.indexOf(focusLetter)>=0)f=true}
    ws.push(wt);isF.push(f);if(f)F+=wt;else O+=wt;
  });
  // focus-letter words always make up about 70% of the draws, however rare the letter is
  const sc=(F>0&&O>0)?(2.3*O/F):1;
  words.forEach((w,i)=>{tot+=isF[i]?ws[i]*sc:ws[i];cum.push(tot)});
  WP={words,cum,tot};
}
function pickWeighted(){
  const r=Math.random()*WP.tot;let lo=0,hi=WP.cum.length-1;
  while(lo<hi){const mid=(lo+hi)>>1;if(WP.cum[mid]>=r)hi=mid;else lo=mid+1}
  return WP.words[lo];
}
function oneWord(){
  let w,t=0;do{w=pickWeighted();t++}while(w===lastW&&t<5);lastW=w;
  if(!S().nounCaps)w=w.toLowerCase();
  if(w[0]===w[0].toLowerCase()&&Math.random()*100<S().capPct)w=w[0].toUpperCase()+w.slice(1);
  return w;
}
function punct(w){
  if(Math.random()*100>=S().punctPct)return w;
  const r=Math.random();
  if(r<0.65)return w+rnd([',','.','!','?',';',':']);
  if(r<0.85)return '"'+w+'"';
  return '('+w+')';
}
function digits(n){let s='';for(let i=0;i<n;i++)s+=Math.floor(Math.random()*10);return s}
function benfordNum(len){
  let r=Math.random(),d=1,c=0;for(d=1;d<=9;d++){c+=Math.log10(1+1/d);if(r<=c)break}
  if(d>9)d=9;return String(d)+digits(len-1);
}
const SYMS='!"§$%&/()=?*+#\'-_.,:;<>@€{}[]\\~|°';
function symToken(){
  const r=Math.random();
  if(r<0.45){const [a,b]=rnd([['(',')'],['"','"'],['{','}'],['[',']'],["'","'"],['<','>']]);return a+oneWord().toLowerCase()+b}
  if(r<0.6)return oneWord().toLowerCase()+rnd(['@','#','&','_','-','/','=','+','*']) + oneWord().toLowerCase();
  let n=2+Math.floor(Math.random()*4),s='';for(let i=0;i<n;i++)s+=rnd(SYMS.split(''));return s;
}
function paraToken(){
  const N=()=>1+Math.floor(Math.random()*(Math.random()<0.5?99:999));
  const r=Math.random();
  if(r<0.4)return '§ '+N();
  if(r<0.6)return '§§ '+N()+' ff.';
  if(r<0.85)return '§ '+N()+' Abs. '+(1+Math.floor(Math.random()*4));
  return '§ '+N()+' '+rnd(['BGB','StGB','GG','HGB','ZPO']);
}
function tokens(n){
  const m=S().mode,out=[];
  if(m==='numbers'){for(let i=0;i<n;i++){const len=2+Math.floor(Math.random()*5);out.push(S().benford?benfordNum(len):digits(len))}return out}
  if(m==='quotes'){
    const Q=(window.QUOTES||[]).filter(q=>S().quoteSet==='all'||q[0]===S().quoteSet);
    return (Q.length?rnd(Q)[1]:'Keine Texte').split(/\s+/);
  }
  if(m==='custom'){
    const w=S().customText.split(/\s+/).filter(Boolean);
    if(!w.length)return ['Paste','your','own','text','in','Settings'];
    for(let i=0;i<n;i++){out.push(w[state.cpos%w.length]);state.cpos++}return out;
  }
  const reps=Math.max(1,S().repeat);
  while(out.length<n){
    let t;
    if(m==='mixed'&&Math.random()*100<S().numPct)t=digits(1+Math.floor(Math.random()*4));
    else if(m==='symbols'&&Math.random()*100<S().symPct)t=symToken();
    else if(S().paraPct>0&&Math.random()*100<S().paraPct)t=paraToken();
    else t=punct(oneWord());
    for(let i=0;i<reps&&out.length<n;i++)out.push(t);
  }
  return out;
}

function chipColor(c,locked){
  if(locked)return {bg:'#2b171a',fg:'#6e5a5c',bd:'#3a2024'};
  if(c===null||c===undefined)return {bg:'#3b2a2c',fg:'#d8cfcf',bd:'#52292f'};
  if(c>=1)return {bg:'hsl(135,55%,26%)',fg:'#fff',bd:'#2f9a52'};
  const h=Math.max(0,Math.min(1,c))*115;
  return {bg:'hsl('+h+',65%,'+(c>0.85?'42%':'36%')+')',fg:'#fff',bd:'hsl('+h+',70%,55%)'};
}
function applyHeat(){
  Object.keys(keyEls).forEach(id=>{const e=keyEls[id];if(id.length!==1)return;e.style.removeProperty('--heat');
    if(!S().heat)return;const c=letterConf[id];if(c===null||c===undefined)return;
    const h=Math.max(0,Math.min(1,c))*115;e.style.setProperty('--heat','hsl('+h+',55%,'+(c>=1?'20%':'22%')+')')})
}
function renderBar(added){
  applyHeat();
  const b=$('lbar');if(!b)return;
  applyLang();const K=S().allKeys?ORDER.length:UK();
  const sorted=ORDER.slice().sort();
  const abc='abcdefghijklmnopqrstuvwxyzäöüß'.split('');
  let html='<span class="lbl">Letters</span>';
  abc.forEach(k=>{
    const locked=S().mode==='guided'&&ORDER.indexOf(k)>=K;
    const col=chipColor(letterConf[k],locked);
    html+='<i class="chip'+(locked?' lock':'')+(k===focusLetter?' focus':'')+'" title="'+k+(letterConf[k]!=null?': '+Math.round(letterConf[k]*100)+'%':'')+'" style="background:'+col.bg+';color:'+col.fg+';border-color:'+col.bd+'">'+(k==='ß'?'ß':k.toUpperCase())+'</i>';
  });
  const fcs=focusLetter?'<span class="lbl2">Focus: '+focusLetter.toUpperCase()+'</span>':'';
  const tgt='<span class="lbl2">Target '+S().targetWpm+' wpm</span>';
  let msg='';
  if(S().mode==='guided'){
    const weak=ORDER.slice(0,K).filter(k=>letterConf[k]!=null&&letterConf[k]<1).length;
    msg=added?'New letter unlocked: '+added.toUpperCase():(K>=ORDER.length?'All letters unlocked':'Unlocked '+K+' of '+ORDER.length+(weak?', '+weak+' to improve':''));
  }
  b.innerHTML=html+fcs+tgt+(msg?'<span class="lbl2">'+msg+'</span>':'');
}
// ---- Typing state
let wrong=[],text=[],spans=[],pos=0,started=false,startT=0,lastT=0,total=0,errors=0,correct=0,done=false,curErr=false,les={},lastLit=null;
const shiftDown={ShiftLeft:false,ShiftRight:false};
let view='practice';
function newLesson(){
  P=pool();const added=updateUnlock();buildPool();renderBar(added);
  const words=tokens(S().words);
  text=words.join(' ').split('');
  pos=0;wrong=[];started=false;total=0;errors=0;correct=0;done=false;curErr=false;les={};
  const box=$('textBox');box.innerHTML='';spans=[];
  box.style.fontFamily=S().font;
  words.forEach((w,i)=>{
    const ws=document.createElement('span');ws.className='w';
    (w+(i<words.length-1?' ':'')).split('').forEach(ch=>{
      const s=document.createElement('span');s.className='c';
      s.textContent=(ch===' '&&S().whitespace==='bullet')?'·':(ch===' '&&S().whitespace==='bar')?'|':ch;
      s.dataset.o=s.textContent;ws.appendChild(s);spans.push(s);
    });
    box.appendChild(ws);box.appendChild(document.createTextNode(' '));
  });
  mark();
}
function prewarm(){
  const f=()=>{try{if(S().mode==='guided'){applyLang();const K=S().allKeys?ORDER.length:UK();const ALL=wordsAll(),ck=(isEn()?'en':'de')+'|'+(K+1);if(K<ORDER.length&&!GC[ck]){const un=new Set(ORDER.slice(0,K+1));const lk=w=>{let n=0;for(const ch of w.toLowerCase())if(!un.has(ch))n++;return n};let g=ALL.filter(w=>lk(w)===0);if(g.length<150)g=g.concat(ALL.slice(0,20000).filter(w=>lk(w)===1).slice(0,300));GC[ck]=g}}}catch(e){}};
  if(window.requestIdleCallback)requestIdleCallback(f,{timeout:3000});else setTimeout(f,500);
}
function clearNext(){Object.values(keyEls).forEach(e=>e.classList.remove('next'))}
function mark(){
  spans.forEach((s,i)=>{s.classList.remove('cur','cur-box','cur-line','cur-under');if(i===pos+wrong.length&&!done){s.classList.add('cur');if(S().cursor!=='block')s.classList.add('cur-'+(S().cursor==='box'?'box':S().cursor==='line'?'line':'under'))}});
  clearNext();
  const ch=text[pos+wrong.length];if(ch===undefined||wrong.length){if(wrong.length)$('shiftNote').textContent='Delete the red letters with Backspace';else $('shiftNote').textContent='';return}
  const m=charMap[ch],side=shiftSide(ch);
  if(S().showNext&&m){
    if(keyEls[m.k])keyEls[m.k].classList.add('next');
    if(side&&keyEls[side])keyEls[side].classList.add('next');
    if(m.a&&keyEls.AltGr)keyEls.AltGr.classList.add('next');
  }
  const note=$('shiftNote');
  if(S().shiftHint&&side)note.textContent='Use the '+(side==='ShiftLeft'?'LEFT':'RIGHT')+' Shift';
  else if(S().shiftHint&&m&&m.a)note.textContent='Use AltGr';
  else note.textContent='';
}
function logoInit(){const l=$('logo');'Valentyping'.split('').forEach(ch=>{const s=document.createElement('span');s.textContent=ch;s.dataset.c=ch.toLowerCase();l.appendChild(s)})}
function logoLit(ch,bad){document.querySelectorAll('#logo span').forEach(s=>{s.classList.remove('lit','litbad');if(ch&&s.dataset.c===ch.toLowerCase())s.classList.add(bad?'litbad':'lit')})}
function lit(el,cls){
  if(lastLit){lastLit.classList.remove('press','pressbad')}
  if(el){el.classList.add(cls);lastLit=el}
}
// sound
let ac=null;
function beep(f,d){
  const s=S().sound;if(s==='none')return;
  try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();
    const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;o.type='square';g.gain.value=0.05*S().volume/50;
    o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+d)}catch(e){}
}
function sndOk(){if(S().sound==='key'||S().sound==='all')beep(700,.025)}
function sndErr(){if(S().sound==='error'||S().sound==='all')beep(180,.09)}

function onKeyDown(e){
  const open=!$('panel').classList.contains('hidden')||!$('dataPanel').classList.contains('hidden');
  if(open||view!=='practice')return;
  if(booting){e.preventDefault();return}
  if(e.code==='ShiftLeft'||e.code==='ShiftRight'){shiftDown[e.code]=true;keyEls[e.code].classList.add('press');return}
  if(e.key==='Escape'){newLesson();e.preventDefault();return}
  const ag=e.getModifierState&&e.getModifierState('AltGraph');
  if(!ag&&(e.ctrlKey||e.metaKey||e.altKey))return;
  if(e.key==='Backspace'&&S().errorMode==='backspace'){
    e.preventDefault();
    if(wrong.length&&!done){wrong.pop();const i=pos+wrong.length;spans[i].className='c';spans[i].textContent=spans[i].dataset.o;mark()}
    return;
  }
  if(e.key.length!==1)return;
  e.preventDefault();
  if(done)return;
  const now=performance.now();
  if(!started){started=true;startT=now;lastT=now;prewarm()}
  const exp=text[pos];
  // space skips the rest of the word
  if(e.key===' '&&exp!==' '&&S().spaceSkips&&pos>0&&text[pos-1]!==' '){
    let j=text.indexOf(' ',pos);if(j<0)j=text.length-1;
    for(let i=pos;i<=j&&i<spans.length;i++)spans[i].className='c skip';
    pos=j+1;lastT=now;
    if(pos>=text.length)finish(now);else mark();
    return;
  }
  if(S().errorMode==='backspace'&&wrong.length){
    total++;errors++;
    const i=pos+wrong.length;
    if(i<spans.length){wrong.push(e.key);spans[i].className='c bad';spans[i].textContent=e.key===' '?'·':e.key}
    const mm0=charMap[e.key];lit(mm0?keyEls[mm0.k]:null,'pressbad');logoLit(e.key,true);sndErr();mark();return;
  }
  let ok=e.key===exp,shiftWrong=false;
  if(ok&&S().shiftRule){
    const side=shiftSide(exp);
    if(side){const other=side==='ShiftLeft'?'ShiftRight':'ShiftLeft';if(!shiftDown[side]||shiftDown[other]){ok=false;shiftWrong=true;if(keyEls[side]){keyEls[side].classList.add('hint');setTimeout(()=>keyEls[side].classList.remove('hint'),700)}}}
  }
  total++;
  const st=les[exp]||(les[exp]=[0,0,0,0]);
  const mm=charMap[e.key],kel=mm?keyEls[mm.k]:null;
  if(ok){
    const dt=now-lastT;st[0]++;if(dt<2500){st[2]+=dt;st[3]++}
    lastT=now;correct++;
    spans[pos].className='c '+(curErr?'fixed':'ok');curErr=false;pos++;
    lit(kel,'press');logoLit(e.key,false);sndOk();
    if(pos>=text.length)finish(now);else mark();
  }else{
    errors++;st[1]++;sndErr();
    lit(kel,'pressbad');logoLit(e.key,true);
    if(S().errorMode==='backspace'){
      wrong.push(e.key);spans[pos].className='c bad';spans[pos].textContent=e.key===' '?'·':e.key;
      if(shiftWrong)$('shiftNote').textContent='Wrong Shift. Delete the red letter with Backspace, then use the '+(shiftSide(exp)==='ShiftLeft'?'LEFT':'RIGHT')+' Shift.';else mark();
    }else if(S().errorMode==='stop'){
      curErr=true;spans[pos].classList.add('bad');const sp=spans[pos];setTimeout(()=>sp.classList.remove('bad'),180);
      if(shiftWrong)$('shiftNote').textContent='Wrong Shift. Use the '+(shiftSide(exp)==='ShiftLeft'?'LEFT':'RIGHT')+' Shift for this one.';
    }else{
      spans[pos].className='c bad';pos++;lastT=now;
      if(pos>=text.length)finish(now);else mark();
    }
  }
}
function onKeyUp(e){if(e.code==='ShiftLeft'||e.code==='ShiftRight'){shiftDown[e.code]=false;keyEls[e.code].classList.remove('press')}}

function finish(now){
  done=true;mark();
  const ms=Math.max(now-startT,500),min=ms/60000;
  const wpm=(correct/5)/min;
  const acc=100*(total-errors)/total;
  const score=Math.round(wpm*Math.pow(acc/100,3)*100);
  const prev=state.history[state.history.length-1];
  state.history.push({t:Date.now(),wpm:+wpm.toFixed(1),acc:+acc.toFixed(2),score,chars:text.length,ms:Math.round(ms),mode:S().mode,l:les});
  if(state.history.length>2000)state.history.shift();
  autoAdjust();save();render(prev);pushSoon();
  if(view==='practice')newLesson();
}
function autoAdjust(){
  if(!S().autoAdjust)return;
  const N=Math.max(3,S().autoN),h=state.history;
  if(h.length-(state.adjAt||0)<N)return;
  const last=h.slice(-N);
  const pass=last.filter(x=>x.wpm>=S().targetWpm&&x.acc>=95).length/N;
  if(pass>=0.7)S().targetWpm=Math.min(150,Math.round(S().targetWpm*1.05+0.5));
  else if(pass<=0.3)S().targetWpm=Math.max(15,Math.round(S().targetWpm*0.97));
  state.adjAt=h.length;state.settingsAt=Date.now();
}
function delta(el,diff,unit,digits){
  if(diff===null){el.textContent='';return}
  const up=diff>=0;el.className=up?'up':'down';
  el.textContent='('+(up?'↑':'↓')+Math.abs(diff).toFixed(digits)+unit+')';
}
function todayStart(){const d=new Date();d.setHours(0,0,0,0);return d.getTime()}
function render(prev){
  const h=state.history,last=h[h.length-1];
  $('mCount').textContent=h.length;
  const t0=todayStart();let tm=0;h.forEach(x=>{if(x.t>=t0)tm+=(x.ms||0)});
  $('mToday').textContent=Math.round(tm/60000)+(S().dailyGoal?' / '+S().dailyGoal:'')+' min';
  if(!last){['mSpeed','mAcc','mScore'].forEach(i=>$(i).textContent='-');['dSpeed','dAcc','dScore'].forEach(i=>$(i).textContent='');return}
  $('mSpeed').textContent=last.wpm.toFixed(1)+' wpm';
  $('mAcc').textContent=last.acc.toFixed(1)+'%';
  $('mScore').textContent=last.score.toLocaleString('en-US');
  if(!prev&&h.length>1)prev=h[h.length-2];
  delta($('dSpeed'),prev?last.wpm-prev.wpm:null,'',1);
  delta($('dAcc'),prev?last.acc-prev.acc:null,'%',2);
  delta($('dScore'),prev?last.score-prev.score:null,'',0);
}

// ---- Tabs
const TABS=[['guided','Guided'],['words','Words'],['mixed','Text + numbers'],['symbols','Symbols'],['numbers','Numbers'],['quotes','Quotes'],['custom','Custom text'],['stats','Statistics']];
function buildTabs(){
  const t=$('tabs');t.innerHTML='';
  TABS.forEach(([id,label])=>{
    const b=document.createElement('button');b.textContent=label;
    b.className=((id==='stats'&&view==='stats')||(id!=='stats'&&view==='practice'&&S().mode===id))?'on':'';
    b.onclick=()=>{
      if(id==='stats'){view='stats'}else{view='practice';S().mode=id;save()}
      showView();
    };
    t.appendChild(b);
  });
}
function showView(){
  buildTabs();
  const st=view==='stats';
  ['metrics','lbar','textBox','hint','kb','shiftNote'].forEach(i=>$(i).classList.toggle('hidden',st||((i==='kb'||i==='shiftNote')&&!S().showKb)));
  $('statsView').classList.toggle('hidden',!st);
  if(st)renderStats();else{newLesson();$('textBox').focus()}
}

// ---- Statistics
const stat={period:'week',metric:'wpm',cls:'all',sort:'slow'};
function periodStart(p){
  const d=new Date();d.setHours(0,0,0,0);
  if(p==='today')return d.getTime();
  if(p==='week'){d.setDate(d.getDate()-6);return d.getTime()}
  if(p==='month'){d.setDate(d.getDate()-29);return d.getTime()}
  return 0;
}
function klass(ch){
  if(ch===' ')return 'space';
  if(/[äöüßÄÖÜ]/.test(ch))return 'umlaut';
  if(/[a-z]/.test(ch))return 'lower';
  if(/[A-Z]/.test(ch))return 'upper';
  if(/[0-9]/.test(ch))return 'digit';
  return 'symbol';
}
function sel(id,label,opts,val){
  return '<label>'+label+'<select id="'+id+'">'+opts.map(([v,t])=>'<option value="'+v+'"'+(v===val?' selected':'')+'>'+t+'</option>').join('')+'</select></label>';
}
function renderStats(){
  const el=$('statsView');
  const h=state.history.filter(x=>x.t>=periodStart(stat.period));
  const n=h.length;
  const sum=(f)=>h.reduce((a,x)=>a+f(x),0);
  const tm=sum(x=>x.ms||0);
  const avgW=n?sum(x=>x.wpm)/n:0,avgA=n?sum(x=>x.acc)/n:0;
  const best=n?Math.max(...h.map(x=>x.wpm)):0;
  let html='<div class="ctl">'+
    sel('stPeriod','Period ',[['today','Today'],['week','Last 7 days'],['month','Last 30 days'],['all','All time']],stat.period)+
    sel('stMetric','Chart ',[['wpm','Speed (wpm)'],['acc','Accuracy (%)'],['score','Score'],['time','Time spent (min)'],['lessons','Lessons']],stat.metric)+'</div>';
  html+='<div class="cards"><div><label>Lessons</label><b>'+n+'</b></div><div><label>Avg speed</label><b>'+avgW.toFixed(1)+' wpm</b></div><div><label>Best speed</label><b>'+best.toFixed(1)+' wpm</b></div><div><label>Avg accuracy</label><b>'+avgA.toFixed(1)+'%</b></div><div><label>Time</label><b>'+Math.round(tm/60000)+' min</b></div><div><label>Characters</label><b>'+sum(x=>x.chars).toLocaleString('en-US')+'</b></div></div>';
  html+='<canvas id="chart" width="900" height="260"></canvas>';
  // letters
  const agg={};
  h.forEach(x=>{const l=x.l||{};Object.keys(l).forEach(ch=>{const a=agg[ch]||(agg[ch]=[0,0,0,0]);for(let i=0;i<4;i++)a[i]+=l[ch][i]})});
  let rowsL=Object.keys(agg).filter(ch=>stat.cls==='all'||klass(ch)===stat.cls).map(ch=>{
    const a=agg[ch],tot=a[0]+a[1];
    return{ch,typed:tot,err:a[1],acc:tot?100*a[0]/tot:0,wpm:(a[3]&&a[2]>0)?12000/(a[2]/a[3]):0};
  });
  const sorts={slow:(x,y)=>(x.wpm||999)-(y.wpm||999),err:(x,y)=>y.err-x.err,acc:(x,y)=>x.acc-y.acc,most:(x,y)=>y.typed-x.typed,az:(x,y)=>x.ch.localeCompare(y.ch)};
  rowsL.sort(sorts[stat.sort]);
  const maxW=Math.max(1,...rowsL.map(r=>r.wpm));
  html+='<h3>Per key</h3><div class="ctl">'+
   sel('stCls','Keys ',[['all','All'],['lower','Lowercase letters'],['upper','Capital letters'],['umlaut','Umlauts and ß'],['digit','Digits'],['symbol','Symbols'],['space','Space']],stat.cls)+
   sel('stSort','Sort ',[['slow','Slowest first'],['err','Most errors'],['acc','Lowest accuracy'],['most','Most typed'],['az','A to Z']],stat.sort)+'</div>';
  if(!rowsL.length)html+='<p style="color:#888">No data for this period yet. Finish a few lessons first.</p>';
  else{
    html+='<table><tr><th>Key</th><th>Typed</th><th>Errors</th><th>Accuracy</th><th>Speed (wpm)</th><th></th></tr>';
    rowsL.forEach(r=>{html+='<tr><td>'+(r.ch===' '?'␣':esc(r.ch))+'</td><td>'+r.typed+'</td><td>'+r.err+'</td><td>'+r.acc.toFixed(1)+'%</td><td>'+(r.wpm?r.wpm.toFixed(0):'-')+'</td><td style="text-align:left"><span class="bar" style="width:'+Math.round(120*r.wpm/maxW)+'px"></span></td></tr>'});
    html+='</table>';
  }
  el.innerHTML=html;
  $('stPeriod').onchange=e=>{stat.period=e.target.value;renderStats()};
  $('stMetric').onchange=e=>{stat.metric=e.target.value;renderStats()};
  $('stCls').onchange=e=>{stat.cls=e.target.value;renderStats()};
  $('stSort').onchange=e=>{stat.sort=e.target.value;renderStats()};
  drawChart(h);
}
function drawChart(h){
  const c=$('chart'),g=c.getContext('2d');
  g.clearRect(0,0,c.width,c.height);
  const m=stat.metric;
  // buckets
  let pts=[];
  const val=(x)=>m==='wpm'?x.wpm:m==='acc'?x.acc:m==='score'?x.score:m==='time'?(x.ms||0)/60000:1;
  if(stat.period==='today'){pts=h.map((x,i)=>({l:String(i+1),v:val(x)}))}
  else{
    const b={};h.forEach(x=>{const d=new Date(x.t);const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');(b[k]=b[k]||[]).push(x)});
    pts=Object.keys(b).sort().map(k=>{const a=b[k];const vs=a.map(val);const v=(m==='time'||m==='lessons')?vs.reduce((p,q)=>p+q,0):vs.reduce((p,q)=>p+q,0)/vs.length;return{l:k.slice(5),v}});
  }
  g.fillStyle='#b09a9b';g.font='12px sans-serif';
  if(!pts.length){g.fillText('No data yet',20,30);return}
  const L=50,R=c.width-20,T=20,B=c.height-30;
  const max=Math.max(...pts.map(p=>p.v))*1.1||1;
  let min=0;if(m==='acc'||m==='wpm'){min=Math.max(0,Math.min(...pts.map(p=>p.v))*0.9)}
  g.strokeStyle='#4a272d';
  for(let i=0;i<=4;i++){const y=B-(B-T)*i/4;g.beginPath();g.moveTo(L,y);g.lineTo(R,y);g.stroke();g.fillText((min+(max-min)*i/4).toFixed(m==='score'?0:1),4,y+4)}
  const bar=(m==='time'||m==='lessons');
  const step=(R-L)/Math.max(1,pts.length);
  g.strokeStyle='#ff6b6b';g.fillStyle='#ff6b6b';g.lineWidth=2;g.beginPath();
  pts.forEach((p,i)=>{
    const x=L+step*(i+0.5),y=B-(B-T)*(p.v-min)/(max-min);
    if(bar){g.fillRect(x-step*0.35,y,step*0.7,B-y)}
    else{if(i===0)g.moveTo(x,y);else g.lineTo(x,y)}
  });
  if(!bar)g.stroke();
  g.fillStyle='#b09a9b';
  const every=Math.ceil(pts.length/14);
  pts.forEach((p,i)=>{const x=L+step*(i+0.5);if(!bar){const y=B-(B-T)*(p.v-min)/(max-min);g.fillStyle='#ff6b6b';g.beginPath();g.arc(x,y,3,0,7);g.fill()}if(i%every===0){g.fillStyle='#b09a9b';g.fillText(p.l,x-12,B+16)}});
}

// ---- Settings UI
const SCHEMA=[
 ['sec','Guided lessons and target'],
 ['targetWpm','Target speed (wpm)','range',10,150,1,'A letter counts as achieved at this speed with 95% accuracy. Green = achieved, red = needs practice.'],
 ['autoAdjust','Adjust target automatically','check',0,0,0,'After every N finished lessons the target goes up if you passed most of them, and down a little if you struggled.'],
 ['autoN','Lessons between adjustments (N)','range',3,30,1,''],
 ['allKeys','Unlock all letters','check',0,0,0,'Skip the one-by-one unlocking in Guided lessons.'],
 ['focusWeak','Focus weak letters in all word modes','check',0,0,0,'Words with letters that are still red appear more often.'],
 ['paraPct','Paragraph symbol § (for law)','range',0,100,5,'Share of items like "§ 823" or "§§ 12 ff." in lessons. Only the § symbol, not the general symbols mode.'],
 ['quoteSet','Quotes tab: texts','select',[['all','All texts'],['Lit','Sayings and literature'],['Law','Law: Grundgesetz, StGB, BGB']],'Real German sentences, like monkeytype quotes. Law texts are public legal texts, good for § practice.'],
 ['sec','Lessons'],
 ['lang','Word language','select',[['de','German'],['en','English']],'Language of the words in all word modes. English uses its own letter order and its own unlocking progress. The Quotes tab stays German.'],
 ['listSize','Word list size','range',200,35000,200,'Number of most common words used in the non-guided word modes. Guided lessons always use the whole list. More words, fewer repeats.'],
 ['longOnly','Long words only','check',0,0,0,'Use only words with 8 or more letters.'],
 ['repeat','Repeat each word','range',1,5,1,'Type each word several times in a row to build muscle memory.'],
 ['nounCaps','German capitalisation','check',0,0,0,'Nouns start with a capital letter, like in real German text.'],
 ['capPct','Add capital letters','range',0,100,5,'Chance that a lowercase word gets a capital first letter (%).'],
 ['punctPct','Add punctuation','range',0,100,5,'Chance that a word gets , . ! ? ; : or quotes and brackets (%).'],
 ['numPct','Numbers in Text + numbers','range',0,100,5,'Share of number tokens in that mode (%).'],
 ['symPct','Symbols in Symbols mode','range',0,100,5,'Share of symbol tokens in that mode (%).'],
 ['benford','Benford\'s law for numbers','check',0,0,0,'First digits are more often small, like in real data.'],
 ['words','Words per lesson','range',5,80,1,''],
 ['customText','Custom text','text',0,0,0,'Used in the Custom text tab. Lessons walk through it word by word.'],
 ['sec','Typing'],
 ['shiftRule','Opposite-hand Shift rule','check',0,0,0,'A capital or shifted symbol needs the Shift on the other side than the key. Wrong Shift counts as an error.'],
 ['shiftHint','Show which Shift to use','check',0,0,0,'Text hint under the keyboard before each capital.'],
 ['showNext','Highlight the next key','check',0,0,0,'Off by default: the keyboard lights the key you just pressed.'],
 ['errorMode','When I type a wrong key','select',[['stop','Cursor stops until the right key'],['backspace','Show it in red, I must delete it with Backspace'],['continue','Mark it red and move on']],'Backspace mode: wrong letters appear in red in the text and block progress until deleted.'],
 ['spaceSkips','Space skips words','check',0,0,0,'Space in the middle of a word skips the rest of that word.'],
 ['sec','Appearance'],
 ['font','Font','select',[['Consolas, "DejaVu Sans Mono", monospace','Consolas / DejaVu Mono'],['"Courier New", monospace','Courier New'],['"Lucida Console", Monaco, monospace','Lucida / Monaco'],['monospace','System monospace']]],
 ['whitespace','Whitespace','select',[['none','No whitespace'],['bar','Bar whitespace'],['bullet','Bullet whitespace']]],
 ['cursor','Cursor shape','select',[['block','Block'],['box','Box'],['line','Line'],['under','Underline']]],
 ['showKb','Show keyboard','check',0,0,0,''],
 ['heat','Keyboard heatmap','check',0,0,0,'Tints each letter key by how well you type it: green = achieved, red = needs practice. Based on your last 40 lessons.'],
 ['sound','Play sounds','select',[['none','No sounds'],['error','Error sounds only'],['key','Key sounds only'],['all','All sounds']]],
 ['volume','Volume','range',0,100,5,''],
 ['dailyGoal','Daily goal (minutes)','range',0,120,5,'A reminder on the page, 0 = not set.']
];
function buildSettings(){
  const b=$('settingsBody');b.innerHTML='';
  SCHEMA.forEach(r=>{
    if(r[0]==='sec'){const d=document.createElement('div');d.className='sec';d.textContent=r[1];b.appendChild(d);return}
    const [key,label,type]=r;
    const d=document.createElement('div');d.className='set';
    let inner='';
    if(type==='range'){inner='<div class="top"><label>'+label+'</label><input type="range" id="s_'+key+'" min="'+r[3]+'" max="'+r[4]+'" step="'+r[5]+'"><span class="val" id="v_'+key+'"></span></div>'}
    else if(type==='check'){inner='<div class="top"><label><input type="checkbox" id="s_'+key+'"> '+label+'</label></div>'}
    else if(type==='select'){inner='<div class="top"><label>'+label+'</label><select id="s_'+key+'">'+r[3].map(o=>'<option value="'+o[0].replace(/"/g,'&quot;')+'">'+o[1]+'</option>').join('')+'</select></div>'}
    else if(type==='text'){inner='<label>'+label+'</label><textarea id="s_'+key+'"></textarea>'}
    const dsc=type==='select'?r[4]:r[6];if(dsc)inner+='<p>'+dsc+'</p>';
    d.innerHTML=inner;b.appendChild(d);
    const inp=d.querySelector('#s_'+key);
    inp.value=S()[key];if(type==='check')inp.checked=!!S()[key];
    const upd=()=>{if(type==='range')$('v_'+key).textContent=inp.value};upd();
    inp.addEventListener(type==='range'||type==='text'?'input':'change',()=>{
      S()[key]=type==='check'?inp.checked:type==='range'?+inp.value:inp.value;state.settingsAt=Date.now();syncDirty=true;upd();save();
      if(key==='showKb'||key==='allKeys')showView();
      else if(key!=='volume'&&key!=='dailyGoal'&&key!=='sound')newLessonKeepFocus();
      render();renderBar();
    });
  });
}
function newLessonKeepFocus(){if(view==='practice')newLesson()}


// ---- Cloud sync (Cloudflare Worker + KV)
const SYNC_URL='https://valentyping-sync.v-bargstaedt.workers.dev';
const SKEY='valentyping.sync';
let syncCfg=null,syncBusy=false,syncTimer=null,booting=false;
try{syncCfg=JSON.parse(localStorage.getItem(SKEY))}catch(e){}
function syncMsg(t){const m=$('syncMsg');if(m)m.textContent=t}
function mergeState(a,b){
  const seen={},hist=[];
  (a.history||[]).concat(b.history||[]).forEach(x=>{if(x&&x.t&&!seen[x.t]){seen[x.t]=1;hist.push(x)}});
  hist.sort((x,y)=>x.t-y.t);while(hist.length>2000)hist.shift();
  const sa=a.settingsAt||0,sb=b.settingsAt||0;const useB=sa!==sb?sb>sa:(b.history||[]).length>(a.history||[]).length;
  return{settings:Object.assign({},defaults.settings,useB?b.settings:a.settings),history:hist,cpos:Math.max(a.cpos||0,b.cpos||0),unlockK:Math.max(a.unlockK||6,b.unlockK||6),unlockKen:Math.max(a.unlockKen||6,b.unlockKen||6),adjAt:Math.max(a.adjAt||0,b.adjAt||0),settingsAt:Math.max(a.settingsAt||0,b.settingsAt||0)};
}
async function post(path,body){
  const res=await fetch(SYNC_URL+path,{method:'POST',headers:{'content-type':'text/plain'},body:JSON.stringify(body)});
  let j={};try{j=await res.json()}catch(e){}
  if(!res.ok)throw new Error(j.error||('Error '+res.status));
  return j;
}
async function doSync(manual){
  if(!syncCfg||syncBusy)return;
  syncBusy=true;clearTimeout(syncTimer);
  try{
    syncMsg('Syncing...');
    const r1=await post('/load',{name:syncCfg.name,pass:syncCfg.pass});
    if(r1.status==='ok'&&r1.data&&r1.data.settings){
      const before=state.history.length;
      state=mergeState(state,r1.data);save();
      if(booting&&view==='practice'&&!started)newLesson();render();
      if(manual||state.history.length!==before)syncMsg('Synced. Loaded progress from the cloud.');
    }
    syncDirty=false;dirtyTests=0;
    await post('/save',{name:syncCfg.name,pass:syncCfg.pass,data:state});
    syncMsg('Synced as "'+syncCfg.name+'" at '+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+'.');
  }catch(e){syncDirty=true;syncMsg('Sync failed: '+e.message+(syncCfg?' (progress stays saved on this device)':''))}
  syncBusy=false;
  if(booting){booting=false;const tb=$('textBox');tb.classList.remove('loading')}
}
function pushSoon(){
  if(!syncCfg)return;
  syncDirty=true;dirtyTests++;clearTimeout(syncTimer);
  // background sync: every 5 tests, or 20 s after the last test (pause); also when the tab is hidden or closed
  syncTimer=setTimeout(()=>doSync(false),dirtyTests>=5?1500:10000);
}
function flushSync(){
  if(!syncCfg||!syncDirty)return;
  try{
    const body=JSON.stringify({name:syncCfg.name,pass:syncCfg.pass,data:state});
    fetch(SYNC_URL+'/save',{method:'POST',headers:{'content-type':'text/plain'},body,keepalive:body.length<60000}).catch(()=>{});
    syncDirty=false;dirtyTests=0;
  }catch(e){}
}
window.addEventListener('pagehide',flushSync);
function syncUi(){
  const on=!!syncCfg;
  $('syncName').value=on?syncCfg.name:$('syncName').value;
  $('syncName').disabled=on;$('syncPass').classList.toggle('hidden',on);
  $('btnSyncOn').textContent=on?'Sync now':'Connect and sync';
  $('btnSyncOff').classList.toggle('hidden',!on);
}
$('btnSyncOn').onclick=()=>{
  if(!syncCfg){
    const name=$('syncName').value.trim().toLowerCase(),pass=$('syncPass').value;
    if(!/^[a-z0-9_-]{2,30}$/.test(name)){syncMsg('Name: 2 to 30 letters, digits, - or _.');return}
    if(pass.length<4){syncMsg('Passphrase needs at least 4 characters.');return}
    syncCfg={name,pass};localStorage.setItem(SKEY,JSON.stringify(syncCfg));$('syncPass').value='';syncUi();
  }
  doSync(true);
};
$('btnSyncOff').onclick=()=>{syncCfg=null;localStorage.removeItem(SKEY);syncUi();syncMsg('Disconnected. Progress stays on this device.')};
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushSync();else if(syncCfg)doSync(false)});

// ---- Data panel & wiring
$('btnSettings').onclick=()=>{buildSettings();$('panel').classList.remove('hidden')};
$('closeSettings').onclick=()=>{$('panel').classList.add('hidden');if(view==='practice')$('textBox').focus()};
$('btnData').onclick=()=>{$('dataMsg').textContent='';syncUi();$('dataPanel').classList.remove('hidden')};
$('closeData').onclick=()=>{$('dataPanel').classList.add('hidden')};
$('btnNew').onclick=()=>{if(view==='practice'){newLesson();$('textBox').focus()}};
$('btnExport').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));
  a.download='valentyping-progress.json';a.click();
};
$('fileImport').onchange=e=>{
  const f=e.target.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=()=>{try{const s=JSON.parse(r.result);if(!s.settings||!s.history)throw 0;state={settings:Object.assign({},defaults.settings,s.settings),history:s.history,cpos:s.cpos||0};save();showView();render();$('dataMsg').textContent='Imported.'}catch(x){$('dataMsg').textContent='That file is not a Valentyping export.'}};
  r.readAsText(f);
};
$('btnReset').onclick=()=>{if(confirm('Delete all saved progress on this device? If cloud sync is on, it will come back from the cloud on the next sync.')){state=JSON.parse(JSON.stringify(defaults));save();showView();render();$('dataMsg').textContent='Reset.'}};
window.addEventListener('keydown',onKeyDown);
window.addEventListener('keyup',onKeyUp);
window.addEventListener('blur',()=>{shiftDown.ShiftLeft=shiftDown.ShiftRight=false});
logoInit();buildKb();render();showView();if(syncCfg){booting=true;$('textBox').classList.add('loading');setTimeout(()=>{booting=false;$('textBox').classList.remove('loading')},4000);doSync(false)}
window.__vt={state:()=>state,type:(ch)=>onKeyDown({key:ch,code:'',getModifierState:()=>false,preventDefault(){}}),shift:(c,d)=>{shiftDown[c]=d},text:()=>text.join(''),setMode:m=>{S().mode=m;view='practice';showView()},stats:()=>{view='stats';showView()}};
})();
