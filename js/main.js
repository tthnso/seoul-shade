const root=document.documentElement,byId=id=>document.getElementById(id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const unit=(v,a,b)=>clamp((v-a)/Math.max(1e-6,b-a));
const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
const mix=(a,b,p)=>a+(b-a)*p;
const controller=initCharts(siteData);
const zeroDongRows=(siteData.dongs||[]).filter(d=>d.open===0);
const zeroList=byId('zero-districts'),zeroCases=byId('zero-cases');
if(zeroDongRows.length===4&&zeroList&&zeroCases){
 zeroList.innerHTML=zeroDongRows.map(d=>`<li>${d.name}</li>`).join('');
 zeroCases.innerHTML=['일원1동','발산1동'].map(name=>{
  const d=zeroDongRows.find(row=>row.name===name);if(!d)return '';
  const fmt=n=>Number(n).toLocaleString('ko-KR');
  const before=d.name==='발산1동'?`<span class="before-count">${fmt(d.total)}</span><span class="count-arrow" aria-label="에서">→</span>`:'';
  const caption=d.name==='발산1동'?`전체 쉼터 ${fmt(d.total)}곳 → 회원이용시설 제외 후 0곳`:'회원이용시설 제외 쉼터';
  return `<article class="zero-case"><h3>${d.name}</h3><p class="copy">대상 인구 <strong>${fmt(d.population)}명</strong></p><p class="zero-value">${before}0<span>곳</span></p><p class="caption">${caption}</p></article>`;
 }).join('');
}
const sections=Object.fromEntries(['opening','toll','people','body','housing','shelter','enough','shelter-map','access','zero','ending'].map(id=>[id,byId(id)]));
const photo=byId('world-master-photo'),approach=byId('world-approach');
const progress=byId('reading-progress'),toc=byId('toc-panel'),tocToggle=byId('toc-toggle');
const calendarSection=byId('calendar'),calendarHost=byId('calendar-chart'),calendarNarrative=byId('calendar-narrative'),calendarTotal=byId('calendar-total');
let pending=false,naturalW=1536,naturalH=1024;
const set=(name,value)=>root.style.setProperty(name,typeof value==='number'?value.toFixed(4):value);
function viewportProgress(el,startRatio=1){const rect=el.getBoundingClientRect(),start=innerHeight*startRatio,end=(innerHeight-rect.height)/2;return clamp((start-rect.top)/Math.max(1,start-end));}
const revealObserver=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting)e.target.classList.add('is-visible');}),{threshold:.08});
document.querySelectorAll('.narrative,.photo-copy,.end-copy').forEach(el=>{el.classList.add('reveal');revealObserver.observe(el);});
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
 controller.update('calendar',reduced.matches?1:viewportProgress(calendarHost,.8),{});
}
function frame(){
 pending=false;updateScene();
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
