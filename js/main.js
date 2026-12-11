const root = document.documentElement;
const byId = id => document.getElementById(id);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const unit = (value, start, end) => clamp((value - start) / Math.max(1e-6, end - start));
const smooth = value => {
  const progress = clamp(value);
  return progress * progress * (3 - 2 * progress);
};
const mix = (start, end, progress) => start + (end - start) * progress;

const controller = initCharts(siteData);
const sections = Object.fromEntries(
  ['opening', 'toll', 'people', 'body', 'housing', 'shelter', 'enough', 'shelter-map', 'access', 'zero', 'ending']
    .map(id => [id, byId(id)])
);

const photo = byId('world-master-photo');
const progressBar = byId('reading-progress');
const toc = byId('toc-panel');
const tocToggle = byId('toc-toggle');
const calendarHost = byId('calendar-chart');
let framePending = false;
let naturalWidth = 1536;
let naturalHeight = 1024;

function setProperty(name, value) {
  const formatted = typeof value === 'number' ? value.toFixed(4) : value;
  root.style.setProperty(name, formatted);
}

function viewportProgress(element, startRatio = 1) {
  const rect = element.getBoundingClientRect();
  const start = innerHeight * startRatio;
  const end = (innerHeight - rect.height) / 2;
  return clamp((start - rect.top) / Math.max(1, start - end));
}

function renderZeroShelterRows() {
  const rows = (siteData.dongs || []).filter(dong => dong.open === 0);
  const tbody = document.querySelector('#zero-table tbody');
  if (!rows.length || !tbody) return;

  const format = value => Number(value).toLocaleString('ko-KR');
  tbody.innerHTML = rows
    .slice()
    .sort((a, b) => (b.population || 0) - (a.population || 0))
    .map(dong => `
      <tr>
        <th scope="row">${dong.name}</th>
        <td>${dong.gu || ''}</td>
        <td class="num">${format(dong.population)}명</td>
        <td class="num">${format(dong.total)}곳</td>
        <td class="num zero-cell">0곳</td>
      </tr>`)
    .join('');
}

renderZeroShelterRows();

const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) entry.target.classList.add('is-visible');
  });
}, { threshold: 0.08 });

document.querySelectorAll('.photo-copy, .end-copy').forEach(element => {
  element.classList.add('reveal');
  revealObserver.observe(element);
});

// Split narrative text into individually revealable characters.
const writeTargets = [];
const stickyWriteIds = new Set(['need', 'limits', 'finance-question', 'finance-reading']);

function splitIntoCharacters(element) {
  if (element.dataset.inkSplit) return;
  element.dataset.inkSplit = '1';

  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  let node;
  while ((node = walker.nextNode())) {
    if (node.nodeValue.trim()) textNodes.push(node);
  }

  textNodes.forEach(textNode => {
    const fragment = document.createDocumentFragment();
    for (const character of textNode.nodeValue) {
      if (/\s/.test(character)) {
        fragment.appendChild(document.createTextNode(character));
        continue;
      }

      const span = document.createElement('span');
      span.className = 'ink-char';
      span.textContent = character;
      fragment.appendChild(span);
    }
    textNode.parentNode.replaceChild(fragment, textNode);
  });
}

document.querySelectorAll(
  '.wall-section .narrative, .question-section .narrative, .editorial-note .narrative, #finance-reading .narrative'
).forEach(element => {
  splitIntoCharacters(element);
  const characters = [...element.querySelectorAll('.ink-char')];
  if (!characters.length) return;

  element.classList.add('ink-write');
  const section = element.closest('section');
  const sticky = section && stickyWriteIds.has(section.id);
  if (sticky) section.classList.add('ink-stage');
  writeTargets.push({ element, characters, section, sticky });
});

function updateInkWriting() {
  for (const target of writeTargets) {
    let progress;

    if (target.sticky && target.section) {
      const rect = target.section.getBoundingClientRect();
      const span = rect.height - innerHeight * 0.5;
      progress = reducedMotion.matches
        ? 1
        : clamp((innerHeight * 0.72 - rect.top) / Math.max(1, span));
    } else {
      const rect = target.element.getBoundingClientRect();
      const start = innerHeight * 0.86;
      const end = innerHeight * 0.3;
      progress = reducedMotion.matches
        ? 1
        : clamp((start - rect.top) / Math.max(1, start - end));
    }

    const shown = Math.round(progress * target.characters.length);
    if (target.shown === shown) continue;
    target.shown = shown;
    target.characters.forEach((character, index) => {
      character.classList.toggle('is-inked', index < shown);
    });
  }
}

function updateCamera(scrollY, viewportHeight, introProgress) {
  const mobile = innerWidth <= 720;
  const wall = { x: mobile ? 0.58 : 0.5, y: 0.48, zoom: 1 };
  const enter = smooth(unit(
    scrollY,
    sections.body.offsetTop - viewportHeight * 0.2,
    sections.housing.offsetTop - viewportHeight * 0.2
  ));
  const leave = smooth(unit(
    scrollY,
    sections['shelter-map'].offsetTop - viewportHeight * 0.95,
    sections['shelter-map'].offsetTop - viewportHeight * 0.35
  ));
  setProperty('--home-opacity', enter * (1 - leave));

  const ending = smooth(unit(
    scrollY,
    sections.ending.offsetTop - viewportHeight * 0.55,
    sections.ending.offsetTop + viewportHeight * 0.45
  ));
  const focusX = mix(mix(0.5, wall.x, introProgress), 0.48, ending);
  const focusY = mix(mix(0.5, wall.y, introProgress), 0.5, ending);
  const zoom = mix(mix(1, wall.zoom, introProgress), 1, ending);
  const scale = Math.max(innerWidth / naturalWidth, viewportHeight / naturalHeight) * zoom;
  const x = clamp(innerWidth * 0.5 - naturalWidth * focusX * scale, innerWidth - naturalWidth * scale, 0);
  const y = clamp(viewportHeight * 0.5 - naturalHeight * focusY * scale, viewportHeight - naturalHeight * scale, 0);

  setProperty('--world-width', `${naturalWidth}px`);
  setProperty('--world-height', `${naturalHeight}px`);
  setProperty('--world-scale', scale);
  setProperty('--world-x', `${x.toFixed(2)}px`);
  setProperty('--world-y', `${y.toFixed(2)}px`);
}

function updateScene() {
  const viewportHeight = innerHeight;
  const scrollY = window.scrollY;
  const opening = sections.opening;
  const heroProgress = clamp(
    (scrollY - opening.offsetTop) / Math.max(1, opening.offsetHeight - viewportHeight)
  );
  const introProgress = reducedMotion.matches
    ? (heroProgress > 0.82 ? 1 : 0)
    : smooth(unit(heroProgress, 0.12, 0.86));

  setProperty('--world-master', introProgress);
  setProperty('--alley-opacity', 1 - introProgress);
  setProperty('--hero-title', 1);
  setProperty('--hero-y', '0px');
  setProperty('--hero-copy-fade', 1 - introProgress);
  setProperty('--scroll-cue-opacity', 1 - unit(heroProgress, 0.03, 0.14));

  const heat = smooth(unit(
    scrollY,
    sections.toll.offsetTop - viewportHeight,
    sections.people.offsetTop + viewportHeight * 0.25
  ));
  setProperty('--heat-level', reducedMotion.matches ? 0.45 : mix(0.18, 1, heat));
  setProperty('--burn-level', reducedMotion.matches ? 0.35 : mix(0.1, 1, heat));

  const shadeIn = smooth(unit(
    scrollY,
    sections.shelter.offsetTop - viewportHeight * 0.95,
    sections.shelter.offsetTop + viewportHeight * 0.2
  ));
  const shadeOut = smooth(unit(
    scrollY,
    sections['shelter-map'].offsetTop - viewportHeight * 0.95,
    sections['shelter-map'].offsetTop - viewportHeight * 0.35
  ));
  const shade = shadeIn * (1 - shadeOut);
  setProperty('--shade-opacity', shade);
  setProperty('--shade-left', `${(-15 + 149 * shade).toFixed(2)}%`);
  setProperty('--shade-middle', `${(-25 + 135 * shade).toFixed(2)}%`);
  setProperty('--shade-right', `${(-35 + 126 * shade).toFixed(2)}%`);

  const personIn = smooth(unit(
    scrollY,
    sections.body.offsetTop - viewportHeight * 0.65,
    sections.body.offsetTop + viewportHeight * 0.05
  ));
  const personOut = smooth(unit(
    scrollY,
    sections.housing.offsetTop - viewportHeight * 0.8,
    sections.housing.offsetTop - viewportHeight * 0.15
  ));
  setProperty('--person-opacity', personIn * (1 - personOut));
  setProperty('--person-x', `${((1 - personIn) * 15 - personOut * 8).toFixed(2)}vw`);

  const accessIn = smooth(unit(
    scrollY,
    sections.access.offsetTop - viewportHeight * 0.55,
    sections.access.offsetTop
  ));
  const accessOut = smooth(unit(
    scrollY,
    sections.zero.offsetTop - viewportHeight * 0.55,
    sections.zero.offsetTop
  ));
  setProperty('--access-opacity', accessIn * (1 - accessOut));
  setProperty(
    '--question-progress',
    reducedMotion.matches
      ? 1
      : smooth(unit(viewportHeight * 0.75 - sections.enough.getBoundingClientRect().top, 0, viewportHeight * 0.55))
  );

  updateCamera(scrollY, viewportHeight, introProgress);
}

function updateGroup(id, name) {
  const group = byId(id);
  if (!group) return;

  const steps = [...group.querySelectorAll('.step')];
  if (!steps.length) return;

  const activeLine = innerHeight * (innerWidth <= 720 ? 0.78 : 0.49);
  let activeStep = steps[0];
  steps.forEach(step => {
    if (step.getBoundingClientRect().top <= activeLine) activeStep = step;
  });
  steps.forEach(step => step.classList.toggle('is-active', step === activeStep));

  const mode = activeStep.dataset.mode || 'total';
  const chart = group.querySelector('[data-chart]');
  const progress = reducedMotion.matches ? 1 : (chart ? viewportProgress(chart) : 0);

  if (name === 'map') {
    controller.update(name, progress, { open: mode === 'open', geojson: mapGeo });
  } else if (name === 'finance') {
    controller.update(name, progress, { open: mode === 'open' });
  } else {
    controller.update(name, progress, { mode });
  }
}

function updateCalendar() {
  if (!calendarHost) return;
  const progress = reducedMotion.matches ? 1 : viewportProgress(calendarHost, 0.8);
  controller.update('calendar', progress, {});
  setProperty('--calendar-done', reducedMotion.matches ? 1 : smooth(unit(progress, 0.96, 1)));
}

function renderFrame() {
  framePending = false;
  updateScene();
  updateInkWriting();

  if (progressBar) {
    const total = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    progressBar.style.width = `${clamp(window.scrollY / total) * 100}%`;
  }

  for (const name of ['heatline', 'donuts', 'multiples', 'financeTable', 'ward', 'waffle']) {
    const chart = document.querySelector(`[data-chart="${name}"]`);
    if (!chart) continue;
    const progress = viewportProgress(chart, name === 'heatline' ? 0.8 : 1);
    controller.update(name, reducedMotion.matches ? 1 : progress, {});
  }

  updateCalendar();
  updateGroup('shelter-map', 'map');
  updateGroup('distribution', 'scatter');
  updateGroup('finance', 'finance');
}

function scheduleFrame() {
  if (framePending) return;
  framePending = true;
  requestAnimationFrame(renderFrame);
}

function setupNavigation() {
  tocToggle?.addEventListener('click', () => {
    const open = toc?.hidden ?? true;
    if (toc) toc.hidden = !open;
    tocToggle.setAttribute('aria-expanded', String(open));
  });

  toc?.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      toc.hidden = true;
      tocToggle?.setAttribute('aria-expanded', 'false');
    });
  });

  addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !toc || toc.hidden) return;
    toc.hidden = true;
    tocToggle?.setAttribute('aria-expanded', 'false');
    tocToggle?.focus();
  });
}

function renderPatientPictograms() {
  const container = byId('patient-pictograms');
  if (!container) return;

  container.innerHTML = Array.from({ length: 14 }, () => `
    <svg viewBox="0 0 24 46" aria-hidden="true">
      <circle cx="12" cy="6" r="4" fill="currentColor" />
      <path d="M7 15Q12 11 17 15L20 28M7 15L4 28M8 16V31L7 43M16 16V31L17 43M8 29H16"
        fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" />
    </svg>`).join('');
}

setupNavigation();
renderPatientPictograms();

addEventListener('scroll', scheduleFrame, { passive: true });
addEventListener('resize', () => {
  controller.redrawAll();
  scheduleFrame();
}, { passive: true });
reducedMotion.addEventListener('change', scheduleFrame);

photo?.addEventListener('load', () => {
  naturalWidth = photo.naturalWidth;
  naturalHeight = photo.naturalHeight;
  scheduleFrame();
});

if (photo?.complete && photo.naturalWidth) {
  naturalWidth = photo.naturalWidth;
  naturalHeight = photo.naturalHeight;
}

if ('fonts' in document) {
  document.fonts.ready.then(() => {
    controller.redrawAll();
    scheduleFrame();
  });
}

scheduleFrame();
