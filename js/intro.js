/* 인트로 오버레이 제어 — 그늘 커튼/나뭇잎 생성, 클릭 전환, 매미 배경음 재생.
   클릭(또는 Enter/Space) 시: 그늘이 흩어지고, 오버레이가 사라지며, 배경음이 재생된다.
   오디오 자동재생은 브라우저가 막으므로 사용자 클릭 시점에 시작한다. */
(function () {
  const overlayEl = document.getElementById('loaderOverlay');
  if (!overlayEl) return;

  const canopyEl = document.getElementById('denseCanopy');
  const particlesEl = document.getElementById('leafParticles');
  const audioEl = document.getElementById('cicada-audio');

  document.body.classList.add('intro-locked');

  const reduceMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const rand = (min, max) => Math.random() * (max - min) + min;
  const randInt = (min, max) => Math.floor(rand(min, max + 1));

  // 1. 촘촘한 10x6 초록 그늘 셀 (각 셀 랜덤 라운드/이동/회전)
  const cols = 10, rows = 6;
  const centerCol = (cols - 1) / 2, centerRow = (rows - 1) / 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = document.createElement('div');
      cell.className = 'canopy-cell';
      const dx = c - centerCol, dy = r - centerRow, dist = Math.hypot(dx, dy);
      cell.style.setProperty('--delay', (dist * 0.04 + rand(0, 0.08)).toFixed(3) + 's');
      cell.style.setProperty('--tx', (dx * 55 + rand(-110, 110)).toFixed(0) + 'px');
      cell.style.setProperty('--ty', (dy * 55 + rand(-110, 110)).toFixed(0) + 'px');
      cell.style.setProperty('--rot', rand(-75, 75).toFixed(0) + 'deg');
      cell.style.setProperty('--r1', randInt(5, 90) + '%');
      cell.style.setProperty('--r2', randInt(5, 90) + '%');
      cell.style.setProperty('--r3', randInt(5, 90) + '%');
      cell.style.setProperty('--r4', randInt(5, 90) + '%');
      canopyEl.appendChild(cell);
    }
  }

  // 2. 랜덤 나뭇잎 40장
  const leafColors = ['#009944', '#0b7d3b', '#18b35a', '#2ea85a', '#4bc97c', '#056630'];
  const leafShapes = [
    (color) => `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M20.5 3.5C12.5 4 5.5 9.5 4 17.5C3.8 18.6 4.2 19.6 4.8 20.2C5.4 20.8 6.4 21.2 7.5 21C15.5 19.5 21 12.5 21.5 4.5C21.5 3.9 21.1 3.5 20.5 3.5Z" fill="${color}"/><path d="M5.5 18.5L17.5 6.5" stroke="#ffffff" stroke-opacity="0.45" stroke-width="1.3" stroke-linecap="round"/></svg>`,
    (color) => `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 3C7.5 6.5 5 11 5.5 15.8C5.9 19 8.6 21 12 21C15.4 21 18.1 19 18.5 15.8C19 11 16.5 6.5 12 3Z" fill="${color}"/><path d="M12 6.5V19.5" stroke="#ffffff" stroke-opacity="0.4" stroke-width="1.3" stroke-linecap="round"/></svg>`,
    (color) => `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M3.5 13.5C5.5 7.5 11.5 4.5 19.5 5.5C20.3 5.6 20.8 6.3 20.6 7.1C18.8 14.8 13.5 19.2 6.2 19.8C4.4 20 3 18.2 3.2 16.4C3.3 15.4 3.3 14.4 3.5 13.5Z" fill="${color}"/><path d="M5.2 17.8C9.8 14.6 14.2 11.2 18.5 7.2" stroke="#ffffff" stroke-opacity="0.42" stroke-width="1.25" stroke-linecap="round"/></svg>`
  ];
  for (let i = 0; i < 40; i++) {
    const leaf = document.createElement('div');
    leaf.className = 'small-leaf';
    const angle = rand(0, Math.PI * 2), distance = rand(110, 320);
    leaf.style.setProperty('--start-x', rand(8, 92).toFixed(1) + '%');
    leaf.style.setProperty('--start-y', rand(8, 92).toFixed(1) + '%');
    leaf.style.setProperty('--dx', (Math.cos(angle) * distance).toFixed(0) + 'px');
    leaf.style.setProperty('--dy', (Math.sin(angle) * distance - rand(10, 50)).toFixed(0) + 'px');
    leaf.style.setProperty('--size', rand(13, 28).toFixed(0) + 'px');
    leaf.style.setProperty('--init-rot', rand(-180, 180).toFixed(0) + 'deg');
    leaf.style.setProperty('--spin', ((rand(0, 1) > 0.5 ? 1 : -1) * rand(100, 260)).toFixed(0) + 'deg');
    leaf.style.setProperty('--p-delay', rand(0, 0.25).toFixed(2) + 's');
    leaf.style.setProperty('--dur', rand(0.9, 1.45).toFixed(2) + 's');
    leaf.innerHTML = leafShapes[randInt(0, leafShapes.length - 1)](leafColors[randInt(0, leafColors.length - 1)]);
    particlesEl.appendChild(leaf);
  }

  // 3. 클릭 시: 그늘 흩어짐 + 배경음 재생 + 오버레이 제거
  let triggered = false;
  function openCanopy() {
    if (triggered) return;
    triggered = true;

    // 매미 배경음: 사용자 제스처가 있는 지금 재생을 시작한다(자동재생 정책 통과).
    if (audioEl) {
      audioEl.volume = 1.0;   // 최대 볼륨
      audioEl.loop = false;   // 한 번만 재생
      const p = audioEl.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }

    overlayEl.classList.add('opening');
    document.body.classList.remove('intro-locked');

    setTimeout(() => {
      overlayEl.style.display = 'none';
      overlayEl.setAttribute('aria-hidden', 'true');
    }, reduceMotion ? 200 : 1550);
  }

  overlayEl.addEventListener('click', openCanopy);
  overlayEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCanopy(); }
  });
})();
