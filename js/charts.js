const initCharts=(()=>{
/* 도시의 그늘 — dependency-free interactive chart layer.
 * Exact article aggregates are distinguished from illustrative interaction data.
 */
const NS = 'http://www.w3.org/2000/svg';
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number(n) || 0));
const num = n => Number(n).toLocaleString('ko-KR');
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const shelter = () => css('--shelter') || '#244c46';
const heat = () => css('--heat') || '#b3472e';
const ink = () => css('--ink') || '#2c302b';
const sun = () => css('--sun') || '#e6b948';
let uid = 0;
function el(tag, attrs = {}, parent) {
  const n = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'text') n.textContent = value;
    else n.setAttribute(key, value);
  }
  parent?.append(n);
  return n;
}
function clear(n) { n.replaceChildren(); }
function note(host, text) {
  const n = document.createElement('p'); n.className = 'chart-data-note'; n.textContent = text; host.prepend(n); return n;
}
function shell(host, example = false, label = '') {
  host.classList.add('chart-host');
  host.innerHTML = '<div class="chart-visual"></div><div class="chart-selection" aria-live="polite"></div>';
  if (example) note(host, '인터랙션 예시 · 원자료 연결 전');
  else if (label) note(host, label);
  return { box: host.querySelector('.chart-visual'), detail: host.querySelector('.chart-selection') };
}
function makeSVG(box, label, height = 370) {
  clear(box);
  const width = Math.max(268, Math.round(box.clientWidth || box.parentElement?.clientWidth || 640));
  const svg = el('svg', { class: 'article-chart', width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': label }, box);
  return { svg, width, height };
}
function text(svg, x, y, label, attrs = {}) { return el('text', { x, y, text: label, ...attrs }, svg); }
function stickyPlotHeight(host, box, desktopMax = 400) {
  const compact = window.innerWidth <= 720;
  const stage = host.closest('.chart-stage');
  let available = compact ? Math.max(340, Math.min(460, window.innerHeight * .49)) : window.innerHeight - 120;
  if (stage) {
    const style = getComputedStyle(stage);
    available = Math.min(available, stage.clientHeight || available) - parseFloat(style.paddingTop || 0) - parseFloat(style.paddingBottom || 0);
  } else available -= 28;
  let nonPlot = 0;
  for (const child of host.children) {
    if (child === box || child.hidden) continue;
    const style = getComputedStyle(child);
    if (style.display === 'none') continue;
    nonPlot += child.getBoundingClientRect().height + parseFloat(style.marginTop || 0) + parseFloat(style.marginBottom || 0);
  }
  return Math.round(Math.max(compact ? 165 : 240, Math.min(compact ? 260 : desktopMax, available - nonPlot - 8)));
}
function line(svg, x1, y1, x2, y2, attrs = {}) { return el('line', { x1, y1, x2, y2, ...attrs }, svg); }
function setDetail(node, title, parts, example = false) {
  node.innerHTML = '';
  const b = document.createElement('strong'); b.textContent = (example ? '예시 · ' : '') + title; node.append(b);
  const span = document.createElement('span'); span.textContent = parts.join('  ·  '); node.append(span);
  node.setAttribute('aria-label', `${example ? '예시 · ' : ''}${title}. ${parts.join('. ')}`);
}
function drawAxes(svg, width, height, settings) {
  const { margin: m, maxX, maxY, xTitle, yTitle, xFormat = n => num(n), yFormat = n => num(n), xTicks = 4, yTicks = 4 } = settings;
  const g = el('g', { class: 'chart-axes' }, svg);
  const pw = width - m.l - m.r, ph = height - m.t - m.b;
  for (let i = 0; i <= yTicks; i++) {
    const y = m.t + ph - ph * i / yTicks;
    line(g, m.l, y, width - m.r, y, { class: 'chart-grid' });
    text(g, m.l - 11, y + 4, yFormat(maxY * i / yTicks), { 'text-anchor': 'end', class: 'chart-tick' });
  }
  for (let i = 0; i <= xTicks; i++) {
    const x = m.l + pw * i / xTicks;
    text(g, x, height - m.b + 24, xFormat(maxX * i / xTicks), { 'text-anchor': 'middle', class: 'chart-tick' });
  }
  text(g, m.l, 17, yTitle, { class: 'chart-axis-title' });
  text(g, width - m.r, height - 7, xTitle, { 'text-anchor': 'end', class: 'chart-axis-title' });
  return g;
}


function calendarChart(host, siteData={}) {
  const actual=Array.isArray(siteData.temperatureDaily)&&siteData.temperatureDaily.length>0;
  const temperatures=new Map((siteData.temperatureDaily||[]).map(d=>[d.date,d]));
  const { box, detail } = shell(host, !actual, actual?'출처: 기상청 기상자료개방포털 · 서울시 일최고기온':'');
  detail.remove();
  box.innerHTML = '<div class="calendar-grid"></div>';
  const grid = box.firstElementChild;
  const heatDates = [], allButtons = [];
  for (let month = 6; month <= 8; month++) {
    const unit = document.createElement('div'); unit.className = 'calendar-month';
    unit.innerHTML = `<h4>2026년 ${month}월</h4><div class="calendar-week">${['일','월','화','수','목','금','토'].map(d => `<span>${d}</span>`).join('')}</div><div class="calendar-days"></div>`;
    grid.append(unit);
    const days = unit.querySelector('.calendar-days');
    const first = new Date(2026, month - 1, 1).getDay(), count = new Date(2026, month, 0).getDate();
    for (let i = 0; i < first; i++) { const blank = document.createElement('span'); blank.className = 'calendar-day blank'; days.append(blank); }
    for (let d = 1; d <= count; d++) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'calendar-day'; b.textContent = d; b.setAttribute('aria-pressed', 'false');
      const date=`2026-${String(month).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const observed=temperatures.get(date);
      const hot=actual?Boolean(observed?.heatwave):((month===6&&d>=23&&d<=26)||(month===7&&d>=12&&d<=26)||(month===8&&d>=2&&d<=14));
      const temp=actual?observed?.temperature:29.5+(hot?4.4:0)+Math.sin(d*.7+month)*1.5;
      const temperatureLabel = `최고기온 ${Number(temp).toFixed(1)}℃`;
      b.dataset.temperature = temperatureLabel;
      b.setAttribute('aria-label', `${actual?'':'예시 '}${month}월 ${d}일, ${temperatureLabel}`);
      b.addEventListener('click', () => { allButtons.forEach(btn => btn.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed','true'); });
      days.append(b); allButtons.push(b); if (hot) heatDates.push(b);
    }
  }
  let last = -1;
  return { update(p) { const n = Math.round((reduceMotion() ? 1 : p) * heatDates.length); if (n === last) return; last = n; heatDates.forEach((b, i) => b.classList.toggle('is-heat', i < n)); }, resize() {} };
}

function heatlineChart(host,siteData={}) {
  const actual=Array.isArray(siteData.dailySeries)&&siteData.dailySeries.length>0;
  const { box, detail } = shell(host, !actual, actual?'출처: 기상청 기상자료개방포털 서울시 일최고기온 · 질병관리청 서울시 온열질환 발생통계':'');
  const legend = document.createElement('div'); legend.className = 'heatline-legend';
  legend.innerHTML = '<span><i></i>최고기온 (℃)</span><span><svg viewBox="0 0 20 28" aria-hidden="true"><circle cx="10" cy="4" r="3"/><path d="M5 10Q10 7 15 10L17 19H13V28H10V20H9V28H6V19H3Z"/></svg><i class="patient"></i>온열질환자 (명)</span>';
  box.before(legend);
  const days = actual?siteData.dailySeries.map((d,i)=>({...d,i})):Array.from({ length: 62 }, (_, i) => {
    const temp = 30.5 + Math.sin(i / 61 * Math.PI) * 4.2 + Math.sin(i * 1.22) * 1.6 + Math.cos(i * .57) * .8;
    return { i, month: i < 31 ? 7 : 8, day: i % 31 + 1, temperature:temp, patients: Math.round(3 + Math.max(0, temp - 29) * 3.3 + Math.sin(i * 1.8) * 2.5), heatwave:temp>=33 };
  });
  const maxPatients=Math.max(10,Math.ceil(Math.max(...days.map(d=>d.patients))/10)*10);
  const minTemp=Math.floor(Math.min(...days.map(d=>d.temperature))/4)*4,maxTemp=Math.ceil(Math.max(...days.map(d=>d.temperature))/4)*4;
  const drawId='heatline-draw-'+(++uid);
  let chart, tempLine, patientLine, tempReveal, patientReveal, plotWidth=0, bands = [], selectLine, markers = [], tooltip, pinned=false, pNow = 0, selected = -1;
  function build() {
    const h = box.clientWidth < 400 ? 345 : 390;
    const { svg, width: w } = makeSVG(box, actual?'서울 일별 최고기온과 잠정 온열질환자 수 비교':'기온과 온열질환자 발생의 날짜별 비교. 인터랙션 예시 데이터.', h);
    tooltip=document.createElement('div');tooltip.className='heatline-tooltip';tooltip.hidden=true;tooltip.setAttribute('aria-hidden','true');box.append(tooltip);
    const m = { l: 40, r: 38, t: 32, b: 42 }, pw = w - m.l - m.r, ph = h - m.t - m.b;
    const x = i => m.l + i / Math.max(1,days.length-1) * pw, yt = v => m.t + (maxTemp-v) / Math.max(1,maxTemp-minTemp) * ph, yp = v => m.t + (maxPatients-v) / maxPatients * ph;
    for (let j = 0; j <= 4; j++) { const y = m.t + j / 4 * ph; line(svg,m.l,y,w-m.r,y,{class:'chart-grid'}); text(svg,m.l-9,y+4,(maxTemp-(maxTemp-minTemp)*j/4).toFixed(0),{'text-anchor':'end',class:'chart-tick'}); text(svg,w-m.r+8,y+4,String(Math.round(maxPatients*(1-j/4))),{class:'chart-tick'}); }
    text(svg,m.l,16,'기온 ℃',{class:'chart-axis-title'}); text(svg,w-m.r,16,'환자 명',{'text-anchor':'end',class:'chart-axis-title'});
    const tickIndexes=actual?[0,Math.round((days.length-1)*.25),Math.round((days.length-1)*.5),Math.round((days.length-1)*.75),days.length-1]:[0,14,30,45,61];
    [...new Set(tickIndexes)].forEach(i=>text(svg,x(i),h-15,actual?days[i].date.slice(5).replace('-', '.'):`${days[i].month}.${days[i].day}`,{'text-anchor':'middle',class:'chart-tick'}));
    const threshold = yt(33); line(svg,m.l,threshold,w-m.r,threshold,{stroke:heat(),'stroke-opacity':'.35','stroke-dasharray':'2 5'}); text(svg,m.l+4,threshold-6,'33℃ 참고선',{fill:heat(),class:'chart-tick'});
    bands = days.filter(d=>d.heatwave||d.temperature>=33).map(d=>el('rect',{x:x(d.i)-pw/Math.max(2,days.length*2),y:m.t,width:pw/Math.max(1,days.length-1)+1,height:ph,class:'heat-band',opacity:0},svg));
    const defs=el('defs',{},svg);
    const tempClip=el('clipPath',{id:drawId+'-temperature',clipPathUnits:'userSpaceOnUse'},defs);
    const patientClip=el('clipPath',{id:drawId+'-patients',clipPathUnits:'userSpaceOnUse'},defs);
    // Each line has its own reveal mask. The dashed patient line is drawn,
    // rather than faded in as one already-complete path.
    tempReveal=el('rect',{x:m.l-3,y:m.t-4,width:0,height:ph+8},tempClip);
    patientReveal=el('rect',{x:m.l-3,y:m.t-4,width:0,height:ph+8},patientClip);
    plotWidth=pw+6;
    const path = (key, scale) => days.map((d,i)=>(i?'L':'M')+x(i).toFixed(1)+','+scale(d[key]).toFixed(1)).join(' ');
    tempLine = el('path',{d:path('temperature',yt),fill:'none',stroke:heat(),'stroke-width':2.1,'stroke-linecap':'round','stroke-linejoin':'round','clip-path':`url(#${drawId}-temperature)`},svg);
    patientLine = el('path',{d:path('patients',yp),fill:'none',stroke:ink(),'stroke-width':1.8,'stroke-dasharray':'5 4','stroke-linecap':'round','stroke-linejoin':'round','clip-path':`url(#${drawId}-patients)`},svg);
    selectLine = line(svg,m.l,m.t,m.l,h-m.b,{class:'heatline-select',visibility:'hidden'});
    markers = [el('circle',{r:4,fill:heat(),visibility:'hidden'},svg),el('circle',{r:4,fill:ink(),visibility:'hidden'},svg)];
    const hit = el('rect',{x:m.l,y:m.t,width:pw,height:ph,fill:'transparent',tabindex:0,'aria-label':'날짜 선택. 좌우 방향키로 날짜를 이동합니다.'},svg);
    function pick(e, persist = false) { const rect=svg.getBoundingClientRect(), local=(e.clientX-rect.left)*w/rect.width; show(Math.round(clamp((local-m.l)/pw)*(days.length-1)),persist,e); }
    hit.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')pick(e);}); hit.addEventListener('click',e=>pick(e,true));
    hit.addEventListener('pointerleave',()=>{if(pinned)return;tooltip.hidden=true;selectLine.setAttribute('visibility','hidden');markers.forEach(n=>n.setAttribute('visibility','hidden'));selected=-1;});
    hit.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();show(clamp((selected<0?0:selected)+(e.key==='ArrowRight'?1:-1),0,days.length-1),true);}});
    chart={svg,w,h,m,x,yt,yp};
    function show(i,persist=false,pointerEvent=null){const d=days[i],date=actual?d.date:`${d.month}월 ${d.day}일`; selected=i;pinned=persist;selectLine.setAttribute('x1',x(i));selectLine.setAttribute('x2',x(i));selectLine.setAttribute('visibility','visible');markers[0].setAttribute('cx',x(i));markers[0].setAttribute('cy',yt(d.temperature));markers[1].setAttribute('cx',x(i));markers[1].setAttribute('cy',yp(d.patients));markers.forEach(n=>n.setAttribute('visibility','visible'));setDetail(detail,date,[`최고기온 ${d.temperature.toFixed(1)}℃`,`환자 ${d.patients}명`],!actual);tooltip.textContent=`${date}\n최고기온 ${d.temperature.toFixed(1)}℃ · 환자 ${d.patients}명`;tooltip.hidden=false;const rect=box.getBoundingClientRect(),sx=rect.width/w,sy=rect.height/h,anchorX=pointerEvent?pointerEvent.clientX-rect.left:x(i)*sx,anchorY=pointerEvent?pointerEvent.clientY-rect.top:yt(d.temperature)*sy;tooltip.style.left=`${clamp(anchorX+12,8,rect.width-tooltip.offsetWidth-8)}px`;tooltip.style.top=`${clamp(anchorY-tooltip.offsetHeight-12,8,rect.height-tooltip.offsetHeight-8)}px`;}
    apply();
  }
  function apply(){
    if(!tempReveal||!patientReveal)return;
    const p=reduceMotion()?1:clamp(pNow);
    tempReveal.setAttribute('width',String(plotWidth*clamp(p/.7)));
    patientReveal.setAttribute('width',String(plotWidth*clamp((p-.22)/.78)));
    bands.forEach(n=>n.style.opacity=String(clamp((p-.18)/.6)*.075));
  }
  detail.textContent=actual?'온열질환자는 응급실 감시체계 표본감시 잠정 집계입니다. 서울 누계 477명(추정 사망 6명).':'날짜를 선택하면 기온과 환자 수를 같은 날짜 위에서 함께 확인합니다. 예시 수치는 관측 자료가 아닙니다.'; build();
  return {update(p){pNow=p;apply();},resize:build};
}

function donutsChart(host, siteData = {}) {
  const summary = siteData.healthSummary;
  const actual = summary?.scope === '전국' && summary.cases > 0;

  const total = actual ? summary.cases : 100;
  const elderly = actual ? summary.elderly65Plus : 63;
  const home = actual ? summary.home : 20;
  const roadside = actual ? summary.roadside : 27;
  const other = actual ? summary.otherPlaces : 53;

  const WARN = '#c0472b';
  const SUN = '#d79a24';
  const MUTE = '#9aa394';

  const { box, detail } = shell(
    host,
    !actual,
    actual
      ? `출처: 질병관리청 전국 온열질환 발생통계 · 증상발생일 ${summary.periodStart}–${summary.periodEnd} · N=${num(total)}명`
      : '인터랙션 예시 · 전국 요약자료 연결 전'
  );

  detail.remove();

  const ageRows = [
    {
      label: actual ? '65세 이상' : '65세 이상 예시',
      count: elderly,
      color: WARN,
    },
    {
      label: actual ? '65세 미만' : '그 외 연령 예시',
      count: total - elderly,
      color: MUTE,
    },
  ];

  box.innerHTML = `
    <div class="hbar-wrap">
      <div class="hbar-group">
        <h4>연령별 발생</h4>
        ${ageRows.map(row => `
          <div class="hbar-row">
            <span class="hbar-label">${row.label}</span>
            <span class="hbar-track">
              <span
                class="hbar-fill"
                style="--w:${(row.count / total * 100).toFixed(2)}%;--c:${row.color}"
              ></span>
            </span>
            <span class="hbar-value">
              <strong>${num(row.count)}</strong>명 ·
              ${(row.count / total * 100).toFixed(1)}%
            </span>
          </div>
        `).join('')}
      </div>

      <div class="hbar-group">
        <h4>증상 발생 장소</h4>

        <div
          class="hbar-stack-track"
          role="img"
          aria-label="전체 온열질환자 중 길가 ${(roadside / total * 100).toFixed(1)}퍼센트, 집 ${(home / total * 100).toFixed(1)}퍼센트, 그 외 장소 ${(other / total * 100).toFixed(1)}퍼센트"
        >
          <span
            class="hbar-stack-segment"
            style="--w:${roadside / total * 100}%;--c:${WARN}"
          ></span>
          <span
            class="hbar-stack-segment"
            style="--w:${home / total * 100}%;--c:${SUN}"
          ></span>
          <span
            class="hbar-stack-segment"
            style="--w:${other / total * 100}%;--c:${MUTE}"
          ></span>
        </div>

        <div class="hbar-stack-axis" aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div>
        <div class="hbar-stack-legend">
          <span><i style="--c:${WARN}"></i>길가 ${num(roadside)}명 · ${(roadside / total * 100).toFixed(1)}%</span>
          <span><i style="--c:${SUN}"></i>집 ${num(home)}명 · ${(home / total * 100).toFixed(1)}%</span>
          <span><i style="--c:${MUTE}"></i>그 외 장소 ${num(other)}명 · ${(other / total * 100).toFixed(1)}%</span>
        </div>
      </div>
    </div>
  `;

  const ageFills = [...box.querySelectorAll('.hbar-fill')];

  function apply(progress) {
    const p = reduceMotion() ? 1 : clamp(progress);

    ageFills.forEach(fill => {
      fill.style.transform = `scaleX(${p})`;
    });

  }

  apply(reduceMotion() ? 1 : 0);

  return {
    update(progress) {
      apply(progress);
    },
    resize() {},
  };
}

function seeded(i, salt=0) { const v=Math.sin(i*127.1+salt*311.7)*43758.5453123;return v-Math.floor(v); }
const demoDongs=Array.from({length:68},(_,i)=>{
  const population=Math.round(34+Math.pow(seeded(i+1,1),1.15)*925);
  const total=Math.round(4+population*.031+seeded(i+1,2)*19);
  const open=Math.max(0,Math.round(total*(.15+seeded(i+1,3)*.37)-(i%17===0?10:0)));
  return {id:i,name:`예시 동 ${String(i+1).padStart(2,'0')}`,population,total,open,rateTotal:total/population*1000,rateOpen:open/population*1000};
});
const demoGus=Array.from({length:25},(_,i)=>{
  const fiscal=17+seeded(i+1,6)*56;
  const population=Math.round(1700+seeded(i+1,9)*10500);
  const total=4+fiscal*.24+seeded(i+1,7)*12;
  const open=2+fiscal*.15+seeded(i+1,8)*6;
  return {id:i,name:`예시 구 ${String(i+1).padStart(2,'0')}`,fiscal,total,open,population,rateTotal:total/population*1000,rateOpen:open/population*1000};
});
function scatterChart(host, fiscal=false,siteData={}) {
  const supplied=fiscal?siteData.gus:siteData.dongs;
  const example=!Array.isArray(supplied)||!supplied.length;
  const data=(example?(fiscal?demoGus:demoDongs):supplied).filter(d=>fiscal||Number.isFinite(d.population));
  const noteText=fiscal
    ?`출처: 서울시 재정자립도 통계 · 서울시 2026 무더위쉼터 · 서울시 독거노인 현황 통계 · N=${data.length}개 자치구.`
    :`출처: 서울시 2026 무더위쉼터 · 서울시 독거노인 현황 통계 · N=${data.length}개 행정동. 인구 결측 ${siteData.multiples?.excludedPopulationCount??0}개 동 제외.`;
  const {box,detail}=shell(host,example,example?'':noteText);
  const tools=document.createElement('div');tools.className='chart-tools';box.before(tools);
  const stateLabel=document.createElement('p');stateLabel.className='scatter-state';box.before(stateLabel);
  const labels=fiscal?{total:'전체 쉼터 · 1천 명당',open:'회원시설 제외 · 1천 명당'}:{total:'전체 쉼터 · 절대 개수',open:'회원시설 제외 · 절대 개수',rateTotal:'전체 쉼터 · 1천 명당',rateOpen:'회원시설 제외 · 1천 명당'};
  let mode=fiscal?'open':'total',lastIncoming,selected=-1,hovered=-1,svg,w,h,m,dots=[],axis,trailLayer,labelLayer,zeroLabelLayer,revealProgress=0;
  stateLabel.textContent=labels[mode];
  for(const [key,label]of Object.entries(labels)) { const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.mode=key;b.setAttribute('aria-pressed',String(key===mode));b.addEventListener('click',()=>setMode(key));tools.append(b); }
  const maxPopulation=Math.max(...data.map(d=>d.population||0));
  const xMax=fiscal?80:Math.max(500,Math.ceil(maxPopulation/500)*500);
  const maxRate=fiscal?Math.max(10,Math.ceil(Math.max(...data.flatMap(d=>[d.rateTotal||0,d.rateOpen||0]))/10)*10):150;
  const maxTotal=Math.max(10,Math.ceil(Math.max(...data.map(d=>Math.max(d.total||0,d.open||0)))/10)*10);
  function maxY(){return fiscal||mode.startsWith('rate')?maxRate:maxTotal;}
  function xVal(d){return fiscal?d.fiscal:d.population;}
  function yVal(d,selectedMode=mode){return d[fiscal?(selectedMode==='total'?'rateTotal':'rateOpen'):selectedMode];}
  const revealOrder=data.map((d,i)=>i).sort((a,b)=>xVal(data[a])-xVal(data[b]));
  function applyReveal(){const progress=clamp(revealProgress)*data.length;revealOrder.forEach((index,rank)=>{const dot=dots[index];if(!dot)return;const opacity=String(clamp(progress-rank));dot.style.opacity=opacity;dot.style.pointerEvents=opacity==='0'?'none':'auto';});}
  function px(d){return m.l+xVal(d)/xMax*(w-m.l-m.r);}
  function py(d){return m.t+(1-clamp((yVal(d)||0)/maxY()))*(h-m.t-m.b);}
  function build(){
    h=stickyPlotHeight(host,box,400);
    const created=makeSVG(box,fiscal?'서울 자치구별 2026 재정자립도와 인구당 쉼터 수':'서울 행정동별 기초수급 독거노인 인구와 쉼터 수',h);svg=created.svg;w=created.width;m={l:w<400?42:49,r:20,t:38,b:49};
    axis=el('g',{},svg);trailLayer=el('g',{'pointer-events':'none'},svg);
    const points=el('g',{},svg);
    dots=data.map((d,i)=>{const n=el('circle',{class:'scatter-dot',r:fiscal?6:4.4,cx:px(d),cy:py(d)},points);n.style.opacity=reduceMotion()?'1':'0';n.style.pointerEvents=reduceMotion()?'auto':'none';n.addEventListener('pointerenter',()=>{hovered=i;show(i);});n.addEventListener('pointerleave',()=>{hovered=-1;show(selected);});n.addEventListener('click',e=>{e.stopPropagation();selected=selected===i?-1:i;show(selected);});return n;});
    zeroLabelLayer=el('g',{'pointer-events':'none'},svg);labelLayer=el('g',{'pointer-events':'none'},svg);
    svg.setAttribute('tabindex','0');svg.setAttribute('aria-label',(fiscal?'자치구':'행정동')+' 비교 차트. 좌우 방향키로 점을 선택합니다.');
    svg.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();selected=(selected+(e.key==='ArrowRight'?1:-1)+data.length)%data.length;show(selected);}if(e.key==='Escape'){selected=-1;show(-1);}});
    svg.addEventListener('click',e=>{const rect=svg.getBoundingClientRect();const xx=(e.clientX-rect.left)*w/rect.width,yy=(e.clientY-rect.top)*h/rect.height;let distance=24,index=-1;data.forEach((d,i)=>{const dist=Math.hypot(px(d)-xx,py(d)-yy);if(dist<distance){distance=dist;index=i;}});if(index>=0){selected=index;show(selected);}});
    draw();
  }
  function draw(){
    if(!svg)return;clear(axis);
    const yTitle=fiscal||mode.startsWith('rate')?'대상 인구 1천 명당 쉼터 (개)':'쉼터 (개)';
    drawAxes(axis,w,h,{margin:m,maxX:xMax,maxY:maxY(),xTitle:fiscal?'재정자립도 2026 (%)':'기초수급 독거노인 인구 (명)',yTitle,xFormat:n=>num(Math.round(n)),yFormat:n=>num((fiscal||mode.startsWith('rate'))?Math.round(n*10)/10:Math.round(n)),xTicks:4,yTicks:4});
    const clipped=mode.startsWith('rate')&&!fiscal&&data.filter(d=>Number.isFinite(d[mode])&&d[mode]>maxRate).length;
    const zeroDongs=!fiscal&&(mode==='open'||mode==='rateOpen')?data.filter(d=>d.open===0):[];
    stateLabel.textContent=labels[mode]+(clipped?` · 위쪽 경계 초과 ${clipped}개, 선택값 표시`:'')+(zeroDongs.length?` · 0곳 ${zeroDongs.length}개 동 표시`:fiscal?' · 0–'+maxRate:'');
    dots.forEach((n,i)=>{n.setAttribute('cx',px(data[i]));n.setAttribute('cy',py(data[i]));n.classList.toggle('is-over-range',mode.startsWith('rate')&&Number.isFinite(data[i][mode])&&data[i][mode]>maxRate);});
    clear(zeroLabelLayer);
    zeroDongs.forEach((d,i)=>{const x=px(d),y=py(d),labelY=y-10-i*12;line(zeroLabelLayer,x,y-2,x+5,labelY+2,{class:'scatter-zero-guide'});text(zeroLabelLayer,x+7,labelY,d.name,{class:'scatter-zero-label'});});
    tools.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    show(selected);applyReveal();
  }
  function setMode(next){if(!labels[next]||next===mode)return;const previous=mode;mode=next;clear(trailLayer);if(selected>=0&&svg){const d=data[selected];const sameUnits=fiscal||previous.startsWith('rate')===mode.startsWith('rate');if(sameUnits){const oldY=m.t+(1-yVal(d,previous)/maxY())*(h-m.t-m.b);line(trailLayer,px(d),oldY,px(d),py(d),{class:'scatter-trail'});}}draw();}
  function show(i){
    if(!svg)return;dots.forEach((n,j)=>{n.classList.toggle('is-picked',j===i);n.classList.toggle('is-dim',i>=0&&j!==i);n.setAttribute('r',j===i?7:(fiscal?6:4.4));});clear(labelLayer);
    if(i<0){detail.textContent=example?'점은 상태 전환을 확인하기 위한 예시입니다. 클릭·탭하거나 차트에서 좌우 방향키로 개별 값을 선택하세요.':'동별 자료를 표시했습니다. 클릭·탭하거나 차트에서 좌우 방향키로 개별 값을 선택하세요.';return;}
    const d=data[i];let xx=px(d)+10,anchor='start';if(xx>w-95){xx=px(d)-10;anchor='end';}text(labelLayer,xx,Math.max(31,py(d)-10),d.name,{'text-anchor':anchor,class:'scatter-label'});
    if(fiscal)setDetail(detail,d.name,[`재정자립도 ${d.fiscal.toFixed(1)}%`,`전체 ${d.rateTotal.toFixed(2)}개 / 회원시설 제외 ${d.rateOpen.toFixed(2)}개 (1천 명당)`],example);
    else setDetail(detail,d.name,[`기초수급 독거노인 인구 ${num(d.population)}명`,`전체 ${d.total}곳 / 회원시설 제외 ${d.open}곳`,`${labels[mode]} ${mode.startsWith('rate')?d[mode].toFixed(2):d[mode]}${mode.startsWith('rate')?'개':'곳'}`,d.registeredElderly!=null?`등록 노인 인구 ${num(d.registeredElderly)}명`:null].filter(Boolean),example);
  }
  build();
  return {update(p,state={}){revealProgress=reduceMotion()?1:clamp(p);applyReveal();let next=state.mode;if(fiscal&&typeof state.open==='boolean')next=state.open?'open':'total';if(next!==lastIncoming){lastIncoming=next;if(labels[next])setMode(next);}},resize:build};
}

function multiplesChart(host,multiples={}){
  const example=!Number.isFinite(multiples.population);
  const {box,detail}=shell(host,example,example?'원고 제공 비교값':`출처: 서울시 2026 무더위쉼터 · 서울시 독거노인 현황 통계 · 하위·상위 25% 각 ${multiples.groupSize}개 동 · 인구 결측 ${multiples.excludedPopulationCount}개 동 제외.`);
  const source=example?{population:9.3,total:1.9,open:1.4}:multiples;
  const data=[['기초수급 독거노인 인구',source.population],['전체 쉼터',source.total],['회원시설 제외',source.open]];
  box.innerHTML='<div class="multiple-rows">'+data.map(([name,v])=>`<div class="multiple-row"><span class="multiple-name">${name}</span><div class="multiple-track"><span class="multiple-baseline" aria-hidden="true"></span><div class="multiple-bar" style="width:${v/10*100}%"></div></div><span class="multiple-value">${v.toFixed(1)}<small style="font-size:12px">배</small></span></div>`).join('')+'</div><div class="multiple-axis"><span>0</span><span>하위 집단 = 1</span><span>10배</span></div>';
  detail.textContent=example?'대상 인구 상·하위 25% 집단 비교. 원자료 연결 전 예시입니다.':`하위 집단 ${multiples.groupSize}개 동 합계를 1로 환산했습니다. 상위 집단도 같은 수의 동이며, 인구 결측 ${multiples.excludedPopulationCount}개 동은 두 집단 비교에서 제외했습니다.`;
  const bars=[...box.querySelectorAll('.multiple-bar')];return {update(p){bars.forEach((b,i)=>b.style.transform=`scaleX(${reduceMotion()?1:clamp(p*1.5-i*.13)})`);},resize(){}};
}

function mapChart(host,siteData={}){
  const pointCount=siteData.mapFacilities?.length||siteData.facilities?.length||0;
  // 출처는 지도 아래 독립된 캡션으로 표시한다.
  const {box,detail}=shell(host,!pointCount,'');
  const status=document.createElement('div');status.className='map-status';status.innerHTML='<span></span>';box.before(status);
  const legend=document.createElement('div');legend.className='map-legend';legend.innerHTML='<span class="map-member-key"><i class="map-member-point-key" aria-hidden="true"></i>회원시설</span><span class="map-open-key"><i class="map-point-key" aria-hidden="true"></i>실질쉼터</span>';box.before(legend);
  const source=document.createElement('p');source.className='chart-data-note map-source';source.textContent='출처: 행정동 경계 · 서울시 2026 무더위쉼터.';host.append(source);
  const tooltip=document.createElement('div');tooltip.className='map-hover-tooltip';tooltip.hidden=true;host.append(tooltip);
  let geo=null,geoKey='',open=false,lastIncoming,points=[],districts=[],w=600,h=440,svg,hoveredDistrict=null,hoveredPointer=null;
  const guByName=new Map((siteData.gus||[]).map(g=>[g.name,g]));
  const geoKeys=new WeakMap();
  function renderTooltip(){
    if(!hoveredDistrict?.gu||!hoveredPointer){tooltip.hidden=true;return;}
    const key=open?'open':'total',count=hoveredDistrict.gu[key];
    if(!Number.isFinite(count)){tooltip.hidden=true;return;}
    tooltip.textContent=`${hoveredDistrict.name} · ${open?'회원시설 제외 ':''}쉼터 ${num(count)}곳`;
    const rect=host.getBoundingClientRect();
    tooltip.style.left=`${hoveredPointer.x-rect.left}px`;
    tooltip.style.top=`${hoveredPointer.y-rect.top-8}px`;
    tooltip.hidden=false;
  }
  function showTooltip(e,district){hoveredDistrict=district;hoveredPointer={x:e.clientX,y:e.clientY};renderTooltip();}
  function hideTooltip(district){if(hoveredDistrict?.node!==district.node)return;hoveredDistrict=null;hoveredPointer=null;tooltip.hidden=true;}
  function installGeo(next){
    if(!next||typeof next!=='object')return;
    let key=geoKeys.get(next);
    if(!key){key=JSON.stringify(next);geoKeys.set(next,key);}
    geo=next;if(key===geoKey)return;geoKey=key;build();
  }
  function color(value,min,max){
    const a=[230,233,223],b=[42,73,66],p=clamp((value-min)/Math.max(1,max-min));
    return '#'+a.map((v,i)=>Math.round(v+(b[i]-v)*p).toString(16).padStart(2,'0')).join('');
  }
  function build(){
    if(!geo){box.innerHTML='<div class="map-unconnected"><b>서울의 쉼터 지도</b><p>자치구 경계 데이터를 불러오지 못했습니다.<br>경계 파일과 데이터 경로를 확인해 주세요.</p></div>';return;}
    const mapHeight=Math.max(innerWidth<=720?220:360,stickyPlotHeight(host,box,760));
    const created=makeSVG(box,'서울 자치구별 무더위쉼터 수와 실제 시설 좌표. 전체 4,092곳과 회원시설 제외 1,254곳.',mapHeight);svg=created.svg;w=created.width;h=created.height;
    const features=geo.type==='FeatureCollection'?geo.features:[geo];
    const all=[];features.forEach(f=>{const g=f.geometry||f;if(g.type==='Polygon')g.coordinates.forEach(r=>r.forEach(c=>all.push(c)));if(g.type==='MultiPolygon')g.coordinates.forEach(p=>p.forEach(r=>r.forEach(c=>all.push(c))));});
    if(!all.length){box.innerHTML='<div class="map-unconnected"><b>서울의 쉼터 지도</b><p>자치구 경계에 표시할 좌표가 없습니다.</p></div>';return;}
    const bounds=[Math.min(...all.map(c=>c[0])),Math.min(...all.map(c=>c[1])),Math.max(...all.map(c=>c[0])),Math.max(...all.map(c=>c[1]))];
    const cos=Math.cos((bounds[1]+bounds[3])/2*Math.PI/180),dx=(bounds[2]-bounds[0])*cos,dy=bounds[3]-bounds[1],scale=Math.min((w-34)/dx,(h-28)/dy),ox=(w-dx*scale)/2,oy=(h-dy*scale)/2;
    const project=c=>[ox+(c[0]-bounds[0])*cos*scale,h-oy-(c[1]-bounds[1])*scale];
    const rings=g=>g.type==='Polygon'?g.coordinates:g.type==='MultiPolygon'?g.coordinates.flat():[];
    districts=[];
    features.forEach(f=>{
      const geometry=f.geometry||f,name=f.properties?.name||f.properties?.NAME||f.properties?.adm_nm||f.properties?.SIG_KOR_NM||'서울 자치구';
      const d=rings(geometry).map(r=>r.map((c,j)=>(j?'L':'M')+project(c).map(v=>v.toFixed(1)).join(',')).join(' ')+'Z').join(' ');
      const n=el('path',{d,class:'map-district'},svg),gu=guByName.get(name),district={node:n,name,gu};
      n.addEventListener('pointerenter',e=>showTooltip(e,district));
      n.addEventListener('pointermove',e=>showTooltip(e,district));
      n.addEventListener('pointerleave',()=>hideTooltip(district));
      n.addEventListener('click',()=>gu?setDetail(detail,name,[`전체 ${num(gu.total)}곳`,`회원시설 제외 ${num(gu.open)}곳`,`2026 재정자립도 ${gu.fiscal.toFixed(1)}%`]):setDetail(detail,name,['자치구 집계 자료를 찾을 수 없습니다.']));
      districts.push(district);
    });
    points=[];
    for(const facility of siteData.mapFacilities||siteData.facilities||[]){
      const [x,y]=project([facility.lon,facility.lat]);
      const n=el('circle',{cx:x,cy:y,r:w<400?1.9:2.5,class:'map-dot '+(facility.member?'excluded':'map-dot-open'),'pointer-events':'none'},svg);
      points.push({node:n,member:Boolean(facility.member)});
    }
    apply();
  }
  function apply(){
    const key=open?'open':'total',max=Math.max(...districts.map(d=>d.gu?.[key]||0));
    status.querySelector('span').textContent='전체 등록 쉼터';
    const noMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    points.forEach(p=>{p.node.style.transition=noMotion?'none':'opacity .45s ease';p.node.style.visibility='visible';p.node.style.opacity=String(open&&p.member?0:1);});
    districts.forEach(d=>d.node.setAttribute('fill',color(d.gu?.[key]||0,0,max)));
    renderTooltip();
  }
  build();apply();
  return {update(p,state={}){if(state.geojson&&state.geojson!==geo)installGeo(state.geojson);if(typeof state.open==='boolean'&&state.open!==lastIncoming){lastIncoming=state.open;open=state.open;apply();}},resize:build};
}

function financeTableChart(host,quartiles=[]){
  const actual=Array.isArray(quartiles)&&quartiles.length===4;
  const {box,detail}=shell(host,!actual,actual?'출처: 서울시 재정자립도 통계 · 서울시 2026 무더위쉼터 · 서울시 독거노인 현황 통계 · N=25개 자치구.':'원고 제공 집단 합계 · 단위와 분모를 함께 읽습니다');
  const data=actual?quartiles.map(d=>[d.name,d.guCount,d.population,d.total,d.open,d.rate]):[['하위',7,65542,1313,328,5.0],['중하위',6,42521,1012,288,6.8],['중상위',6,32667,1011,323,9.9],['상위',6,20987,756,315,15.0]];
  box.innerHTML=`<div class="finance-table-wrap"><table class="finance-table"><thead><tr><th>재정 집단</th><th class="finance-extra">구 수</th><th data-col="population">대상 인구<br>(명)</th><th class="finance-extra">전체 쉼터<br>(곳)</th><th data-col="open">제외 후<br>(곳)</th><th data-col="rate">1천 명당<br>제외 후 (개)</th></tr></thead><tbody>${data.map((d,i)=>`<tr><td><button type="button" data-group="${i}" aria-pressed="false">${d[0]}</button></td><td class="finance-extra">${d[1]}</td><td data-col="population">${num(d[2])}</td><td class="finance-extra">${num(d[3])}</td><td data-col="open">${num(d[4])}</td><td data-col="rate"><div class="finance-cellbar"><span>${d[5].toFixed(1)}</span><i style="width:${d[5]/15*40}px" aria-hidden="true"></i></div></td></tr>`).join('')}</tbody></table></div>`;
  box.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{box.querySelectorAll('tr').forEach(tr=>tr.classList.remove('is-picked'));box.querySelectorAll('button').forEach(n=>n.setAttribute('aria-pressed','false'));b.closest('tr').classList.add('is-picked');b.setAttribute('aria-pressed','true');const d=data[Number(b.dataset.group)];setDetail(detail,d[0]+' 집단',[`${d[1]}개 구`,`대상 ${num(d[2])}명`,`제외 후 ${num(d[4])}곳`,`1천 명당 ${d[5].toFixed(1)}개`]);}));
  detail.textContent='지표는 2026년 재정자립도 순으로 자치구를 네 집단으로 나눈 뒤, 집단별로 회원시설을 제외한 쉼터 수 합계를 기초생활수급 독거노인 인구 합계로 나누고 1,000을 곱해 계산했습니다.';
  let last='';return {update(p,state={}){const col=state.column||['population','open','rate'][Math.min(2,Math.floor(p*3))];if(last===col)return;last=col;box.querySelectorAll('[data-col]').forEach(n=>n.classList.toggle('is-current',n.dataset.col===col));},resize(){}};
}

function wardChart(host,siteData={}){
  const data=(siteData.dongs||[]).filter(d=>['여의동','신길4동'].includes(d.name));
  const actual=data.length===2;
  const rows=actual?data:[{name:'여의동',population:48,open:3,rateOpen:62.5},{name:'신길4동',population:368,open:2,rateOpen:5.43}];
  const {box,detail}=shell(host,!actual,actual?'출처: 서울시 2026 무더위쉼터 · 서울시 독거노인 현황 통계.':'원고 제공 두 동의 비교 · 원래 인구와 시설 수를 함께 표시');
  let mode='population',lastIncoming;
  const tools=document.createElement('div');tools.className='chart-tools';box.before(tools);
  for(const [key,label]of Object.entries({population:'대상 인구',open:'회원시설 제외 쉼터',rate:'1천 명당'})){const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.mode=key;b.addEventListener('click',()=>{mode=key;draw();});tools.append(b);}
  box.innerHTML='<p class="scatter-state ward-state"></p>'+rows.map(d=>`<div class="ward-row"><div class="ward-label"><span>${d.name}</span><strong></strong></div><div class="ward-track"><div class="ward-bar"></div></div><div class="ward-facts"><span>대상 인구 ${d.population??'자료 없음'}명</span><span>제외 후 쉼터 ${d.open}곳</span></div></div>`).join('');
  function draw(){const max=mode==='population'?500:mode==='open'?15:150;box.querySelector('.ward-state').textContent=mode==='population'?'기초수급 독거노인 인구 (명)':mode==='open'?'회원시설 제외 쉼터 (곳)':'대상 인구 1천 명당 회원시설 제외 쉼터 (개)';box.querySelectorAll('.ward-row').forEach((row,i)=>{const d=rows[i],value=mode==='rate'?d.rateOpen:d[mode];row.querySelector('strong').textContent=(value==null?'자료 없음':(mode==='rate'?value.toFixed(2):num(value)))+(mode==='population'?'명':mode==='open'?'곳':'개');row.querySelector('.ward-bar').style.width=(Number.isFinite(value)?value/max*100:0)+'%';});tools.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));detail.textContent=actual?'기존 기초수급 독거노인 인구와 회원시설 제외 쉼터 수로 계산했습니다.':'두 동의 사례 비교입니다. 영등포구 전체의 평균을 뜻하지 않습니다.';}
  draw();return {update(p,state={}){const next=state.mode==='shelters'?'open':state.mode;if(next!==lastIncoming){lastIncoming=next;if(['population','open','rate'].includes(next)){mode=next;draw();}}},resize(){}};
}

function waffleChart(host,totals={}){
  const additional=Number.isFinite(totals.additional)?totals.additional:974,total=Number.isFinite(totals.shelters)?totals.shelters:4092,rate=additional/total*100;
  const {box,detail}=shell(host,false,`출처: 서울시 2026 무더위쉼터`);
  const portion=rate;
  box.innerHTML=`<div class="waffle-layout"><div class="waffle-grid" role="img" aria-label="전체 ${num(total)}곳 중 추가운영 등록 ${num(additional)}곳, 약 ${rate.toFixed(1)}퍼센트">${Array.from({length:100},()=>'<span class="waffle-cell" aria-hidden="true"></span>').join('')}</div><div><div class="waffle-legend"><i aria-hidden="true"></i>추가운영 등록</div><div class="waffle-rate">${rate.toFixed(1)}<small>%</small></div><p class="waffle-count">전체 ${num(total)}곳 중<br><strong style="color:var(--ink,#2c302b);font-weight:500">${num(additional)}곳</strong></p></div></div>`;
  detail.textContent='추가운영 등록 여부를 표시합니다. 등록되지 않았다는 사실만으로 주말 휴무를 뜻하지 않습니다.';
  const cells=[...box.querySelectorAll('.waffle-cell')];let last=-1;
  return {update(p){const n=(reduceMotion()?1:p)*portion;const rounded=Math.round(n*100);if(rounded===last)return;last=rounded;cells.forEach((c,i)=>c.style.setProperty('--portion',clamp(n-i)));},resize(){}};
}

/** Mount once after article markup is present. update() is cheap enough for scroll frames. */
function initCharts(siteData={}){
  const factories={calendar:h=>calendarChart(h,siteData),heatline:h=>heatlineChart(h,siteData),donuts:h=>donutsChart(h,siteData),map:h=>mapChart(h,siteData),scatter:h=>scatterChart(h,false,siteData),multiples:h=>multiplesChart(h,siteData.multiples||{}),finance:h=>scatterChart(h,true,siteData),financeTable:h=>financeTableChart(h,siteData.quartiles||[]),ward:h=>wardChart(h,siteData),waffle:h=>waffleChart(h,siteData.totals||{})};
  const controllers=new Map();
  document.querySelectorAll('[data-chart]').forEach(host=>{const name=host.dataset.chart;if(!factories[name]||controllers.has(name))return;try{const controller=factories[name](host);controllers.set(name,{...controller,host,width:host.clientWidth,viewportHeight:window.innerHeight});}catch(error){console.error('Chart mount failed:',name,error);host.innerHTML='<p class="chart-data-note">차트 화면을 준비하고 있습니다.</p>';}});
  let resizeFrame=0;
  const redraw=()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{controllers.forEach(c=>{const w=c.host.clientWidth;if(w>0&&(Math.abs(w-c.width)>2||c.viewportHeight!==window.innerHeight)){c.width=w;c.viewportHeight=window.innerHeight;c.resize?.();}});});};
  const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(redraw):null;
  controllers.forEach(c=>observer?.observe(c.host));window.addEventListener('resize',redraw,{passive:true});
  return {
    update(name,progress=1,state={}){const c=controllers.get(name);if(c)c.update?.(clamp(progress),state||{});},
    redrawAll(){controllers.forEach(c=>{if(c.host.clientWidth>0){c.width=c.host.clientWidth;c.viewportHeight=window.innerHeight;c.resize?.();}});},
    destroy(){observer?.disconnect();window.removeEventListener('resize',redraw);cancelAnimationFrame(resizeFrame);}
  };
}

return initCharts;})();
