const root=document.documentElement,byId=id=>document.getElementById(id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const unit=(v,a,b)=>clamp((v-a)/Math.max(1e-6,b-a));
const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
const mix=(a,b,p)=>a+(b-a)*p;
const controller=initCharts(siteData);
const zeroDongRows=(siteData.dongs||[]).filter(d=>d.open===0);
// #zero: 회원시설 제외 후 0곳인 동을 하나의 표로 (데이터 기반, 동 2개→통합 표).
const zeroTableBody=document.querySelector('#zero-table tbody');
if(zeroDongRows.length&&zeroTableBody){
 const fmt=n=>Number(n).toLocaleString('ko-KR');
 zeroTableBody.innerHTML=zeroDongRows
  .slice().sort((a,b)=>(b.population||0)-(a.population||0))
  .map(d=>`<tr><th scope="row">${d.name}</th><td>${d.gu||''}</td><td class="num">${fmt(d.population)}명</td><td class="num">${fmt(d.total)}곳</td><td class="num zero-cell">0곳</td></tr>`)
  .join('');
}
const sections=Object.fromEntries(['opening','toll','people','body','housing','shelter','enough','shelter-map','access','zero','ending'].map(id=>[id,byId(id)]));
const photo=byId('world-master-photo'),approach=byId('world-approach');
const progress=byId('reading-progress'),toc=byId('toc-panel'),tocToggle=byId('toc-toggle');
const calendarSection=byId('calendar'),calendarHost=byId('calendar-chart'),calendarNarrative=byId('calendar-narrative'),calendarTotal=byId('calendar-total');
let pending=false,naturalW=1536,naturalH=1024;
const set=(name,value)=>root.style.setProperty(name,typeof value==='number'?value.toFixed(4):value);
function viewportProgress(el,startRatio=1){const rect=el.getBoundingClientRect(),start=innerHeight*startRatio,end=(innerHeight-rect.height)/2;return clamp((start-rect.top)/Math.max(1,start-end));}
const revealObserver=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting)e.target.classList.add('is-visible');}),{threshold:.08});
// 벽 밖(사진 섹션)의 카피는 기존 페이드-업 reveal 유지.
document.querySelectorAll('.photo-copy,.end-copy').forEach(el=>{el.classList.add('reveal');revealObserver.observe(el);});

/* 벽에 글씨가 한 글자씩 써지는 효과 ----------------------------------
   벽지(.wall-section / .question-section / .editorial-note) 배경은 고정된 채,
   스크롤 진행도에 비례해 텍스트가 글자 단위로 벽에 나타난다. */
const writeTargets=[];
function splitToChars(el){
 if(el.dataset.inkSplit)return;
 el.dataset.inkSplit='1';
 const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,null);
 const textNodes=[];let node;while(node=walker.nextNode())if(node.nodeValue.trim()!=='')textNodes.push(node);
 for(const tn of textNodes){
  const frag=document.createDocumentFragment();
  for(const ch of tn.nodeValue){
   if(ch===' '||ch==='\n'||ch==='\t'){frag.appendChild(document.createTextNode(ch));continue;}
   const s=document.createElement('span');s.className='ink-char';s.textContent=ch;frag.appendChild(s);
  }
  tn.parentNode.replaceChild(frag,tn);
 }
}
// 옵션 A: 텍스트 전용 벽 섹션은 벽에 고정(sticky)된 채 글자가 써진다.
const stickyWriteIds=new Set(['need','limits','finance-question','finance-reading']);
document.querySelectorAll('.wall-section .narrative,.question-section .narrative,.editorial-note .narrative,#finance-reading .narrative').forEach(el=>{
 splitToChars(el);
 const chars=[...el.querySelectorAll('.ink-char')];
 if(!chars.length)return;
 el.classList.add('ink-write');
 const section=el.closest('section');
 const sticky=section&&stickyWriteIds.has(section.id);
 if(sticky)section.classList.add('ink-stage');
 writeTargets.push({el,chars,section,sticky});
});
function updateInkWriting(){
 const vh=innerHeight;
 for(const t of writeTargets){
  let progress;
  if(t.sticky&&t.section){
   // 섹션이 화면을 지나는 동안(상단이 vh*0.75 → -섹션여유) 글자가 써진다.
   // narrative가 sticky로 멈춰 있으므로 '높이가 오르내리는' 느낌이 사라진다.
   const r=t.section.getBoundingClientRect();
   const span=r.height-vh*0.5;
   progress=reduced.matches?1:clamp((vh*0.72-r.top)/Math.max(1,span));
  }else{
   const rect=t.el.getBoundingClientRect();
   const start=vh*0.86,end=vh*0.3;
   progress=reduced.matches?1:clamp((start-rect.top)/Math.max(1,start-end));
  }
  const shown=Math.round(progress*t.chars.length);
  if(t.shown===shown)continue;t.shown=shown;
  for(let i=0;i<t.chars.length;i++)t.chars[i].classList.toggle('is-inked',i<shown);
 }
}
function updateCamera(y,vh,intro){
 const mobile=innerWidth<=720;
 const wall={x:mobile?.58:.5,y:.48,z:1};
 const enter=smooth(unit(y,sections.body.offsetTop-vh*.2,sections.housing.offsetTop-vh*.2));
 const leave=smooth(unit(y,sections['shelter-map'].offsetTop-vh*.95,sections['shelter-map'].offsetTop-vh*.35));
 const home=enter*(1-leave);
 set('--home-opacity',home);
 const end=smooth(unit(y,sections.ending.offsetTop-vh*.55,sections.ending.offsetTop+vh*.45));
 let x=mix(.5,wall.x,intro),fy=mix(.5,wall.y,intro),zoom=mix(1,wall.z,intro);
 x=mix(x,.48,end);fy=mix(fy,.5,end);zoom=mix(zoom,1,end);
 const scale=Math.max(innerWidth/naturalW,vh/naturalH)*zoom;
 const tx=clamp(innerWidth*.5-naturalW*x*scale,innerWidth-naturalW*scale,0);
 const ty=clamp(vh*.5-naturalH*fy*scale,vh-naturalH*scale,0);
 set('--world-width',naturalW+'px');set('--world-height',naturalH+'px');set('--world-scale',scale);set('--world-x',tx.toFixed(2)+'px');set('--world-y',ty.toFixed(2)+'px');
 const aW=approach?.naturalWidth||naturalW,aH=approach?.naturalHeight||naturalH;
 const fit=Math.max(innerWidth/aW,vh/aH);
 const floor=clamp(aH*.58*fit,vh*.4,vh*.93);
 set('--hero-floor',floor.toFixed(2)+'px');set('--hero-shadow-y',(floor+(vh-floor)*.55).toFixed(2)+'px');
}
function updateScene(){
 const vh=innerHeight,y=scrollY,hero=sections.opening;
 const hp=clamp((y-hero.offsetTop)/Math.max(1,hero.offsetHeight-vh));
 const travel=reduced.matches?(hp>.82?1:0):smooth(unit(hp,.30,.96));
 const blend=smooth(unit(travel,.88,1));
 set('--world-master',blend);set('--approach-opacity',1-blend);
 const panoramaWidth=approach?.naturalWidth||4083,panoramaHeight=approach?.naturalHeight||1024;
 const panoramaHeightOnScreen=Math.max(1,vh-parseFloat(getComputedStyle(root).getPropertyValue('--header'))||vh);
 const panoramaScale=panoramaHeightOnScreen/panoramaHeight,panoramaTravel=Math.max(0,panoramaWidth*panoramaScale-innerWidth);
 set('--panorama-x',(-panoramaTravel*travel).toFixed(2)+'px');

 const fade=1-smooth(unit(hp,.84,1));
 set('--hero-title',1);set('--hero-shadow',.82);set('--hero-y','0px');set('--hero-x',(-110*travel)+'vw');set('--hero-copy-fade',fade);set('--scroll-cue-opacity',1-unit(hp,.03,.16));
 const heat=smooth(unit(y,sections.toll.offsetTop-vh,sections.people.offsetTop+vh*.25));
 set('--heat-level',reduced.matches?.45:mix(.18,1,heat));set('--burn-level',reduced.matches?.35:mix(.1,1,heat));
 const shadeIn=smooth(unit(y,sections.shelter.offsetTop-vh*.95,sections.shelter.offsetTop+vh*.2));
 const shadeOut=smooth(unit(y,sections['shelter-map'].offsetTop-vh*.95,sections['shelter-map'].offsetTop-vh*.35));
 const shade=shadeIn*(1-shadeOut);
 set('--shade-opacity',shade);set('--shade-left',(-15+149*shade).toFixed(2)+'%');set('--shade-middle',(-25+135*shade).toFixed(2)+'%');set('--shade-right',(-35+126*shade).toFixed(2)+'%');
 const personIn=smooth(unit(y,sections.body.offsetTop-vh*.65,sections.body.offsetTop+vh*.05));
 const personOut=smooth(unit(y,sections.housing.offsetTop-vh*.8,sections.housing.offsetTop-vh*.15));
 const person=personIn*(1-personOut);set('--person-opacity',person);set('--person-x',((1-personIn)*15-personOut*8).toFixed(2)+'vw');
 const accessIn=smooth(unit(y,sections.access.offsetTop-vh*.55,sections.access.offsetTop));
 const accessOut=smooth(unit(y,sections.zero.offsetTop-vh*.55,sections.zero.offsetTop));
 set('--access-opacity',accessIn*(1-accessOut));
 set('--question-progress',reduced.matches?1:smooth(unit(vh*.75-sections.enough.getBoundingClientRect().top,0,vh*.55)));
 // #toll의 주황 픽토그램 한 명이 #calendar로 넘어갈 때 아래로 추락하며 사라진다.
 // calendar의 첫 폭염칸이 붉게 칠해지는 타이밍과 맞물리게 진행도를 잡는다.
 updateCamera(y,vh,travel);
}
function updateGroup(id,name){
 const group=byId(id),steps=[...group.querySelectorAll('.step')];if(!steps.length)return;
 const line=innerHeight*(innerWidth<=720?.78:.49);let active=steps[0];
 for(const step of steps)if(step.getBoundingClientRect().top<=line)active=step;
 steps.forEach(step=>step.classList.toggle('is-active',step===active));
 const mode=active.dataset.mode||'total',chart=group.querySelector('[data-chart]');
 const p=reduced.matches?1:(chart?viewportProgress(chart):0);
 if(name==='map')controller.update(name,p,{open:mode==='open',geojson:mapGeo});
 else if(name==='finance')controller.update(name,p,{open:mode==='open'});
 else controller.update(name,p,{mode});
}
function updateCalendar(){
 if(!calendarHost)return;
 const cp=reduced.matches?1:viewportProgress(calendarHost,.8);
 controller.update('calendar',cp,{});
 // 달력이 거의 다 칠해진 뒤(0.9→1)에야 "15일" 총계를 띄운다.
 set('--calendar-done',reduced.matches?1:smooth(unit(cp,.96,1)));
}
function frame(){
 pending=false;updateScene();updateInkWriting();
 if(progress)progress.style.width=(clamp(scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight))*100)+'%';
 for(const name of ['heatline','donuts','multiples','financeTable','ward','waffle']){
  const el=document.querySelector(`[data-chart="${name}"]`);if(!el)continue;
  const p=viewportProgress(el,name==='heatline'?.8:1);
  controller.update(name,reduced.matches?1:p,{});
 }
 updateCalendar();
 updateGroup('shelter-map','map');updateGroup('distribution','scatter');updateGroup('finance','finance');
}
function schedule(){if(!pending){pending=true;requestAnimationFrame(frame);}}
addEventListener('scroll',schedule,{passive:true});addEventListener('resize',()=>{controller.redrawAll();schedule();},{passive:true});reduced.addEventListener('change',schedule);
photo?.addEventListener('load',()=>{naturalW=photo.naturalWidth;naturalH=photo.naturalHeight;schedule();});approach?.addEventListener('load',schedule);
if(photo?.complete&&photo.naturalWidth){naturalW=photo.naturalWidth;naturalH=photo.naturalHeight;}
tocToggle?.addEventListener('click',()=>{const open=toc?.hidden??true;if(toc)toc.hidden=!open;tocToggle.setAttribute('aria-expanded',String(open));});
toc?.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{toc.hidden=true;tocToggle?.setAttribute('aria-expanded','false');}));
addEventListener('keydown',e=>{if(e.key==='Escape'&&toc&&!toc.hidden){toc.hidden=true;tocToggle?.setAttribute('aria-expanded','false');tocToggle?.focus();}});
const pictograms=byId('patient-pictograms');if(pictograms)pictograms.innerHTML=Array.from({length:14},()=>'<svg viewBox="0 0 24 46" aria-hidden="true"><circle cx="12" cy="6" r="4" fill="currentColor"/><path d="M7 15Q12 11 17 15L20 28M7 15L4 28M8 16V31L7 43M16 16V31L17 43M8 29H16" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>').join('');
if('fonts'in document)document.fonts.ready.then(()=>{controller.redrawAll();schedule();});schedule();
