(function(){
'use strict';
const KEY='valentyping.v1';
const defaults={settings:{
  mode:'guided',targetWpm:30,autoAdjust:true,autoN:10,allKeys:false,focusWeak:true,pairDrill:true,paraPct:0,lang:'de',listSize:10000,longOnly:false,repeat:1,nounCaps:true,capPct:0,punctPct:0,numPct:30,symPct:40,benford:true,words:25,customText:'',
  shiftRule:true,shiftHint:true,showNext:false,errorMode:'stop',spaceSkips:false,
  font:'Consolas, Menlo, "DejaVu Sans Mono", monospace',whitespace:'none',cursor:'block',sound:'none',volume:50,dailyGoal:0,showKb:true,heat:true,quoteSet:'all',testSec:30
},history:[],cpos:0,unlockK:6,unlockKen:6,adjAt:0,profile:{name:'',badge:'starter',theme:'ember',layout:'classic',glow:'ember',glowfx:'steady',cursorfx:'steady'},coins:0,badges:['starter'],themes:['ember'],layouts:['classic'],walletAt:0,coinRule:0,earned:0,buys:{},boosterUntil:0,boosterBoughtAt:0,frozenDays:[],ledger:0,coinFrac:0};
const PROF_DEF={name:'',badge:'starter',theme:'ember',layout:'classic',glow:'ember',glowfx:'steady',cursorfx:'steady'};
let state=load();
let syncDirty=false,dirtyTests=0;
function load(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.settings){const st=Object.assign({},defaults.settings,s.settings);if(st.font==='Consolas, "DejaVu Sans Mono", monospace')st.font=defaults.settings.font;if(s.settings.stopOnError===false)st.errorMode='continue';if(s.settings.caps!==undefined&&s.settings.nounCaps===undefined)st.nounCaps=s.settings.caps;return{settings:st,history:s.history||[],cpos:s.cpos||0,unlockK:s.unlockK||6,unlockKen:s.unlockKen||6,adjAt:s.adjAt||0,settingsAt:s.settingsAt||0,profile:Object.assign({},PROF_DEF,s.profile||{}),coins:s.coins||0,badges:(s.badges&&s.badges.length?s.badges:['starter']),themes:(s.themes&&s.themes.length?s.themes:['ember']),layouts:(s.layouts&&s.layouts.length?s.layouts:['classic']),walletAt:s.walletAt||0,coinRule:s.coinRule||0,earned:s.earned||0,buys:(s.buys&&typeof s.buys==='object'?s.buys:{}),boosterUntil:s.boosterUntil||0,boosterBoughtAt:s.boosterBoughtAt||0,frozenDays:(s.frozenDays||[]),ledger:s.ledger||0,coinFrac:s.coinFrac||0,freeFreezes:s.freeFreezes||0,streakAt:s.streakAt||0,streakFreezeAt:s.streakFreezeAt||0,streakCoinAt:s.streakCoinAt||0}}}catch(e){}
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
      if(/^[a-zäöüß]$/.test(id)){
        el.addEventListener('mouseenter',()=>showKeyTip(el,id));
        el.addEventListener('mouseleave',hideKeyTip);
      }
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
// B sits in the middle of the keyboard and both hands reach it, so it is the one letter with
// no fixed Shift side: either Shift counts, and only a missing Shift is an error.
const EITHER_SHIFT=/^[bB]$/;
function shiftName(ch){return EITHER_SHIFT.test(ch)?'either':(shiftSide(ch)==='ShiftLeft'?'LEFT':'RIGHT')}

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
let focusLetter=null,focusPair=null,P=pool(),lastW='',WP=null,letterConf={};
function letterInfo(){
  const agg={};
  state.history.slice(-40).forEach(x=>{const l=x.l||{};Object.keys(l).forEach(ch=>{const k=ch.toLowerCase();if(ORDER.indexOf(k)<0)return;const a=agg[k]||(agg[k]={n:0,e:0,ms:0,t:0});a.n+=l[ch][0];a.e+=l[ch][1];a.ms+=l[ch][2];a.t+=l[ch][3]})});
  const out={};
  ORDER.forEach(k=>{const a=agg[k];if(!a||a.t<6||a.ms<=0){out[k]=null;return}
    const sp=12000/(a.ms/a.t),acc=a.n/(a.n+a.e);
    out[k]={sp,acc,conf:Math.min(1,sp/S().targetWpm)*Math.min(1,acc/0.95)}});
  return out;
}
function letterStats(){
  const inf=letterInfo(),conf={};
  ORDER.forEach(k=>{conf[k]=inf[k]?inf[k].conf:null});
  return conf;
}
function pairStats(){
  const agg={};
  state.history.slice(-100).forEach(x=>{const p=x.p;if(!p)return;for(const k in p){const a=agg[k]||(agg[k]=[0,0,0]);a[0]+=p[k][0];a[1]+=p[k][1];a[2]+=p[k][2]}});
  const out=[];
  for(const k in agg){const a=agg[k];if(a[0]<6||a[2]<=0)continue;const sp=12000/(a[2]/a[0]),acc=a[0]/(a[0]+a[1]);out.push({k,n:a[0],e:a[1],sp,acc,c:Math.min(1,sp/S().targetWpm)*Math.min(1,acc/0.95)})}
  return out;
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
  const timed=S().mode==='timed';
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
  if(!timed&&(guided||S().focusWeak)){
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
  focusPair=null;let wpairs=[];
  if(S().pairDrill&&['guided','words','mixed','symbols'].indexOf(S().mode)>=0){
    wpairs=pairStats().filter(p=>p.c<1&&(!guided||(un.has(p.k[0])&&un.has(p.k[1])))).sort((a,b)=>a.c-b.c).slice(0,6);
    if(wpairs.length){
      focusPair=wpairs[0].k;
      const have=new Set(words);
      if(words.filter(w=>w.toLowerCase().indexOf(focusPair)>=0).length<20){
        const real=ALL.slice(0,25000).filter(w=>!have.has(w)&&w.toLowerCase().indexOf(focusPair)>=0&&(!guided||locked(w)<=1));
        for(let i=real.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[real[i],real[j]]=[real[j],real[i]]}
        words=words.concat(real.slice(0,60));
      }
    }
  }
  const focus=!timed&&(guided||S().focusWeak);
  const cum=[];let tot=0;
  const nW=words.length,ws=[],cls=[],sums=[0,0,0];
  words.forEach((w,wi)=>{
    const lw=w.toLowerCase(),rk=1-wi/nW,base=(1+6*rk*rk)*(w.length>10?0.3:1);let wt=base,c=2;
    if(focus){const seen={};for(const ch of lw){if(weak[ch]&&!seen[ch]){seen[ch]=1;wt+=base*3*weak[ch]}}
      if(focusLetter&&lw.indexOf(focusLetter)>=0)c=0}
    if(wpairs.length){wpairs.forEach(p=>{if(lw.indexOf(p.k)>=0){wt+=base*2*(1-p.c);if(c===2&&p.k===focusPair)c=1}})}
    ws.push(wt);cls.push(c);sums[c]+=wt;
  });
  // focus-letter words make up about 70% of the draws (40% when a focus pair is active too), focus-pair words about 35 to 50%
  let sh=focusLetter&&focusPair?[.4,.35,.25]:focusLetter?[.7,0,.3]:focusPair?[0,.5,.5]:[0,0,1];
  let sT=0;for(let c=0;c<3;c++)if(sums[c]>0)sT+=sh[c];
  const fac=[0,1,2].map(c=>(sums[c]>0&&sT>0)?(sh[c]/sT)/sums[c]:1);
  words.forEach((w,i)=>{tot+=ws[i]*fac[cls[i]];cum.push(tot)});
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
function tokens(n,mo){
  const m=mo||S().mode,out=[];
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
// The letter states live on the keyboard: each letter key is tinted with the same green-to-red
// scale the chips above the text used, so the top of the page stays free for speed and target.
function paintKeys(){
  const unlocked=S().allKeys?ORDER.length:UK();
  Object.keys(keyEls).forEach(id=>{
    const e=keyEls[id];if(id.length!==1)return;
    const k=id.toLowerCase(),i=ORDER.indexOf(k);
    if(i<0||!S().heat){e.style.removeProperty('--lcol');e.style.removeProperty('--lfg');e.style.removeProperty('--lbd');return}
    const col=chipColor(letterConf[k],S().mode==='guided'&&i>=unlocked);
    e.style.setProperty('--lcol',col.bg);
    e.style.setProperty('--lfg',col.fg);
    e.style.setProperty('--lbd',col.bd);
  });
}
// Hovering a letter key says how far that letter is towards the target speed.
function showKeyTip(el,k){
  const tip=$('ktip');if(!tip||COARSE)return;
  const i=ORDER.indexOf(k);if(i<0)return;
  const unlocked=S().allKeys?ORDER.length:UK();
  const locked=S().mode==='guided'&&i>=unlocked;
  const inf=letterInfo()[k];
  let h='<div class="kt-l">'+k.toUpperCase()+'</div>';
  if(locked){
    h+='<div class="kt-p">Not unlocked yet</div><div class="kt-s">Unlocks when your other letters reach the target.</div>';
  }else if(!inf){
    h+='<div class="kt-p">No data yet</div><div class="kt-s">A few lessons and the progress shows here.</div>';
  }else{
    const pct=Math.round(inf.conf*100);
    const hue=Math.max(0,Math.min(1,inf.conf))*115;
    h+='<div class="kt-bar"><i style="width:'+Math.max(2,Math.min(100,pct))+'%;background:hsl('+hue+',65%,45%)"></i></div>';
    h+='<div class="kt-p">'+pct+'% of your target</div>';
    h+='<div class="kt-s">'+Math.round(inf.sp)+' wpm at '+Math.round(inf.acc*100)+'% accuracy</div>';
  }
  h+='<div class="kt-s">Target: '+S().targetWpm+' wpm at 95% accuracy</div>';
  tip.innerHTML=h;
  tip.classList.remove('hidden');
  const r=el.getBoundingClientRect(),w=tip.offsetWidth;
  const left=Math.max(10+w/2,Math.min(window.innerWidth-10-w/2,r.left+r.width/2));
  tip.style.left=Math.round(left)+'px';
  tip.style.top=Math.round(r.top-8)+'px';
}
function hideKeyTip(){const tip=$('ktip');if(tip)tip.classList.add('hidden')}
function renderBar(added){
  applyLang();
  letterConf=letterStats();
  paintKeys();
  const b=$('lbar');if(!b)return;
  const K=S().allKeys?ORDER.length:UK();
  const parts=['<span class="lbl2">Target '+S().targetWpm+' wpm</span>'];
  if(S().autoAdjust){const lim=targetLimiter();if(lim&&lim.wpm<S().targetWpm-0.5)parts.push('<span class="lbl2">'+lim.ch.toUpperCase()+' at '+Math.round(lim.wpm)+' holds it back</span>')}
  if(focusLetter)parts.push('<span class="lbl2">Focus '+focusLetter.toUpperCase()+'</span>');
  if(focusPair)parts.push('<span class="lbl2">Focus pair '+focusPair.toUpperCase()+'</span>');
  if(S().mode==='guided'){
    const weak=ORDER.slice(0,K).filter(k=>letterConf[k]!=null&&letterConf[k]<1).length;
    const msg=added?'New letter unlocked: '+added.toUpperCase():(K>=ORDER.length?'All letters unlocked':'Unlocked '+K+' of '+ORDER.length+(weak?', '+weak+' to improve':''));
    parts.push('<span class="lbl2">'+msg+'</span>');
  }
  parts.push(S().heat?'<span class="lbl2 hint2">Hover a letter on the keyboard to see its progress</span>':'<span class="lbl2">Letter colours are off: Settings, Look and sound</span>');
  b.innerHTML=parts.join('');
}
// ---- Typing state
let wrong=[],text=[],spans=[],pos=0,started=false,startT=0,lastT=0,activeMs=0,total=0,errors=0,correct=0,done=false,curErr=false,les={},lesP={},lastLit=null;
// A pause longer than this is not practice time: it is capped out of the test duration.
const IDLE_CAP=2500;
function tick(now){const dt=now-lastT;if(dt>0)activeMs+=Math.min(dt,IDLE_CAP);lastT=now}
// ---- General test (timed): full word list, fixed length, one clock for the whole test
let timedTimer=null,timedEnd=0;
function isTimed(){return S().mode==='timed'}
function testSecs(){return +S().testSec||30}
function timedWordCount(){
  const sec=testSecs();
  const last=state.history.filter(x=>x.mode==='timed').slice(-1)[0];
  const wpm=(last&&last.wpm>10)?last.wpm:(S().targetWpm||30);
  return Math.min(500,Math.max(20,Math.ceil(sec*wpm/60*1.35)+6));
}
// Every practice mode shows exactly three rows of text and moves on by a row as soon as one is
// finished, so the row being typed never drops below the fold and the page never has to be
// scrolled while you type. The timed test does the same, with the clock on top.
const TIMED_ROWS=3;
let timedRow=-1;
function sizeTimedBox(){
  const box=$('textBox');if(!box)return;
  if(!box.classList.contains('win')){box.style.height='';box.style.minHeight='';box.style.maxHeight='';return}
  const cs=getComputedStyle(box);
  const lh=parseFloat(cs.lineHeight)||Math.round((parseFloat(cs.fontSize)||20)*1.6);
  const pad=(parseFloat(cs.paddingTop)||0)+(parseFloat(cs.paddingBottom)||0);
  const h=Math.round(lh*TIMED_ROWS+pad)+'px';
  box.style.height=h;box.style.minHeight=h;box.style.maxHeight=h;
}
let rowTween=null;
function snapTimed(){
  const box=$('textBox');
  if(!box||!box.classList.contains('win')||done)return;
  const cur=spans[pos+wrong.length];
  if(!cur)return;
  const top=Math.round(cur.offsetTop);
  if(top===timedRow)return;
  timedRow=top;
  // line 0 sits at scrollTop 0, so every further row scrolls up by exactly one row
  const base=spans[0]?spans[0].offsetTop:0;
  const to=Math.max(0,top-base),from=box.scrollTop;
  if(rowTween){cancelAnimationFrame(rowTween);rowTween=null}
  if(Math.abs(to-from)<1){box.scrollTop=to;return}
  // a short ease so the row slides up instead of jumping; it always ends exactly on the row
  const t0=performance.now(),dur=110;
  const step=t=>{const k=Math.min(1,(t-t0)/dur);box.scrollTop=from+(to-from)*(1-Math.pow(1-k,3));if(k<1)rowTween=requestAnimationFrame(step);else{rowTween=null;box.scrollTop=to}};
  rowTween=requestAnimationFrame(step);
  // if animation frames are throttled the row still has to end where the caret is
  setTimeout(()=>{if(rowTween){cancelAnimationFrame(rowTween);rowTween=null;box.scrollTop=to}},dur+140);
}
// On a laptop the typing text takes whatever height the rest of the page leaves, so the whole
// page fits on one screen without scrolling: the biggest text that still fits is picked.
function fitText(){
  const box=$('textBox');
  if(!box)return;
  if(window.innerWidth<701){box.style.fontSize='';sizeTimedBox();return}
  // Keep the laptop auto-fit behavior, with a modestly smaller size than the previous pass.
  const tries=[62,57,52,47,43,40,36,32,30,27,24,22,19,17];
  // the page is as tall as the window whenever the content is shorter, so compare against the
  // bottom of the last block instead of the document height
  const tail=()=>{const e=$('kbHint')||$('shiftNote')||$('kb');const r=e?e.getBoundingClientRect():null;return r?r.bottom:document.scrollingElement.scrollHeight};
  let picked=0;
  for(let i=0;i<tries.length;i++){
    box.style.fontSize=tries[i]+'px';
    sizeTimedBox();
    if(tail()<=window.innerHeight-20){picked=tries[i];break}
  }
  if(!picked)box.style.fontSize=tries[tries.length-1]+'px';
  sizeTimedBox();
  // the letters move when the text size changes, so the caret has to follow
  paintCursor(pos+wrong.length);
  snapTimed();
}
const COARSE=!!(window.matchMedia&&matchMedia('(pointer:coarse)').matches);
const ALTNAME=/Mac|iPhone|iPad/.test(navigator.platform||'')?'Option':'AltGr';
function pairKey(i){const a=text[i-1],b=text[i];if(a&&b&&/^[a-zäöüß]$/i.test(a)&&/^[a-zäöüß]$/i.test(b))return(a+b).toLowerCase();return null}
const shiftDown={ShiftLeft:false,ShiftRight:false};
let tabArm=0;
let view='practice';
function newLesson(){
  if(timedTimer){clearInterval(timedTimer);timedTimer=null}
  P=pool();const added=updateUnlock();buildPool();renderBar(added);
  const words=tokens(isTimed()?timedWordCount():S().words,isTimed()?'words':null);
  text=words.join(' ').split('');
  pos=0;wrong=[];started=false;activeMs=0;total=0;errors=0;correct=0;done=false;curErr=false;les={};lesP={};
  const box=$('textBox');box.innerHTML='';spans=[];curSpan=null;caretEl=null;
  box.classList.add('win');
  box.classList.toggle('timed',isTimed());
  box.scrollTop=0;timedRow=-1;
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
  sizeTimedBox();
  mark();
  fitText();
  const hint=$('hint');
  if(hint)hint.textContent=isTimed()?'Press any key to start the '+testSecs()+' s test. Tab then Enter = new test.':'Click here and start typing. Tab then Enter = new lesson.';
  const kh=$('kbHint');
  if(kh)kh.innerHTML='<kbd>tab</kbd><kbd>enter</kbd> '+(isTimed()?'next test':'next lesson')+'<span class="sep">·</span><kbd>esc</kbd> '+(isTimed()?'new test':'start over');
  updateTimer(performance.now());
}
function prewarm(){
  const f=()=>{try{if(S().mode==='guided'){applyLang();const K=S().allKeys?ORDER.length:UK();const ALL=wordsAll(),ck=(isEn()?'en':'de')+'|'+(K+1);if(K<ORDER.length&&!GC[ck]){const un=new Set(ORDER.slice(0,K+1));const lk=w=>{let n=0;for(const ch of w.toLowerCase())if(!un.has(ch))n++;return n};let g=ALL.filter(w=>lk(w)===0);if(g.length<150)g=g.concat(ALL.slice(0,20000).filter(w=>lk(w)===1).slice(0,300));GC[ck]=g}}}catch(e){}};
  if(window.requestIdleCallback)requestIdleCallback(f,{timeout:3000});else setTimeout(f,500);
}
function clearNext(){Object.values(keyEls).forEach(e=>e.classList.remove('next'))}
// Only the letter the caret leaves and the one it arrives on are touched. Restyling every span
// on every keystroke made each key a full pass over the text, which is what made typing feel heavy.
let curSpan=null,caretEl=null;
// The caret is its own element, laid over the letter being typed and moved with a short CSS
// transition, so it glides instead of jumping. It carries the same .cur classes as before, so
// every cursor shape and effect still works; the letter underneath only takes the ink colour.
function paintCursor(i){
  const box=$('textBox');
  if(!box)return;
  if(!caretEl){caretEl=document.createElement('div');caretEl.id='caret';box.appendChild(caretEl)}
  const s=(!done&&i>=0)?spans[i]:null;
  if(curSpan&&curSpan!==s)curSpan.classList.remove('curink');
  if(!s){curSpan=null;caretEl.style.display='none';return}
  const shape=S().cursor;
  caretEl.className='cur'+(shape==='block'?'':' cur-'+(shape==='box'?'box':shape==='line'?'line':'under'));
  caretEl.style.width=s.offsetWidth+'px';
  caretEl.style.height=s.offsetHeight+'px';
  caretEl.style.transform='translate('+s.offsetLeft+'px,'+s.offsetTop+'px)';
  caretEl.style.display='block';
  s.classList.add('curink');
  curSpan=s;
}
function mark(){
  paintCursor(pos+wrong.length);
  clearNext();
  const ch=text[pos+wrong.length];if(ch===undefined||wrong.length){if(wrong.length)$('shiftNote').textContent='Delete the red letters with Backspace';else $('shiftNote').textContent='';return}
  const m=charMap[ch],side=shiftSide(ch);
  if(S().showNext&&m){
    if(keyEls[m.k])keyEls[m.k].classList.add('next');
    if(side&&EITHER_SHIFT.test(ch)){if(keyEls.ShiftLeft)keyEls.ShiftLeft.classList.add('next');if(keyEls.ShiftRight)keyEls.ShiftRight.classList.add('next')}
    else if(side&&keyEls[side])keyEls[side].classList.add('next');
    if(m.a&&keyEls.AltGr)keyEls.AltGr.classList.add('next');
  }
  snapTimed();
  const note=$('shiftNote');
  if(S().shiftHint&&side)note.textContent=EITHER_SHIFT.test(ch)?'B takes either Shift':'Use the '+(side==='ShiftLeft'?'LEFT':'RIGHT')+' Shift';
  else if(S().shiftHint&&m&&m.a)note.textContent='Use '+ALTNAME;
  else note.textContent='';
}
// ---- Seasonal logo
// The letters that light up in "Valentyping" take the colours and a small symbol of the holiday
// that is on: New Year, Valentine's, Easter, Halloween, Thanksgiving, Christmas. Outside those
// windows the logo keeps its usual gold.
const SEASON_FX={newyear:'\u2726',valentine:'\u2665',easter:'\u273F',halloween:'\u263E',thanksgiving:'\u2767',christmas:'\u2744'};
function easterDate(y){
  const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),
    g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,
    l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),
    mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1;
  return {y,m:mo-1,d:da};
}
function thanksgivingDate(y){
  let n=0;
  for(let i=1;i<=30;i++){if(new Date(y,10,i).getDay()===4&&++n===4)return {y,m:10,d:i}}
  return {y,m:10,d:22};
}
const dayUtc=(y,m,d)=>Date.UTC(y,m,d);
function seasonNow(now){
  const d=now||new Date(),y=d.getFullYear(),md=(d.getMonth()+1)*100+d.getDate();
  if(md>=1228||md<=103)return 'newyear';
  if(md>=207&&md<=215)return 'valentine';
  if(md>=1201&&md<=1226)return 'christmas';
  if(md>=1025&&md<=1031)return 'halloween';
  const today=dayUtc(y,d.getMonth(),d.getDate());
  const e=easterDate(y);
  const de=Math.round((today-dayUtc(e.y,e.m,e.d))/86400000);
  if(de>=-7&&de<=1)return 'easter';
  const t=thanksgivingDate(y);
  const dt=Math.round((today-dayUtc(t.y,t.m,t.d))/86400000);
  if(dt>=-3&&dt<=3)return 'thanksgiving';
  return '';
}
function applySeason(){
  const id=seasonNow(new Date());
  document.body.dataset.season=id;
  const fx=SEASON_FX[id]||'';
  logoSpans.forEach(s=>{if(fx)s.dataset.fx=fx;else s.removeAttribute('data-fx')});
  return id;
}
let logoSpans=[];
function logoInit(){const l=$('logo');logoSpans=[];'Valentyping'.split('').forEach(ch=>{const s=document.createElement('span');s.textContent=ch;s.dataset.c=ch.toLowerCase();l.appendChild(s);logoSpans.push(s)})}
function logoLit(ch,bad){logoSpans.forEach(s=>{s.classList.remove('lit','litbad');if(ch&&s.dataset.c===ch.toLowerCase())s.classList.add(bad?'litbad':'lit')})}
// The pressed key keeps a short glow so the colour and the effect are visible after the key itself
// has already gone back to normal. Comet leaves the key before it glowing for a moment longer.
const glowTimers=new Map();let prevGlowEl=null;
function glowKey(el,bad){
  if(!el)return;
  const fx=(prof().glowfx||'steady');
  if(fx==='comet'){
    if(prevGlowEl&&prevGlowEl!==el){const pv=prevGlowEl;pv.classList.add('glprev');setTimeout(()=>pv.classList.remove('glprev'),460)}
    prevGlowEl=el;
  }
  if(el.classList.contains('gl')||el.classList.contains('glbad')){el.classList.remove('gl','glbad');void el.offsetWidth}
  el.classList.add(bad?'glbad':'gl');
  const ms=fx==='steady'?150:fx==='pulse'?640:fx==='ripple'?620:fx==='neon'?800:520;
  clearTimeout(glowTimers.get(el));
  glowTimers.set(el,setTimeout(()=>{el.classList.remove('gl','glbad');glowTimers.delete(el)},ms));
}
function lit(el,cls){
  if(lastLit){lastLit.classList.remove('press','pressbad')}
  if(el){el.classList.add(cls);lastLit=el;glowKey(el,cls==='pressbad')}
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
  const open=openPanel();
  if(open){if(e.key==='Escape'){closePanel(open);e.preventDefault()}return}
  if(view!=='practice')return;
  if(booting){e.preventDefault();return}
  if(e.code==='ShiftLeft'||e.code==='ShiftRight'){shiftDown[e.code]=true;keyEls[e.code].classList.add('press');return}
  if(e.key==='Escape'){newLesson();e.preventDefault();return}
  // Monkeytype habit: Tab and then Enter starts the next test. Tab on its own only arms it.
  if(e.key==='Tab'){tabArm=performance.now();e.preventDefault();return}
  if(e.key==='Enter'){
    if(tabArm&&performance.now()-tabArm<3000){tabArm=0;e.preventDefault();newLesson()}
    return;
  }
  const ag=e.getModifierState&&e.getModifierState('AltGraph');
  if(e.metaKey||(e.ctrlKey&&!e.altKey))return;
  if(e.altKey&&!ag&&!(e.key.length===1&&!/[a-z0-9]/i.test(e.key)))return; // Mac Option combos (@ € | [ ] { } ~ \) have no AltGraph state in Safari
  if(e.key==='Backspace'&&S().errorMode==='backspace'){
    e.preventDefault();
    if(wrong.length&&!done){wrong.pop();const i=pos+wrong.length;spans[i].className='c';spans[i].textContent=spans[i].dataset.o;mark()}
    return;
  }
  if(e.key.length!==1)return;
  e.preventDefault();
  if(done)return;
  const now=performance.now();
  if(isTimed()&&started)updateTimer(now);
  if(!started){started=true;startT=now;lastT=now;activeMs=0;prewarm();if(isTimed())startTimed(now)}
  const exp=text[pos];
  // space skips the rest of the word
  if(e.key===' '&&exp!==' '&&S().spaceSkips&&pos>0&&text[pos-1]!==' '){
    let j=text.indexOf(' ',pos);if(j<0)j=text.length-1;
    for(let i=pos;i<=j&&i<spans.length;i++)spans[i].className='c skip';
    pos=j+1;tick(now);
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
  if(ok&&S().shiftRule&&!COARSE){
    const side=shiftSide(exp);
    if(side&&EITHER_SHIFT.test(exp)){
      if(!shiftDown.ShiftLeft&&!shiftDown.ShiftRight){ok=false;shiftWrong=true}
    }else if(side){
      const other=side==='ShiftLeft'?'ShiftRight':'ShiftLeft';if(!shiftDown[side]||shiftDown[other]){ok=false;shiftWrong=true;if(keyEls[side]){keyEls[side].classList.add('hint');setTimeout(()=>keyEls[side].classList.remove('hint'),700)}}
    }
  }
  const pk=pairKey(pos);
  total++;
  const st=les[exp]||(les[exp]=[0,0,0,0]);
  const mm=charMap[e.key],kel=mm?keyEls[mm.k]:null;
  if(ok){
    const dt=now-lastT;st[0]++;if(dt<2500){st[2]+=dt;st[3]++}
    if(pk){const q=lesP[pk]||(lesP[pk]=[0,0,0]);q[0]++;q[2]+=Math.min(dt,2500)}
    tick(now);correct++;
    spans[pos].className='c '+(curErr?'fixed':'ok');curErr=false;
    if((prof().cursorfx||'steady')==='comet'){const js=spans[pos];js.classList.add('just');setTimeout(()=>js.classList.remove('just'),400)}
    pos++;
    lit(kel,'press');logoLit(e.key,false);sndOk();
    if(pos>=text.length)finish(now);else mark();
  }else{
    errors++;st[1]++;sndErr();
    if(pk){const q=lesP[pk]||(lesP[pk]=[0,0,0]);q[1]++}
    lit(kel,'pressbad');logoLit(e.key,true);
    if(S().errorMode==='backspace'){
      wrong.push(e.key);spans[pos].className='c bad';spans[pos].textContent=e.key===' '?'·':e.key;
      if(shiftWrong){const sn=shiftName(exp);$('shiftNote').textContent='Wrong Shift. Delete the red letter with Backspace, then use '+(sn==='either'?'either Shift':'the '+sn+' Shift')+'.'}else mark();
    }else if(S().errorMode==='stop'){
      curErr=true;spans[pos].classList.add('bad');const sp=spans[pos];setTimeout(()=>sp.classList.remove('bad'),180);
      if(shiftWrong){const sn=shiftName(exp);$('shiftNote').textContent='Wrong Shift. Use '+(sn==='either'?'either Shift':'the '+sn+' Shift')+' for this one.'}
    }else{
      spans[pos].className='c bad';pos++;tick(now);
      if(pos>=text.length)finish(now);else mark();
    }
  }
}
function onKeyUp(e){if(e.code==='ShiftLeft'||e.code==='ShiftRight'){shiftDown[e.code]=false;keyEls[e.code].classList.remove('press')}}

function finish(now){
  if(done)return;
  done=true;mark();
  if(timedTimer){clearInterval(timedTimer);timedTimer=null}
  // the general test is measured by its clock; a lesson is measured by the time you actually typed
  const ms=isTimed()?Math.min(Math.max(now-startT,500),testSecs()*1000):Math.max(activeMs,500),min=ms/60000;
  const wpm=(correct/5)/min;
  const acc=total?100*(total-errors)/total:0;
  const score=Math.round(wpm*Math.pow(acc/100,3)*100);
  const prev=state.history[state.history.length-1];
  const chars=isTimed()?Math.max(pos,1):text.length;
  const ent={t:Date.now(),wpm:+wpm.toFixed(1),acc:+acc.toFixed(2),score,chars,ms:Math.round(ms),mode:S().mode,l:les};
  if(isTimed())ent.sec=testSecs();
  if(Object.keys(lesP).length)ent.p=lesP;
  const firstToday=firstOfDay(ent.t);
  state.history.push(ent);
  if(state.history.length>2000)state.history.shift();
  const old=state.history[state.history.length-301];if(old&&old.p)delete old.p;
  const gain=coinsFor(ent),bonus=firstToday?DAILY_BONUS:0;
  const boost=boosterActive(),bpct=badgeBonusPct();
  // The badge bonus and the booster multiply the whole payout. A share of a coin that does not
  // divide evenly is kept in state.coinFrac (hundredths of a coin) and paid with the next test,
  // so rounding never eats a fraction.
  const units=(gain+bonus)*(100+bpct)*(boost?2:1)+Math.max(0,state.coinFrac||0);
  const won=Math.floor(units/100);
  state.coinFrac=units-won*100;
  ent.cv=COIN_RULE;
  if(won>0){state.earned=(state.earned||0)+won;syncCoins();state.walletAt=Date.now();ent.coins=won;if(boost)ent.bx=1}
  autoAdjust();
  const saved=ensureFreezes();
  const reward=streakRewards();
  render(prev);renderProfile();
  if(won>0||reward.length){
    const bits=[];
    if(bonus)bits.push(bonus+' daily');
    if(bpct)bits.push('badges +'+bpct+'%');
    if(boost)bits.push('2×');
    reward.forEach(r=>bits.push(r));
    const head=won>0?'+'+won+' coin'+(won===1?'':'s'):'Streak reward';
    toast(head+(bits.length?' ('+bits.join(', ')+')':'')+(won>0?' · '+(state.coins||0)+' total':'')+(saved?' · streak saved':''));
  }
  else if(saved)toast('Streak freeze used - your streak is safe');
  if(view==='practice')newLesson();
  // saving and syncing run after the next lesson is already on screen, so there is no pause between tests
  setTimeout(()=>{save();pushSoon()},0);
}
// The target is what every test is measured against, and it also decides what a test pays. It follows
// the speed you actually type at 95% accuracy or better: when most of the last N tests are that
// accurate and their middle speed is above the target, the target rises to that speed.
// 2027-01-02: the old rule raised it only when 70% of the tests were both at target speed and 95%
// accurate, and lowered it whenever they were not - so a fast but sloppy run knocked it down (hers
// fell to 16 wpm) and a careful typist who was still under the target never got it raised at all.
// The automatic adjustment now only ever raises it: being slower than your target is what a target is
// for, and a lower target pays more coins for the same test, so nothing lowers it by itself. A target
// she or he sets in Settings still stands until a run of accurate, faster tests lifts it again.
// The fastest this alphabet has ever been typed at 95% accuracy or better, letter by letter.
// It is the keybr idea: a letter is "learned" when it has once been typed at the target speed
// with good accuracy, and the bar for the whole alphabet is the slowest of those bests.
function bestLetterSpeeds(){
  const best={};
  state.history.slice(-300).forEach(x=>{
    const l=x.l;if(!l)return;
    for(const ch in l){
      const a=l[ch];if(!a||a[3]<3||a[2]<=0)continue;
      const n=a[0],e=a[1];if(n+e<=0||n/(n+e)<0.95)continue;
      const sp=12000/(a[2]/a[3]),k=ch.toLowerCase();
      if(!(best[k]>=sp))best[k]=sp;
    }
  });
  return best;
}
function targetLimiter(){
  const K=S().allKeys?ORDER.length:UK(),best=bestLetterSpeeds();
  let low=null,ch=null;
  ORDER.slice(0,K).forEach(k=>{const v=best[k];if(v==null)return;if(low===null||v<low){low=v;ch=k}});
  return low===null?null:{ch,wpm:low};
}
function autoAdjust(){
  if(!S().autoAdjust)return;
  const N=Math.max(3,S().autoN),h=state.history;
  if(h.length-(state.adjAt||0)<N)return;
  state.adjAt=h.length;
  const last=h.slice(-N);
  // a sloppy run never moves the bar
  if(last.filter(x=>x.acc>=95).length/N<0.7)return;
  const lim=targetLimiter();if(!lim)return;
  // the target only rises to the speed every unlocked letter has already reached once, and never
  // by more than 5 wpm at a time, so it climbs with the alphabet instead of outrunning it
  const next=Math.min(150,Math.floor(lim.wpm),S().targetWpm+5);
  if(next<=S().targetWpm)return;
  S().targetWpm=next;state.settingsAt=Date.now();
}
function delta(el,diff,unit,digits){
  if(diff===null){el.textContent='';return}
  const up=diff>=0;el.className=up?'up':'down';
  el.textContent='('+(up?'↑':'↓')+Math.abs(diff).toFixed(digits)+unit+')';
}
// Practice time is the time actually spent typing a test, not time in the browser.
// Entries saved before this change were timed as wall clock from the first to the last
// keystroke, so a test left open counted all the idle time; those are rebuilt here from
// the per-key timings, where every gap is already capped at IDLE_CAP.
function typingMs(x){
  let s=0;const l=x&&x.l;
  if(l)for(const k in l){const a=l[k];if(a&&a[2]>0)s+=a[2]}
  return s;
}
function durMs(x){
  if(!x)return 0;
  const ms=x.ms||0;
  if(x.sec)return Math.min(ms,x.sec*1000+500); // a timed test is as long as its clock
  const act=typingMs(x);
  if(act>0)return ms>act*1.5+8000?Math.max(act,500):ms;
  const chars=x.chars||0;
  return Math.min(ms,Math.max(chars*2500+8000,2000));
}
// A test's speed with the same pause cap. Entries saved before 29 Dec were timed by the
// wall clock, so a test with a pause in it also recorded a speed far too low; that fed
// the target speed and dragged it down. Rebuilt here from the per-key timings.
function wpmOf(x){
  if(!x)return 0;
  const ms=x.ms||0,real=durMs(x);
  if(!ms||!real||real>=ms)return x.wpm||0;
  let ok=0;const l=x.l||{};
  for(const k in l){const a=l[k];if(a&&a[0]>0)ok+=a[0]}
  return ok>0?(ok/5)/(real/60000):(x.wpm||0);
}
function todayStart(){const d=new Date();d.setHours(0,0,0,0);return d.getTime()}
function render(prev){
  const h=state.history,last=h[h.length-1];
  $('mCount').textContent=h.length;
  const t0=todayStart();let tm=0;h.forEach(x=>{if(x.t>=t0)tm+=durMs(x)});
  const mins=tm>0?Math.max(1,Math.round(tm/60000)):0;
  $('mToday').textContent=mins+(S().dailyGoal?' / '+S().dailyGoal:'')+' min';
  if(!last){['mSpeed','mAcc','mScore'].forEach(i=>$(i).textContent='-');['dSpeed','dAcc','dScore'].forEach(i=>$(i).textContent='');return}
  $('mSpeed').textContent=last.wpm.toFixed(1)+' wpm';
  $('mAcc').textContent=last.acc.toFixed(1)+'%';
  $('mScore').textContent=last.score.toLocaleString('en-US');
  if(!prev&&h.length>1)prev=h[h.length-2];
  delta($('dSpeed'),prev?last.wpm-prev.wpm:null,'',1);
  delta($('dAcc'),prev?last.acc-prev.acc:null,'%',2);
  delta($('dScore'),prev?last.score-prev.score:null,'',0);
}


// ---- Profile, coins, badges, streak
const BADGES=[
 {id:'starter',name:'Starter',glyph:'\u2328',price:0,bonus:0,ring:'#8a7173'},
 {id:'ember',name:'Ember',glyph:'\ud83d\udd25',price:150,bonus:5,ring:'#ff6b6b'},
 {id:'bolt',name:'Bolt',glyph:'\u26a1',price:400,bonus:6,ring:'#f5c542'},
 {id:'crown',name:'Crown',glyph:'\ud83d\udc51',price:900,bonus:7,ring:'#f0b429'},
 {id:'laurel',name:'Laurel',glyph:'\ud83c\udfc6',price:1600,bonus:8,ring:'#c98bff'},
 {id:'diamond',name:'Diamond',glyph:'\ud83d\udc8e',price:2600,bonus:9,ring:'#6bd6ff'},
 {id:'nova',name:'Nova',glyph:'\ud83c\udf1f',price:4000,bonus:10,ring:'#ffd166'},
 {id:'nebula',name:'Nebula',glyph:'\ud83c\udf0c',price:6000,bonus:11,ring:'#b388ff'},
 {id:'legend',name:'Legend',glyph:'\ud83c\udfc5',price:9000,bonus:12,ring:'#ff5a7a'},
 {id:'valentine',name:"Valentine's greatest love",glyph:'\u2764\ufe0f',price:64000,bonus:13,ring:'#ff4d88'}
];
const FLAME='<svg class="flame" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c0 0-6.2 6.6-6.2 11.6a6.2 6.2 0 0 0 12.4 0C18.2 8.6 12 2 12 2z"/><path class="in" d="M12 9.6c0 0-2.6 3.1-2.6 5.2a2.6 2.6 0 0 0 5.2 0C14.6 12.7 12 9.6 12 9.6z"/></svg>';
const THEMES=[
 {id:'ember',name:'Ember',price:0,sw:['#1d1214','#2b171a','#ff6b6b']},
 {id:'midnight',name:'Midnight',price:300,sw:['#0e1420','#161f2e','#5b9dff']},
 {id:'forest',name:'Forest',price:300,sw:['#0f1612','#16201a','#5fd08a']},
 {id:'grape',name:'Grape',price:400,sw:['#14101d','#1c1728','#b07bff']},
 {id:'mono',name:'Mono',price:250,sw:['#141516','#1d1f21','#b9c0c6']},
 {id:'paper',name:'Paper',price:600,sw:['#f7f3ec','#efe9df','#c0392b']}
];
const LAYOUTS=[
 {id:'classic',name:'Classic',price:0,d:'Header, numbers, text, keyboard - the normal page.'},
 {id:'focus',name:'Focus',price:450,d:'No numbers or letter chips, big centred text. Just you and the words.'},
 {id:'wide',name:'Wide',price:450,d:'Wider page and larger text, made for a big screen.'},
 {id:'compact',name:'Compact',price:350,d:'Everything smaller and tighter, so more text fits on a small phone.'}
];

// ---- Shop extras (2026-12-29): a double-coins booster, streak freezes, keyboard glow and cursor styles.
// All of them are paid for out of the same coin wallet, and every purchase is written into the wallet
// ledger (state.buys) so a second device cannot buy the same thing twice or spend the same coins again.
const BOOSTER_PRICE=40,BOOSTER_MS=24*3600*1000,BOOSTER_WAIT=7*24*3600*1000;
const FREEZE_PRICE=60,FREEZE_MAX=2;
const GLOWS=[
 {id:'ember',name:'Ember',price:0,sw:['#f3d2a8','#ff6b6b']},
 {id:'ice',name:'Ice',price:150,sw:['#d6f2ff','#5bd6ff']},
 {id:'lime',name:'Lime',price:150,sw:['#e2ffcf','#8ce05b']},
 {id:'violet',name:'Violet',price:200,sw:['#e6d6ff','#b07bff']},
 {id:'gold',name:'Gold',price:250,sw:['#fff0bd','#f5c542']},
 {id:'rainbow',name:'Rainbow',price:450,sw:['#ff6b6b','#f5c542','#5fd08a','#5b9dff']}
];
const GLOWFX=[
 {id:'steady',name:'Steady',price:0,d:'The key lights up and goes out again.'},
 {id:'pulse',name:'Pulse',price:200,d:'The light fades away slowly.'},
 {id:'ripple',name:'Ripple',price:300,d:'A ring spreads out from the key.'},
 {id:'neon',name:'Neon',price:400,d:'A bright outline that lingers.'},
 {id:'comet',name:'Comet',price:500,d:'The key before it keeps glowing too.'}
];
const CURSORFX=[
 {id:'steady',name:'Steady',price:0,d:'A plain block, box, line or underline.'},
 {id:'pulse',name:'Pulse',price:150,d:'The cursor breathes.'},
 {id:'neon',name:'Neon',price:250,d:'The cursor glows.'},
 {id:'comet',name:'Comet',price:350,d:'The letter you just typed keeps a fading tint.'},
 {id:'rainbow',name:'Rainbow',price:450,d:'The cursor slowly changes colour.'}
];
function glowById(id){return GLOWS.filter(x=>x.id===id)[0]||GLOWS[0]}
function glowFxById(id){return GLOWFX.filter(x=>x.id===id)[0]||GLOWFX[0]}
function cursorFxById(id){return CURSORFX.filter(x=>x.id===id)[0]||CURSORFX[0]}
function priceOf(k){
  const i=String(k).indexOf(':');if(i<0)return 0;
  const t=String(k).slice(0,i),id=String(k).slice(i+1);
  if(t==='badge')return badgeById(id).price||0;
  if(t==='theme')return themeById(id).price||0;
  if(t==='layout')return layoutById(id).price||0;
  if(t==='glow')return glowById(id).price||0;
  if(t==='glowfx')return glowFxById(id).price||0;
  if(t==='cursorfx')return cursorFxById(id).price||0;
  if(t==='booster')return BOOSTER_PRICE;
  if(t==='freeze')return FREEZE_PRICE;
  return 0;
}
function sumPrices(o){let n=0;for(const k in o)n+=priceOf(k);return n}
function ownsTheme(id){return (state.themes||['ember']).indexOf(id)>=0}
function ownsLayout(id){return (state.layouts||['classic']).indexOf(id)>=0}
function themeById(id){return THEMES.filter(x=>x.id===id)[0]||THEMES[0]}
function layoutById(id){return LAYOUTS.filter(x=>x.id===id)[0]||LAYOUTS[0]}
function applyStyle(){
  const p=prof();
  const t=ownsTheme(p.theme)?p.theme:'ember',l=ownsLayout(p.layout)?p.layout:'classic';
  const g=(p.glow==='ember'||owns('glow:'+p.glow))?p.glow:'ember';
  const gf=(p.glowfx==='steady'||owns('glowfx:'+p.glowfx))?p.glowfx:'steady';
  const cf=(p.cursorfx==='steady'||owns('cursorfx:'+p.cursorfx))?p.cursorfx:'steady';
  document.body.setAttribute('data-theme',t);
  document.body.setAttribute('data-layout',l);
  document.body.setAttribute('data-glow',g);
  document.body.setAttribute('data-glowfx',gf);
  document.body.setAttribute('data-cursorfx',cf);
}
function escA(t){return String(t||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
// One badge is personal: on his own account the free starter badge is his, with a cherry.
// Cosmetic only - same id, same price (free), same bonus, same shop slot; only the picture,
// the label and the ring change. Everyone else, Anna included, keeps the plain starter badge.
const STARTER_FOR={valentin:{name:"Anna's greatest lover",glyph:'\ud83c\udf52',ring:'#c9184a'}};
function acctName(){try{const c=JSON.parse(localStorage.getItem('valentyping.sync')||'null');return String((c&&c.name)||'').toLowerCase()}catch(e){return ''}}
// One account's target speed is set by hand. The target decides what a test pays, and the
// automatic adjustment lowers it whenever fewer than 70% of the last 10 tests reach it with
// 95% accuracy - so a run of quick but sloppy tests drags it down and every test then pays
// more than it should. Applied once per account: if she changes the target in Settings
// afterwards, that stands.
const FIXED_TARGET={anna:{wpm:40,auto:false}};
// 2027-01-02: she was given that fixed 40 with the automatic adjustment switched off because the
// adjustment only ever dragged the target down. The rule now only raises the target, to the speed she
// really types at 95% accuracy, so the adjustment goes back on for her once. Her target itself is left
// as it is - whatever it says now is what she has.
const AUTO_ADJUST_ON={anna:1};
// Monkeytype's default: a wrong key is marked and typing carries on. His account gets that
// once, because that is the setting he wants to try; he can change it back in Settings.
const FIXED_ERROR={valentin:{mode:'continue'}};
function applyFixedTarget(){
  let changed=false;
  const f=FIXED_TARGET[acctName()];
  if(f&&!S().tgtFix){S().targetWpm=f.wpm;S().autoAdjust=f.auto;S().tgtFix=1;changed=true}
  if(AUTO_ADJUST_ON[acctName()]&&S().tgtFix===1&&!S().tgtFix2){S().autoAdjust=true;S().tgtFix2=1;changed=true}
  const e=FIXED_ERROR[acctName()];
  if(e&&!S().errFix){S().errorMode=e.mode;S().errFix=1;changed=true}
  if(changed){S().settingsAt=Date.now();save()}
  return changed;
}
function badgeById(id){
  let b=BADGES.filter(x=>x.id===id)[0]||BADGES[0];
  if(b.id==='starter'){const o=STARTER_FOR[acctName()];if(o)b=Object.assign({},b,o)}
  return b;
}
function prof(){if(!state.profile)state.profile=Object.assign({},PROF_DEF);return state.profile}
// The wallet keeps what was earned and a ledger of what was bought. Coins are the difference, so two
// devices that spend at the same time end up with one purchase per item instead of spending twice.
function buys(){if(!state.buys||typeof state.buys!=='object')state.buys={};return state.buys}
function owns(k){return !!buys()[k]}
function walletCoins(){return Math.max(0,(state.earned||0)-sumPrices(buys()))}
function syncCoins(){state.coins=walletCoins();return state.coins}
function buyItem(k,price){
  if(owns(k))return false;
  if((state.coins||0)<(price||0))return false;
  buys()[k]=Date.now();syncCoins();state.walletAt=Date.now();
  return true;
}
function boosterActive(){return (state.boosterUntil||0)>Date.now()}
function boosterReadyAt(){return (state.boosterBoughtAt||0)+BOOSTER_WAIT}
function leftTxt(ms){
  if(ms<=0)return '';
  const m=Math.ceil(ms/60000),h=Math.floor(m/60),d=Math.floor(h/24);
  if(d>0)return d+' d '+(h%24)+' h';
  if(h>0)return h+' h '+(m%60)+' min';
  return Math.max(1,m)+' min';
}
function freezeBought(){const b=buys();let n=0;for(const k in b)if(String(k).indexOf('freeze:')===0)n++;return n}
// Freezes bought in the shop plus the ones a streak handed out, minus the ones already used.
function freezeLeft(){return Math.max(0,freezeBought()+(state.freeFreezes||0)-(state.frozenDays||[]).length)}
function freeFreezes(){return Math.max(0,state.freeFreezes||0)}
// A single missed day is bridged by a freeze the next time you type, so a one-day gap never kills the
// streak. Two or more days in a row are a real break: a freeze is not burned on a streak it cannot save.
function ensureFreezes(){
  let budget=freezeLeft();if(budget<=0)return 0;
  const days=Array.from(new Set((state.history||[]).map(x=>dayStartOf(x.t)))).sort((a,b)=>a-b);
  if(days.length<2)return 0;
  const frozen=new Set(state.frozenDays||[]);let used=0;
  for(let i=days.length-1;i>0&&budget>0;i--){
    if(Math.round((days[i]-days[i-1])/86400000)===2){
      const missed=days[i-1]+86400000;
      if(!frozen.has(missed)){frozen.add(missed);budget--;used++}
    }
  }
  if(used>0){
    state.frozenDays=Array.from(frozen).sort((a,b)=>a-b);
    state.walletAt=Date.now();save();pushSoon();
  }
  return used;
}
// ---- Streak rewards (2027-01-02): a long streak pays for itself. Every 14 days in a row earns one
// free streak freeze, every 30 days pays a flat number of coins (not a percentage). Each milestone pays
// once: streakFreezeAt and streakCoinAt hold the last one paid, so a reload, a second device or a merge
// cannot pay the same day twice. A streak that breaks starts over and its milestones pay again.
const STREAK_FREEZE_EVERY=14,STREAK_COIN_EVERY=30,STREAK_COIN_BONUS=100;
function streakRewards(){
  const days=streakInfo().days;
  // a shorter streak than last time means it broke: the milestones are open again
  if(days<(state.streakAt||0)){state.streakAt=0;state.streakFreezeAt=0;state.streakCoinAt=0}
  const got=[];
  const fMark=Math.floor(days/STREAK_FREEZE_EVERY)*STREAK_FREEZE_EVERY;
  if(fMark>(state.streakFreezeAt||0)){
    const n=(fMark-(state.streakFreezeAt||0))/STREAK_FREEZE_EVERY;
    state.freeFreezes=freeFreezes()+n;state.streakFreezeAt=fMark;
    got.push(n+(n===1?' free streak freeze':' free streak freezes'));
  }
  const cMark=Math.floor(days/STREAK_COIN_EVERY)*STREAK_COIN_EVERY;
  if(cMark>(state.streakCoinAt||0)){
    const n=(cMark-(state.streakCoinAt||0))/STREAK_COIN_EVERY;
    state.earned=(state.earned||0)+n*STREAK_COIN_BONUS;state.streakCoinAt=cMark;
    state.walletAt=Date.now();syncCoins();
    got.push('+'+n*STREAK_COIN_BONUS+' coins');
  }
  state.streakAt=days;
  if(got.length){state.walletAt=Date.now();save();pushSoon()}
  return got;
}
function ownsBadge(id){return (state.badges||['starter']).indexOf(id)>=0}
// Every badge you buy adds its own percentage to what a test pays from then on: +5% for Ember, one
// point more for each badge above it, +13% for Valentine. The free Starter badge does not count.
// Only badges count, never themes or layouts, and nothing is paid retroactively: the bonus applies
// to tests typed after the badge was bought.
// 2026-12-30: this used to be a flat +3% each. With the badge prices doubling at every step that
// could never pay for the badge it came with - buying every badge was 65% slower to the top badge
// than buying none, and only Ember, Bolt and Crown ever paid themselves back. The numbers below are
// tuned so that buying a badge as soon as you can afford it always beats saving the coins: every
// badge, Valentine included, arrives about 13% sooner that way, at 3, 10 or 30 tests a day.
function badgeBonus(b){return b.price>0?(b.bonus||0):0}
function badgeBonusPct(){return BADGES.reduce((n,b)=>n+(ownsBadge(b.id)?badgeBonus(b):0),0)}
function badgeBonusMax(){return BADGES.reduce((n,b)=>n+badgeBonus(b),0)}
function badgeHtml(b,small){
  return '<span class="badge'+(small?' sm':'')+'" style="box-shadow:0 0 0 2px '+b.ring+';border-color:'+b.ring+'">'+b.glyph+'</span>';
}
function streakInfo(){
  const typed=new Set(state.history.map(x=>dayStartOf(x.t)));
  const days=new Set(typed);
  (state.frozenDays||[]).forEach(t=>days.add(t));
  const t0=todayStart();const d=new Date(t0);
  if(!days.has(t0))d.setDate(d.getDate()-1);
  let n=0;while(days.has(d.getTime())){n++;d.setDate(d.getDate()-1)}
  return{days:n,today:typed.has(t0),frozen:(state.frozenDays||[]).length};
}
// Coins pay for quality, not for volume: a test has to reach 90% accuracy to pay at all.
// A perfect test at target speed pays 6, from 2 at 90% up to 9 if you are also faster than
// target, so coins come slowly and the badges stay something to work for.
const DAILY_BONUS=3;
// The first finished test of a day pays a small bonus on top of the accuracy payout, whatever
// its accuracy, so opening the site for a single test is worth something.
function firstOfDay(t){const d0=dayStartOf(t);return !state.history.some(x=>dayStartOf(x.t)===d0)}
function coinsFor(ent){
  const acc=ent.acc||0;
  if(acc<90)return 0;
  const q=0.35+0.65*Math.min(1,Math.max(0,(acc-90)/10));
  const sp=Math.min(1.5,Math.max(0,(ent.wpm||0)/(S().targetWpm||30)));
  return Math.round(sp*q*6);
}
// Coins and badges only arrived today, so tests typed before them never earned anything. Each
// earlier test that paid nothing is credited once at the new accuracy rate - 2 coins at 90% up
// to 6 at 100%, no speed factor - and is marked so no device credits the same tests twice.
const COIN_RULE=2;
function migrateCoins(){
  if((state.coinRule||0)>=COIN_RULE)return 0;
  let add=0;
  (state.history||[]).forEach(x=>{
    if((x.cv||0)>=COIN_RULE)return;
    if(!(x.coins>0)){const acc=x.acc||0;if(acc>=90)add+=Math.round((0.35+0.65*Math.min(1,(acc-90)/10))*6)}
    x.cv=COIN_RULE;
  });
  // a test already typed today came before the daily bonus existed
  if((state.history||[]).some(x=>dayStartOf(x.t)===todayStart()))add+=DAILY_BONUS;
  state.coinRule=COIN_RULE;
  if(add>0){state.earned=(state.earned||0)+add;state.coins=(state.coins||0)+add;state.walletAt=Date.now()}
  return add;
}
// Coins and badges arrived before the wallet kept a ledger of purchases, so every item a device already
// owns is written into the ledger once, and the earned total becomes coins plus what those items cost.
function migrateLedger(){
  if((state.ledger||0)>=2)return 0;
  const b=buys();
  (state.badges||[]).forEach(id=>{const x=badgeById(id);if(x.price>0&&!b['badge:'+id])b['badge:'+id]=0});
  (state.themes||[]).forEach(id=>{const x=themeById(id);if(x.price>0&&!b['theme:'+id])b['theme:'+id]=0});
  (state.layouts||[]).forEach(id=>{const x=layoutById(id);if(x.price>0&&!b['layout:'+id])b['layout:'+id]=0});
  state.earned=(state.coins||0)+sumPrices(b);
  state.ledger=2;
  syncCoins();
  return state.earned;
}
function renderProfile(){
  const p=prof(),s=streakInfo();
  const pb=$('profBadge');if(pb)pb.innerHTML=badgeHtml(badgeById(p.badge),true);
  const pn=$('profName');if(pn)pn.textContent=p.name||'Profile';
  const st=$('streak');
  if(st){st.innerHTML=FLAME+'<b>'+s.days+'</b>';
    const nf=STREAK_FREEZE_EVERY-s.days%STREAK_FREEZE_EVERY,nc=STREAK_COIN_EVERY-s.days%STREAK_COIN_EVERY;
    st.title=s.days?(s.days+' day'+(s.days===1?'':'s')+' in a row'+(s.today?'':' - nothing typed yet today')+' · free streak freeze in '+nf+' day'+(nf===1?'':'s')+' · '+STREAK_COIN_BONUS+' coins in '+nc+' day'+(nc===1?'':'s')):'Type one test to start a streak';
    st.classList.toggle('faded',s.days>0&&!s.today)}
  const bc=$('boostChip');
  if(bc){const on=boosterActive();bc.classList.toggle('hidden',!on);bc.title=on?'Double coins active until '+new Date(state.boosterUntil).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):''}
}
let toastT=null;
function toast(t){const el=$('toast');if(!el)return;el.textContent=t;el.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('on'),2000)}
function openProfile(){
  const p=prof(),s=streakInfo(),coins=state.coins||0;
  const bpct=badgeBonusPct();
  const bLeft=boosterActive()?Math.max(0,(state.boosterUntil||0)-Date.now()):0;
  const bNext=Math.max(0,boosterReadyAt()-Date.now());
  const fl=freezeLeft();
  let html='<h2>Profile</h2>';
  html+='<div class="profrow">'+badgeHtml(badgeById(p.badge))+
    '<div style="flex:1"><label class="plabel">Profile name</label><input id="pName" maxlength="24" placeholder="Your name" value="'+escA(p.name)+'"></div></div>';
  html+='<div class="wallet"><div><label>Coins</label><b>'+coins+'</b></div><div><label>Streak</label><b>'+FLAME+' '+s.days+'</b></div><div><label>Boost</label><b>'+(bLeft?'2×':'off')+'</b></div><div><label>Freezes</label><b title="Bought ones and the ones your streak earned">'+fl+'</b></div><div><label>Badge bonus</label><b title="A little more for every badge you own">'+(bpct?'+'+bpct+'%':'0%')+'</b></div></div>';
  html+='<p class="legend">Coins come from quality, not volume. A test pays only from 90% accuracy up: 2 coins at 90% and 6 at 100% when you type at your target speed, up to 9 if you are also faster than target. Below 90% accuracy pays nothing. The first test of each day also pays 3 coins, whatever its accuracy. A double-coins booster doubles both for 24 hours. Every badge you buy adds its own share to all of it from then on - +5% for Ember, one point more for each badge above it, +13% for Valentine, +'+badgeBonusMax()+'% with all of them (the free Starter badge does not count) - and a fraction of a coin that does not divide evenly is carried to your next test. A streak pays for itself too: one free streak freeze for every 14 days in a row, and '+STREAK_COIN_BONUS+' coins for every 30.</p>';

  html+='<h3>Boosters</h3><div class="shopgrid">';
  let bb;
  if(bLeft>0)bb='<button disabled>Active</button>';
  else if(bNext>0)bb='<button disabled>Refills in '+leftTxt(bNext)+'</button>';
  else bb='<button data-buybooster'+(coins>=BOOSTER_PRICE?'':' disabled')+'>Buy</button>';
  html+='<div class="stylecard'+(bLeft>0?' eq':'')+'"><span class="ic">2×</span><div class="sn">Double coins</div><div class="sp">'+BOOSTER_PRICE+' coins · 24 h</div>'+bb+'<div class="fx">'+(bLeft?leftTxt(bLeft)+' left':(bNext?'Back in '+leftTxt(bNext):'One per week'))+'</div></div>';
  const fbtn=freezeBought()>=FREEZE_MAX?'<button disabled>Full</button>':'<button data-buyfreeze'+(coins>=FREEZE_PRICE?'':' disabled')+'>Buy</button>';
  html+='<div class="stylecard"><span class="ic">&#10052;</span><div class="sn">Streak freeze</div><div class="sp">'+FREEZE_PRICE+' coins</div>'+fbtn+'<div class="fx">'+fl+' ready'+(freeFreezes()?' · '+freeFreezes()+' from your streak':'')+' · saves one missed day</div></div>';
  html+='</div>';

  const maxPct=badgeBonusMax();
  html+='<h3>Badges</h3><p class="legend">Every badge you buy adds its own share to what every test pays: +'+badgeBonus(BADGES[1])+'% for Ember, one point more for each badge above it, +'+badgeBonus(BADGES[BADGES.length-1])+'% for Valentine, so all of them together add '+maxPct+'%. Buying them as you can afford them works out ahead of saving up. Starter is free and does not count.</p><div class="badges">';
  BADGES.forEach(b0=>{
    const b=badgeById(b0.id);
    const has=ownsBadge(b.id),eq=p.badge===b.id;
    let btn;
    if(eq)btn='<button disabled>Equipped</button>';
    else if(has)btn='<button data-equip="'+b.id+'">Equip</button>';
    else btn='<button data-buy="'+b.id+'"'+(coins>=b.price?'':' disabled')+'>Buy</button>';
    html+='<div class="badgecard'+(eq?' eq':'')+'">'+badgeHtml(b)+'<div class="bn">'+b.name+'</div><div class="bp">'+(b.price?b.price+' coins · +'+badgeBonus(b)+'%':'Free')+'</div>'+btn+'</div>';
  });
  html+='</div>';
  html+='<h3>Colours</h3><p class="legend">Themes recolour the whole site. Buy one once, switch whenever you like.</p><div class="shopgrid">';
  THEMES.forEach(t=>{
    const has=ownsTheme(t.id),eq=p.theme===t.id;
    let btn;
    if(eq)btn='<button disabled>In use</button>';
    else if(has)btn='<button data-usetheme="'+t.id+'">Use</button>';
    else btn='<button data-buytheme="'+t.id+'"'+(coins>=t.price?'':' disabled')+'>Buy</button>';
    html+='<div class="stylecard'+(eq?' eq':'')+'"><span class="sw">'+t.sw.map(c=>'<i style="background:'+c+'"></i>').join('')+'</span><div class="sn">'+t.name+'</div><div class="sp">'+(t.price?t.price+' coins':'Free')+'</div>'+btn+'</div>';
  });
  html+='</div><h3>Layouts</h3><p class="legend">Layouts change how the page is arranged, not the colours.</p><div class="shopgrid">';
  LAYOUTS.forEach(l=>{
    const has=ownsLayout(l.id),eq=p.layout===l.id;
    let btn;
    if(eq)btn='<button disabled>In use</button>';
    else if(has)btn='<button data-uselayout="'+l.id+'">Use</button>';
    else btn='<button data-buylayout="'+l.id+'"'+(coins>=l.price?'':' disabled')+'>Buy</button>';
    html+='<div class="stylecard'+(eq?' eq':'')+'" title="'+escA(l.d)+'"><span class="lay p-'+l.id+'"><i></i><i></i><i></i><i></i></span><div class="sn">'+l.name+'</div><div class="sp">'+(l.price?l.price+' coins':'Free')+'</div>'+btn+'</div>';
  });
  html+='</div>';

  html+='<h3>Keyboard glow</h3><p class="legend">The colour a key lights up in when you press it.</p><div class="shopgrid">';
  GLOWS.forEach(g=>{
    const has=(g.id==='ember'||owns('glow:'+g.id)),eq=(p.glow||'ember')===g.id;
    let btn;
    if(eq)btn='<button disabled>In use</button>';
    else if(has)btn='<button data-useglow="'+g.id+'">Use</button>';
    else btn='<button data-buyglow="'+g.id+'"'+(coins>=g.price?'':' disabled')+'>Buy</button>';
    html+='<div class="stylecard'+(eq?' eq':'')+'"><span class="sw">'+g.sw.map(c=>'<i style="background:'+c+'"></i>').join('')+'</span><div class="sn">'+g.name+'</div><div class="sp">'+(g.price?g.price+' coins':'Free')+'</div>'+btn+'</div>';
  });
  html+='</div><h3>Glow effect</h3><p class="legend">How the light behaves after a key is pressed.</p><div class="shopgrid">';
  GLOWFX.forEach(g=>{
    const has=(g.id==='steady'||owns('glowfx:'+g.id)),eq=(p.glowfx||'steady')===g.id;
    let btn;
    if(eq)btn='<button disabled>In use</button>';
    else if(has)btn='<button data-useglowfx="'+g.id+'">Use</button>';
    else btn='<button data-buyglowfx="'+g.id+'"'+(coins>=g.price?'':' disabled')+'>Buy</button>';
    html+='<div class="stylecard'+(eq?' eq':'')+'" title="'+escA(g.d)+'"><span class="demo gl-'+g.id+'">A</span><div class="sn">'+g.name+'</div><div class="sp">'+(g.price?g.price+' coins':'Free')+'</div>'+btn+'</div>';
  });
  html+='</div><h3>Cursor</h3><p class="legend">The cursor shape is in Settings. These change how it looks.</p><div class="shopgrid">';
  CURSORFX.forEach(g=>{
    const has=(g.id==='steady'||owns('cursorfx:'+g.id)),eq=(p.cursorfx||'steady')===g.id;
    let btn;
    if(eq)btn='<button disabled>In use</button>';
    else if(has)btn='<button data-usecursorfx="'+g.id+'">Use</button>';
    else btn='<button data-buycursorfx="'+g.id+'"'+(coins>=g.price?'':' disabled')+'>Buy</button>';
    html+='<div class="stylecard'+(eq?' eq':'')+'" title="'+escA(g.d)+'"><span class="demo cur-'+g.id+'">|</span><div class="sn">'+g.name+'</div><div class="sp">'+(g.price?g.price+' coins':'Free')+'</div>'+btn+'</div>';
  });
  html+='</div>';

  $('profileBody').innerHTML=html;
  $('pName').onchange=()=>{prof().name=$('pName').value.trim().slice(0,24);state.walletAt=Date.now();save();renderProfile();pushSoon()};
  const q=sel=>Array.prototype.slice.call($('profileBody').querySelectorAll(sel));
  q('button[data-buy]').forEach(b=>{
    b.onclick=()=>{
      const id=b.getAttribute('data-buy'),bd=badgeById(id);
      if(ownsBadge(id)||(state.coins||0)<bd.price)return;
      if(!buyItem('badge:'+id,bd.price))return;
      state.badges=(state.badges||['starter']).concat([id]);
      prof().badge=id;
      save();renderProfile();pushSoon();openProfile();
      toast('Unlocked '+bd.name);
    };
  });
  q('button[data-equip]').forEach(b=>{
    b.onclick=()=>{prof().badge=b.getAttribute('data-equip');state.walletAt=Date.now();save();renderProfile();pushSoon();openProfile()};
  });
  q('button[data-buytheme],button[data-usetheme]').forEach(b=>{
    b.onclick=()=>{
      const buy=b.getAttribute('data-buytheme'),use=b.getAttribute('data-usetheme'),id=buy||use;
      if(!id)return;
      const th=themeById(id);
      if(buy){if(ownsTheme(id)||(state.coins||0)<th.price)return;if(!buyItem('theme:'+id,th.price))return;state.themes=(state.themes||['ember']).concat([id])}
      prof().theme=id;applyStyle();save();renderProfile();pushSoon();openProfile();
      if(buy)toast('Unlocked '+th.name);
    };
  });
  q('button[data-buylayout],button[data-uselayout]').forEach(b=>{
    b.onclick=()=>{
      const buy=b.getAttribute('data-buylayout'),use=b.getAttribute('data-uselayout'),id=buy||use;
      if(!id)return;
      const lo=layoutById(id);
      if(buy){if(ownsLayout(id)||(state.coins||0)<lo.price)return;if(!buyItem('layout:'+id,lo.price))return;state.layouts=(state.layouts||['classic']).concat([id])}
      prof().layout=id;applyStyle();save();renderProfile();pushSoon();openProfile();
      if(buy)toast('Unlocked '+lo.name);
    };
  });
  q('button[data-buyglow],button[data-useglow]').forEach(b=>{
    b.onclick=()=>{
      const buy=b.getAttribute('data-buyglow'),use=b.getAttribute('data-useglow'),id=buy||use;
      if(!id)return;
      const g=glowById(id);
      if(buy){if(owns('glow:'+id)||(state.coins||0)<g.price)return;if(!buyItem('glow:'+id,g.price))return}
      prof().glow=id;applyStyle();save();renderProfile();pushSoon();openProfile();
      if(buy)toast('Unlocked '+g.name+' glow');
    };
  });
  q('button[data-buyglowfx],button[data-useglowfx]').forEach(b=>{
    b.onclick=()=>{
      const buy=b.getAttribute('data-buyglowfx'),use=b.getAttribute('data-useglowfx'),id=buy||use;
      if(!id)return;
      const g=glowFxById(id);
      if(buy){if(owns('glowfx:'+id)||(state.coins||0)<g.price)return;if(!buyItem('glowfx:'+id,g.price))return}
      prof().glowfx=id;applyStyle();save();renderProfile();pushSoon();openProfile();
      if(buy)toast('Unlocked '+g.name+' effect');
    };
  });
  q('button[data-buycursorfx],button[data-usecursorfx]').forEach(b=>{
    b.onclick=()=>{
      const buy=b.getAttribute('data-buycursorfx'),use=b.getAttribute('data-usecursorfx'),id=buy||use;
      if(!id)return;
      const g=cursorFxById(id);
      if(buy){if(owns('cursorfx:'+id)||(state.coins||0)<g.price)return;if(!buyItem('cursorfx:'+id,g.price))return}
      prof().cursorfx=id;applyStyle();save();renderProfile();pushSoon();openProfile();
      if(buy)toast('Unlocked '+g.name+' cursor');
    };
  });
  q('button[data-buybooster]').forEach(b=>{
    b.onclick=()=>{
      if(boosterActive()||Date.now()<boosterReadyAt())return;
      if((state.coins||0)<BOOSTER_PRICE)return;
      const now=Date.now();
      if(!buyItem('booster:'+now,BOOSTER_PRICE))return;
      state.boosterBoughtAt=now;state.boosterUntil=now+BOOSTER_MS;
      state.walletAt=Date.now();
      applyStyle();save();renderProfile();pushSoon();openProfile();
      toast('Double coins for 24 h');
    };
  });
  q('button[data-buyfreeze]').forEach(b=>{
    b.onclick=()=>{
      if(freezeBought()>=FREEZE_MAX||(state.coins||0)<FREEZE_PRICE)return;
      if(!buyItem('freeze:'+freezeBought(),FREEZE_PRICE))return;
      ensureFreezes();save();renderProfile();pushSoon();openProfile();
      toast('Streak freeze ready');
    };
  });
  $('profilePanel').classList.remove('hidden');
}

// ---- The general test clock
function updateTimer(now){
  const el=$('timer');if(!el)return;
  if(!isTimed()||view!=='practice'){el.classList.add('hidden');return}
  el.classList.remove('hidden');
  if(!started){el.innerHTML='<b>'+testSecs()+'</b><small>s test - start typing</small>';return}
  const left=Math.max(0,(timedEnd-now)/1000);
  const mins=(now-startT)/60000;
  const wpm=mins>0?(correct/5)/mins:0;
  const acc=total?100*(total-errors)/total:100;
  el.innerHTML='<b>'+Math.ceil(left)+'</b><small>s left</small><span class="tlive">'+wpm.toFixed(0)+' wpm - '+acc.toFixed(0)+'%</span>';
}
function startTimed(now){
  const hint=$('hint');if(hint)hint.textContent='Esc = new test.';
  timedEnd=now+testSecs()*1000;
  if(timedTimer)clearInterval(timedTimer);
  timedTimer=setInterval(()=>{
    const n=performance.now();
    if(!done&&n>=timedEnd)finish(timedEnd);else updateTimer(n);
  },100);
}

// ---- Tabs
const TABS=[['guided','Guided'],['timed','Test'],['words','Words'],['mixed','Text + numbers'],['symbols','Symbols'],['numbers','Numbers'],['quotes','Quotes'],['custom','Custom text'],['progress','Progress'],['stats','Statistics']];
function buildTabs(){
  const t=$('tabs');t.innerHTML='';
  TABS.forEach(([id,label])=>{
    const b=document.createElement('button');b.textContent=label;
    b.className=((id==='stats'||id==='progress')?view===id:(view==='practice'&&S().mode===id))?'on':'';
    b.onclick=()=>{
      if(id==='stats'||id==='progress'){view=id}else{view='practice';S().mode=id;save()}
      showView();
    };
    t.appendChild(b);
  });
}
function showView(){
  buildTabs();
  const st=view!=='practice';
  ['metrics','lbar','textBox','hint','kb','shiftNote','kbHint'].forEach(i=>$(i).classList.toggle('hidden',st||((i==='kb'||i==='shiftNote'||i==='kbHint')&&!S().showKb)));
  $('statsView').classList.toggle('hidden',!st);
  if(view==='stats')renderStats();else if(view==='progress')renderProgress();else{newLesson();if(!COARSE)$('textBox').focus()}
  updateTimer(performance.now());
  fitKb();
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
  const tm=sum(x=>durMs(x));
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
  const val=(x)=>m==='wpm'?x.wpm:m==='acc'?x.acc:m==='score'?x.score:m==='time'?durMs(x)/60000:1;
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

// ---- Progress (weekly graph + slowest letters and letter pairs)
const prog={range:'12w',group:'week'};
function dayStartOf(t){const d=new Date(t);d.setHours(0,0,0,0);return d.getTime()}
function weekStartOf(t){const d=new Date(t);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.getTime()}
function fmtDay(t){const d=new Date(t);return String(d.getDate()).padStart(2,'0')+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'}
function calendarHtml(){
  const mins={};state.history.forEach(x=>{const k=dayStartOf(x.t);mins[k]=(mins[k]||0)+durMs(x)});
  const t0=todayStart();const d=new Date(t0);
  d.setDate(d.getDate()-((d.getDay()+6)%7)); // Monday of this week
  d.setDate(d.getDate()-77);                 // 11 weeks back, 12 columns in total
  let cells='';
  for(let i=0;i<84;i++){
    const k=dayStartOf(d.getTime()),m=mins[k]||0;
    const lvl=m<=0?0:m<180000?1:m<480000?2:m<900000?3:4;
    cells+='<i class="cell l'+lvl+'" title="'+fmtDay(k)+': '+(m>0?Math.max(1,Math.round(m/60000))+' min typed':'nothing typed')+'"></i>';
    d.setDate(d.getDate()+1);
  }
  return '<h3>Practice calendar</h3><p class="legend">One square per day, brighter means more time typed. The streak counts days in a row with at least one finished test. Every 14 days in a row earns a free streak freeze, every 30 days pays '+STREAK_COIN_BONUS+' coins.</p><div class="cal">'+cells+'</div>';
}
function testBlock(){
  const t=state.history.filter(x=>x.mode==='timed');
  let html='<h3>General test</h3>';
  if(!t.length)return html+'<p class="legend">No timed tests yet. Open the Test tab and type for 15, 30 or 60 seconds.</p>';
  const bySec={};
  t.forEach(x=>{const k=+x.sec||30;const a=bySec[k]||(bySec[k]={n:0,bw:0,ba:0});a.n++;a.bw=Math.max(a.bw,x.wpm);a.ba=Math.max(a.ba,x.acc)});
  html+='<div class="cards">';
  [15,30,60].forEach(k=>{const a=bySec[k];
    html+='<div><label>'+k+' s</label><b>'+(a?a.bw.toFixed(0)+' wpm':'-')+'</b><i>'+(a?a.n+' test'+(a.n===1?'':'s')+' · best '+a.ba.toFixed(0)+'%':'not tested')+'</i></div>'});
  html+='</div>';
  const last=t[t.length-1];
  html+='<p class="legend">Last test: '+(+last.sec||30)+' s, '+last.wpm.toFixed(1)+' wpm at '+last.acc.toFixed(1)+'% on '+fmtDay(last.t)+'.</p>';
  return html;
}
function renderProgress(){
  const el=$('statsView');
  const days={'4w':28,'12w':84,'26w':182,all:0}[prog.range];
  const since=days?dayStartOf(Date.now())-days*864e5:0;
  const h=state.history.filter(x=>x.t>=since);
  const gs=prog.group==='week'?weekStartOf:dayStartOf;
  const b={};h.forEach(x=>{const k=gs(x.t);(b[k]=b[k]||[]).push(x)});
  const pts=Object.keys(b).map(Number).sort((x,y)=>x-y).map(k=>{const a=b[k];return{t:k,n:a.length,wpm:a.reduce((p,q)=>p+q.wpm,0)/a.length,acc:a.reduce((p,q)=>p+q.acc,0)/a.length}});
  let html='<div class="ctl">'+
    sel('prRange','Range ',[['4w','Last 4 weeks'],['12w','Last 12 weeks'],['26w','Last 6 months'],['all','All time']],prog.range)+
    sel('prGroup','Group by ',[['week','Week'],['day','Day']],prog.group)+'</div>';
  if(pts.length>=1){
    const f=pts[0],l=pts[pts.length-1];
    const dW=l.wpm-f.wpm,dA=l.acc-f.acc;
    html+='<div class="cards"><div><label>Streak</label><b>'+FLAME+' '+streakInfo().days+'</b></div><div><label>Lessons</label><b>'+h.length+'</b></div><div><label>Speed now</label><b>'+l.wpm.toFixed(1)+' wpm</b></div><div><label>Since first '+prog.group+'</label><b>'+(dW>=0?'+':'')+dW.toFixed(1)+' wpm</b></div><div><label>Accuracy now</label><b>'+l.acc.toFixed(1)+'%</b></div><div><label>Since first '+prog.group+'</label><b>'+(dA>=0?'+':'')+dA.toFixed(1)+'%</b></div></div>';
  }
  html+=calendarHtml();
  html+='<canvas id="pchart" class="pchart"></canvas><p class="legend"><span style="color:#ff6b6b">&#9632;</span> Speed (wpm, left axis) &nbsp; <span style="color:#f5c542">&#9632;</span> Accuracy (%, right axis). Each point is the average of the '+prog.group+'.</p>';
  // slowest letters and pairs
  const la={};h.forEach(x=>{const l=x.l||{};Object.keys(l).forEach(ch=>{if(!/^[a-zäöüß]$/i.test(ch))return;const k=ch.toLowerCase(),a=la[k]||(la[k]=[0,0,0,0]);for(let i=0;i<4;i++)a[i]+=l[ch][i]})});
  const letters=Object.keys(la).map(k=>{const a=la[k];return{k:k.toUpperCase(),n:a[0],e:a[1],wpm:(a[3]&&a[2]>0)?12000/(a[2]/a[3]):0}}).filter(r=>r.n+r.e>=15&&r.wpm>0).sort((x,y)=>x.wpm-y.wpm).slice(0,10);
  const pa={};h.forEach(x=>{const p=x.p;if(!p)return;Object.keys(p).forEach(k=>{const a=pa[k]||(pa[k]=[0,0,0]);for(let i=0;i<3;i++)a[i]+=p[k][i]})});
  const pairs=Object.keys(pa).map(k=>{const a=pa[k];return{k:k.toUpperCase(),n:a[0],e:a[1],wpm:a[0]&&a[2]>0?12000/(a[2]/a[0]):0}}).filter(r=>r.n>=6&&r.wpm>0).sort((x,y)=>x.wpm-y.wpm).slice(0,10);
  const tbl=(title,rows,note)=>{
    let t='<div class="half"><h3>'+title+'</h3>';
    if(!rows.length)return t+'<p style="color:#888">Not enough data yet.</p></div>';
    const mx=Math.max(...rows.map(r=>r.wpm));
    t+='<table><tr><th></th><th>Typed</th><th>Errors</th><th>wpm</th><th></th></tr>';
    rows.forEach(r=>{t+='<tr><td>'+esc(r.k)+'</td><td>'+(r.n+r.e)+'</td><td>'+r.e+'</td><td>'+r.wpm.toFixed(0)+'</td><td style="text-align:left"><span class="bar" style="width:'+Math.round(90*r.wpm/mx)+'px"></span></td></tr>'});
    return t+'</table><p class="legend">'+note+'</p></div>';
  };
  html+=testBlock();
  html+='<div class="halves">'+tbl('Slowest letters',letters,'Letters with at least 15 keystrokes in this range.')+tbl('Slowest letter pairs',pairs,'Two letters typed in a row inside a word. Pair data is kept for your last 300 lessons.')+'</div>';
  el.innerHTML=html;
  $('prRange').onchange=e=>{prog.range=e.target.value;renderProgress()};
  $('prGroup').onchange=e=>{prog.group=e.target.value;renderProgress()};
  drawProgress($('pchart'),pts);
}
function drawProgress(c,pts){
  const dpr=Math.max(1,Math.min(3,window.devicePixelRatio||1)),W=900,Hh=300;
  c.width=W*dpr;c.height=Hh*dpr;
  const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,Hh);
  g.font='12px sans-serif';g.fillStyle='#b09a9b';
  if(!pts.length){g.fillText('No lessons in this range yet.',20,30);return}
  const L=46,R=W-46,T=18,B=Hh-30;
  const ws=pts.map(p=>p.wpm),as=pts.map(p=>p.acc);
  let w0=Math.floor(Math.min(...ws)*0.9),w1=Math.ceil(Math.max(...ws)*1.08);if(w1-w0<5)w1=w0+5;
  let a0=Math.floor(Math.min(...as)-1),a1=Math.min(100,Math.ceil(Math.max(...as)+0.5));if(a1-a0<3)a0=a1-3;
  g.strokeStyle='#4a272d';g.lineWidth=1;
  for(let i=0;i<=4;i++){const y=B-(B-T)*i/4;g.beginPath();g.moveTo(L,y);g.lineTo(R,y);g.stroke();
    g.fillStyle='#ff9a9a';g.textAlign='right';g.fillText((w0+(w1-w0)*i/4).toFixed(0),L-6,y+4);
    g.fillStyle='#f5c542';g.textAlign='left';g.fillText((a0+(a1-a0)*i/4).toFixed(1),R+6,y+4)}
  const X=i=>pts.length===1?(L+R)/2:L+(R-L)*i/(pts.length-1);
  const line=(vals,lo,hi,col)=>{
    g.strokeStyle=col;g.fillStyle=col;g.lineWidth=2;g.beginPath();
    vals.forEach((v,i)=>{const y=B-(B-T)*(v-lo)/(hi-lo);if(i===0)g.moveTo(X(i),y);else g.lineTo(X(i),y)});g.stroke();
    vals.forEach((v,i)=>{const y=B-(B-T)*(v-lo)/(hi-lo);g.beginPath();g.arc(X(i),y,3.5,0,7);g.fill()});
  };
  line(as,a0,a1,'#f5c542');line(ws,w0,w1,'#ff6b6b');
  g.fillStyle='#b09a9b';g.textAlign='center';
  const every=Math.ceil(pts.length/12);
  pts.forEach((p,i)=>{if(i%every===0||i===pts.length-1)g.fillText(fmtDay(p.t),X(i),B+18)});
  g.textAlign='left';
}
function fitKb(){
  const kb=$('kb');if(!kb||kb.classList.contains('hidden'))return;
  kb.style.zoom=1;const w=kb.scrollWidth,avail=document.documentElement.clientWidth-16;
  if(w>0&&w>avail)kb.style.zoom=(avail/w).toFixed(3);
}
window.addEventListener('resize',fitKb);
window.addEventListener('resize',sizeTimedBox);
window.addEventListener('resize',fitText);
window.addEventListener('scroll',hideKeyTip,{passive:true});
window.addEventListener('resize',hideKeyTip);

// ---- Settings UI
const SCHEMA=[
 ['sec','Target and letters'],
 ['targetWpm','Target speed (wpm)','range',10,150,1,'A letter counts as achieved at this speed with 95% accuracy. Green = achieved, red = needs practice.'],
 ['autoAdjust','Adjust target automatically','check',0,0,0,'Like keybr: the target only rises once every unlocked letter has been typed at 95% accuracy or better at or above it, so it climbs with your whole alphabet and never outruns it. At most 5 wpm per check, and it never lowers itself - set it by hand if you want it lower.'],
 ['autoN','Lessons between adjustments (N)','range',3,30,1,''],
 ['allKeys','Unlock all letters','check',0,0,0,'Skip the one-by-one unlocking in Guided lessons.'],
 ['focusWeak','Focus weak letters in all word modes','check',0,0,0,'Words with letters that are still red appear more often.'],
 ['pairDrill','Drill weak letter pairs','check',0,0,0,'Words with letter combinations you type slowly or wrongly (like ei, sch, th) appear more often, in German and English. Needs some lessons of data first.'],
 ['paraPct','Paragraph symbol § (for law)','range',0,100,5,'Share of items like "§ 823" or "§§ 12 ff." in lessons. Only the § symbol, not the general symbols mode.'],
 ['quoteSet','Quotes tab: texts','select',[['all','All texts'],['Lit','Sayings and literature'],['Law','Law: Grundgesetz, StGB, BGB']],'Real German sentences, like monkeytype quotes. Law texts are public legal texts, good for § practice.'],
 ['sec','Words and lessons'],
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
 ['sec','Typing and errors'],
 ['shiftRule','Opposite-hand Shift rule','check',0,0,0,'A capital or shifted symbol needs the Shift on the other side than the key. Wrong Shift counts as an error.'],
 ['shiftHint','Show which Shift to use','check',0,0,0,'Text hint under the keyboard before each capital.'],
 ['showNext','Highlight the next key','check',0,0,0,'Off by default: the keyboard lights the key you just pressed.'],
 ['errorMode','When I type a wrong key','select',[['stop','Cursor stops until the right key'],['backspace','Show it in red, I must delete it with Backspace'],['continue','Mark it red and move on']],'Backspace mode: wrong letters appear in red in the text and block progress until deleted.'],
 ['spaceSkips','Space skips words','check',0,0,0,'Space in the middle of a word skips the rest of that word.'],
 ['sec','Test'],
 ['testSec','Test length','select',[['15','15 seconds'],['30','30 seconds'],['60','60 seconds']],'Length of the general test in the Test tab. The test uses the full word list, not only your unlocked letters, so it measures your overall speed.'],
 ['sec','Look and sound'],
 ['font','Font','select',[['Consolas, Menlo, "DejaVu Sans Mono", monospace','Consolas / Menlo / DejaVu Mono'],['"Courier New", monospace','Courier New'],['"Lucida Console", Monaco, monospace','Lucida / Monaco'],['monospace','System monospace']]],
 ['whitespace','Whitespace','select',[['none','No whitespace'],['bar','Bar whitespace'],['bullet','Bullet whitespace']]],
 ['cursor','Cursor shape','select',[['block','Block'],['box','Box'],['line','Line'],['under','Underline']]],
 ['showKb','Show keyboard','check',0,0,0,''],
 ['heat','Letter colours on the keyboard','check',0,0,0,'Each letter key is tinted by how close you are to your target speed for that letter: green = reached, red = needs practice. Hover a letter to see its numbers. Based on your last 40 lessons.'],
 ['sound','Play sounds','select',[['none','No sounds'],['error','Error sounds only'],['key','Key sounds only'],['all','All sounds']]],
 ['volume','Volume','range',0,100,5,''],
 ['dailyGoal','Daily goal (minutes)','range',0,120,5,'A reminder on the page, 0 = not set.']
];
let setSec=0,setQuery='';
// Settings are grouped into a few named sections, and the search box above them finds a setting by
// its name, its explanation or its key, so nothing has to be hunted for across the sections.
function buildSettings(){
  const b=$('settingsBody');b.innerHTML='';
  const groups=[];let cur=null;
  SCHEMA.forEach(r=>{if(r[0]==='sec'){cur={title:r[1],rows:[]};groups.push(cur)}else if(cur)cur.rows.push(r)});
  if(!groups.length)return;
  if(setSec<0||setSec>=groups.length)setSec=0;
  const head=document.createElement('div');head.className='sethead';
  const search=document.createElement('input');
  search.id='setSearch';search.type='search';search.value=setQuery;
  search.placeholder='Search a setting: shift, sound, words, target...';
  search.setAttribute('autocomplete','off');
  const hint=document.createElement('span');hint.className='sethint';hint.textContent='Saves as you change it';
  head.appendChild(search);head.appendChild(hint);b.appendChild(head);
  const nav=document.createElement('div');nav.className='setnav';b.appendChild(nav);
  const list=document.createElement('div');list.className='setlist';b.appendChild(list);
  function rowEl(r){
    const [key,label,type]=r;
    const d=document.createElement('div');d.className='set';
    let inner='';
    if(type==='range'){inner='<div class="top"><label>'+label+'</label><input type="range" id="s_'+key+'" min="'+r[3]+'" max="'+r[4]+'" step="'+r[5]+'"><span class="val" id="v_'+key+'"></span></div>'}
    else if(type==='check'){inner='<div class="top"><label class="chk"><input type="checkbox" id="s_'+key+'"> '+label+'</label></div>'}
    else if(type==='select'){inner='<div class="top"><label>'+label+'</label><select id="s_'+key+'">'+r[3].map(o=>'<option value="'+String(o[0]).replace(/"/g,'&quot;')+'"'+(String(o[0])===String(S()[key])?' selected':'')+'>'+o[1]+'</option>').join('')+'</select></div>'}
    else if(type==='text'){inner='<label>'+label+'</label><textarea id="s_'+key+'"></textarea>'}
    const dsc=type==='select'?r[4]:r[6];if(dsc)inner+='<p>'+dsc+'</p>';
    d.innerHTML=inner;
    const inp=d.querySelector('#s_'+key);
    if(type==='check')inp.checked=!!S()[key];else inp.value=S()[key];
    const valEl=d.querySelector('#v_'+key);
    const upd=()=>{if(type==='range'&&valEl)valEl.textContent=inp.value};upd();
    inp.addEventListener(type==='range'||type==='text'?'input':'change',()=>{
      S()[key]=type==='check'?inp.checked:type==='range'?+inp.value:inp.value;state.settingsAt=Date.now();syncDirty=true;upd();save();
      if(key==='showKb'||key==='allKeys')showView();
      else if(key!=='volume'&&key!=='dailyGoal'&&key!=='sound')newLessonKeepFocus();
      render();renderBar();
    });
    return d;
  }
  const hay=r=>(r[1]+' '+((r[2]==='select'?r[4]:r[6])||'')+' '+r[0]).toLowerCase();
  function renderNav(){
    nav.innerHTML='';
    if(setQuery.trim()){nav.classList.add('hidden');return}
    nav.classList.remove('hidden');
    groups.forEach((g,i)=>{
      const btn=document.createElement('button');btn.textContent=g.title;
      if(i===setSec)btn.className='on';
      btn.onclick=()=>{setSec=i;renderNav();renderList()};
      nav.appendChild(btn);
    });
  }
  function renderList(){
    list.innerHTML='';
    const secTitle=t=>{const p=document.createElement('p');p.className='setsec';p.textContent=t;list.appendChild(p)};
    const q=setQuery.trim().toLowerCase();
    if(q){
      let n=0;
      groups.forEach(g=>{
        const hits=g.rows.filter(r=>hay(r).indexOf(q)>=0);
        if(!hits.length)return;
        secTitle(g.title);
        hits.forEach(r=>{list.appendChild(rowEl(r));n++});
      });
      if(!n){const p=document.createElement('p');p.className='setnote';p.textContent='No setting matches "'+setQuery.trim()+'".';list.appendChild(p)}
      return;
    }
    const g=groups[setSec];
    secTitle(g.title);
    g.rows.forEach(r=>list.appendChild(rowEl(r)));
  }
  search.oninput=()=>{setQuery=search.value;renderNav();renderList()};
  renderNav();renderList();
}
function newLessonKeepFocus(){if(view==='practice')newLesson()}


// ---- Cloud sync (Cloudflare Worker + KV)
const SYNC_URL='https://valentyping-sync.v-bargstaedt.workers.dev';
const SKEY='valentyping.sync';
// Accounts that get the Admin link (the worker checks the same list server-side).
const ADMIN_NAMES=['valentin'];
let syncInflight=false,syncCfg=null,syncBusy=false,syncTimer=null,booting=false;
try{syncCfg=JSON.parse(localStorage.getItem(SKEY))}catch(e){}
function syncMsg(t){const m=$('syncMsg');if(m)m.textContent=t}
function mergeState(a,b){
  const seen={},hist=[];
  (a.history||[]).concat(b.history||[]).forEach(x=>{if(x&&x.t&&!seen[x.t]){seen[x.t]=1;hist.push(x)}});
  hist.sort((x,y)=>x.t-y.t);while(hist.length>2000)hist.shift();
  for(let i=0;i<hist.length-300;i++)if(hist[i].p)delete hist[i].p;
  const sa=a.settingsAt||0,sb=b.settingsAt||0;const useB=sa!==sb?sb>sa:(b.history||[]).length>(a.history||[]).length;
  // the wallet (coins, badges, profile) comes from whichever device changed it last, so spending is not undone by a sync
  const w=(a.walletAt||0)>=(b.walletAt||0)?a:b;
  // coins are what was earned minus what was bought. Both sides merge by the larger earned total and the
  // union of purchases, so a second device cannot spend the same coins twice or undo a purchase by syncing.
  const buy={};
  [a.buys||{},b.buys||{}].forEach(o=>{for(const k in o){if(buy[k]===undefined||o[k]<buy[k])buy[k]=o[k]}});
  const earned=Math.max(a.earned||0,b.earned||0);
  const frozen=Array.from(new Set((a.frozenDays||[]).concat(b.frozenDays||[]))).sort((x,y)=>x-y);
  const out={settings:Object.assign({},defaults.settings,useB?b.settings:a.settings),history:hist,cpos:Math.max(a.cpos||0,b.cpos||0),unlockK:Math.max(a.unlockK||6,b.unlockK||6),unlockKen:Math.max(a.unlockKen||6,b.unlockKen||6),adjAt:Math.max(a.adjAt||0,b.adjAt||0),settingsAt:Math.max(a.settingsAt||0,b.settingsAt||0),profile:Object.assign({},PROF_DEF,w.profile||{}),coins:0,badges:Array.from(new Set(['starter'].concat(a.badges||[],b.badges||[]))),themes:Array.from(new Set(['ember'].concat(a.themes||[],b.themes||[]))),layouts:Array.from(new Set(['classic'].concat(a.layouts||[],b.layouts||[]))),walletAt:Math.max(a.walletAt||0,b.walletAt||0),coinRule:Math.max(a.coinRule||0,b.coinRule||0),earned:earned,buys:buy,boosterUntil:Math.max(a.boosterUntil||0,b.boosterUntil||0),boosterBoughtAt:Math.max(a.boosterBoughtAt||0,b.boosterBoughtAt||0),frozenDays:frozen,ledger:Math.max(a.ledger||0,b.ledger||0),coinFrac:Math.max(a.coinFrac||0,b.coinFrac||0),freeFreezes:Math.max(a.freeFreezes||0,b.freeFreezes||0),streakAt:Math.max(a.streakAt||0,b.streakAt||0),streakFreezeAt:Math.max(a.streakFreezeAt||0,b.streakFreezeAt||0),streakCoinAt:Math.max(a.streakCoinAt||0,b.streakCoinAt||0)};
  out.coins=Math.max(0,earned-sumPrices(buy));
  return out;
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
      state=mergeState(state,r1.data);applyFixedTarget();save();applyStyle();ensureFreezes();renderProfile();
      if(booting&&view==='practice'&&!started)newLesson();render();
      if(manual||state.history.length!==before)syncMsg('Synced. Loaded progress from the cloud.');
    }
    syncDirty=false;dirtyTests=0;
    syncInflight=true;
    await post('/save',{name:syncCfg.name,pass:syncCfg.pass,data:state});syncInflight=false;
    syncMsg('Synced as "'+syncCfg.name+'" at '+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+'.');
  }catch(e){syncInflight=false;syncDirty=true;syncMsg('Sync failed: '+e.message+(syncCfg?' (progress stays saved on this device)':''))}
  syncBusy=false;
  if(booting){booting=false;const tb=$('textBox');tb.classList.remove('loading')}
}
function pushSoon(){
  if(!syncCfg)return;
  syncDirty=true;dirtyTests++;clearTimeout(syncTimer);
  // background sync: every 5 tests, or 10 s after the last test (his choice, so a pause between
  // tests does not sync each one); also when the tab is hidden or closed
  syncTimer=setTimeout(()=>doSync(false),dirtyTests>=5?1500:10000);
}
function flushSync(){
  if(!syncCfg||!(syncDirty||syncInflight))return;
  try{
    const body=JSON.stringify({name:syncCfg.name,pass:syncCfg.pass,data:state});
    fetch(SYNC_URL+'/save',{method:'POST',headers:{'content-type':'text/plain'},body,keepalive:body.length<60000}).catch(()=>{});
    syncDirty=false;dirtyTests=0;
  }catch(e){}
}
window.addEventListener('pagehide',flushSync);
// A phone usually backgrounds the app instead of unloading the page, so sync there too.
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushSync()});
function syncUi(){
  const on=!!syncCfg;
  $('syncName').value=on?syncCfg.name:$('syncName').value;
  $('syncName').disabled=on;$('syncPass').classList.toggle('hidden',on);
  $('btnSyncOn').textContent=on?'Sync now':'Connect and sync';
  $('btnSyncOff').classList.toggle('hidden',!on);
  const al=$('adminLink');if(al)al.classList.toggle('hidden',!(on&&ADMIN_NAMES.indexOf(syncCfg.name)>=0));
}
$('adminLink').onclick=()=>{location.href='admin.html'};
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
$('btnProfile').onclick=openProfile;
// A panel closes on a click anywhere outside its card, and on Escape, so a long panel does
// not have to be scrolled to the bottom just to get out of it.
const PANELS=['profilePanel','panel','dataPanel'];
function openPanel(){for(let i=0;i<PANELS.length;i++)if(!$(PANELS[i]).classList.contains('hidden'))return PANELS[i];return ''}
function closePanel(id){
  const el=id?$(id):null;
  if(!el||el.classList.contains('hidden'))return;
  el.classList.add('hidden');
  if(view==='practice'&&!COARSE)$('textBox').focus();
}
PANELS.forEach(id=>{
  const el=$(id);
  el.addEventListener('click',e=>{if(e.target===el)closePanel(id)});
});
$('closeProfile').onclick=()=>closePanel('profilePanel');
$('btnSettings').onclick=()=>{buildSettings();$('panel').classList.remove('hidden')};
$('closeSettings').onclick=()=>closePanel('panel');
$('btnData').onclick=()=>{$('dataMsg').textContent='';syncUi();$('dataPanel').classList.remove('hidden')};
$('closeData').onclick=()=>closePanel('dataPanel');
$('btnNew').onclick=()=>{if(view==='practice'){newLesson();$('textBox').focus()}};
$('btnExport').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));
  a.download='valentyping-progress.json';a.click();
};
$('fileImport').onchange=e=>{
  const f=e.target.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=()=>{try{const s=JSON.parse(r.result);if(!s.settings||!s.history)throw 0;state={settings:Object.assign({},defaults.settings,s.settings),history:s.history,cpos:s.cpos||0,profile:Object.assign({},PROF_DEF,s.profile||{}),coins:s.coins||0,badges:(s.badges&&s.badges.length?s.badges:['starter']),themes:(s.themes&&s.themes.length?s.themes:['ember']),layouts:(s.layouts&&s.layouts.length?s.layouts:['classic']),walletAt:s.walletAt||0,earned:s.earned||0,buys:(s.buys&&typeof s.buys==='object'?s.buys:{}),boosterUntil:s.boosterUntil||0,boosterBoughtAt:s.boosterBoughtAt||0,frozenDays:(s.frozenDays||[]),ledger:s.ledger||0,coinFrac:s.coinFrac||0,freeFreezes:s.freeFreezes||0,streakAt:s.streakAt||0,streakFreezeAt:s.streakFreezeAt||0,streakCoinAt:s.streakCoinAt||0};migrateLedger();save();applyStyle();showView();render();renderProfile();$('dataMsg').textContent='Imported.'}catch(x){$('dataMsg').textContent='That file is not a Valentyping export.'}};
  r.readAsText(f);
};
$('btnReset').onclick=()=>{if(confirm('Delete all saved progress on this device? If cloud sync is on, it will come back from the cloud on the next sync.')){state=JSON.parse(JSON.stringify(defaults));save();showView();render();$('dataMsg').textContent='Reset.'}};
window.addEventListener('keydown',onKeyDown);
window.addEventListener('keyup',onKeyUp);
window.addEventListener('blur',()=>{shiftDown.ShiftLeft=shiftDown.ShiftRight=false});
try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(e){}
if(COARSE){
  const ti=$('touchIn');
  $('textBox').addEventListener('click',()=>ti.focus());
  ti.addEventListener('input',ev=>{
    const d=ev.data,t=ev.inputType||'';ti.value='';
    if(t==='deleteContentBackward')onKeyDown({key:'Backspace',code:'',getModifierState:()=>false,preventDefault(){}});
    else if(d&&d.length===1)onKeyDown({key:d,code:'',getModifierState:()=>false,preventDefault(){}});
  });
}
logoInit();applySeason();buildKb();applyStyle();render();renderProfile();showView();fitText();
// the booster chip and the streak flame are time-based, so refresh them while the page sits open
setInterval(function(){renderProfile();if(document.body.dataset.season!==seasonNow())applySeason()},60000);
const retro=migrateCoins();
migrateLedger();
ensureFreezes();
if(applyFixedTarget()){render();pushSoon()}
if(retro>0){save();renderProfile();toast('+'+retro+' coin'+(retro===1?'':'s')+' from earlier tests')}
syncUi();if(syncCfg){booting=true;$('textBox').classList.add('loading');setTimeout(()=>{booting=false;$('textBox').classList.remove('loading')},4000);doSync(false)}
window.__vt={season:seasonNow,auto:()=>autoAdjust(),limiter:()=>targetLimiter(),best:()=>bestLetterSpeeds(),state:()=>state,type:(ch)=>onKeyDown({key:ch,code:'',getModifierState:()=>false,preventDefault(){}}),shift:(c,d)=>{shiftDown[c]=d},text:()=>text.join(''),setMode:m=>{S().mode=m;view='practice';showView()},stats:()=>{view='stats';showView()}};
})();
