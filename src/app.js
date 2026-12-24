import { DampedScrollEngine } from './scrollEngine.js';
import { ContourField } from './contourField.js';
import { HologramHero } from './hologramHero.js';
import { LinearAlgebraCanvas } from './linearAlgebraCanvas.js';
import { SoundEngine } from './soundEngine.js';
import { Lattice3DCanvas } from './lattice3D.js';
import { FourierCanvas } from './fourierCanvas.js';
import { getGalleryLayoutMode, isCoarsePointer, onStableResize } from './viewportUtils.js';

// =========================================================================
// 1. Opening Museum Curtain Preloader
// =========================================================================
function runPreloader() {
  const preloader = document.getElementById('preloader');
  const countEl = document.getElementById('preloader-count');
  const fillEl = document.getElementById('preloader-fill');
  const detEl = document.getElementById('preloader-det');
  if (!preloader) return;

  let progress = 0;
  const start = performance.now();
  const duration = 950;

  const tick = (now) => {
    const t = Math.min(1, (now - start) / duration);
    // Smooth easeOutExpo
    progress = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    const pct = Math.round(progress * 100);
    countEl.textContent = String(pct).padStart(3, '0');
    fillEl.style.width = `${pct}%`;
    detEl.textContent = `det(I) = ${(0.12 + 0.88 * progress).toFixed(3)}`;

    if (t < 1) {
      requestAnimationFrame(tick);
    } else {
      setTimeout(() => preloader.classList.add('is-done'), 180);
    }
  };
  requestAnimationFrame(tick);
}

// =========================================================================
// 2. Initialize Core Engines
// =========================================================================
runPreloader();

const scrollEngine = new DampedScrollEngine({ lambda: 6.8, wheelMultiplier: 1.05 });
const contourField = new ContourField(document.getElementById('contour-canvas'));
const hologramHero = new HologramHero(document.getElementById('hologram-canvas'));
const soundEngine = new SoundEngine();

// Audio Toggle Pill & Master Volume Fader (persisted in localStorage)
const audioControl = document.getElementById('audio-control');
const audioBtn = document.getElementById('audio-toggle');
const audioLevelTrigger = document.getElementById('audio-level-trigger');
const audioLabel = document.getElementById('audio-label');
const audioVolSlider = document.getElementById('audio-volume');
const audioVolVal = document.getElementById('audio-vol-val');

if (audioVolSlider) {
  const initPct = Math.round(soundEngine.getVolume() * 100);
  audioVolSlider.value = String(initPct);
  if (audioVolVal) audioVolVal.textContent = `${initPct}%`;
  if (audioLevelTrigger) audioLevelTrigger.textContent = `${initPct}%`;
  audioVolSlider.addEventListener('input', () => {
    const pct = parseInt(audioVolSlider.value, 10);
    soundEngine.setVolume(pct / 100);
    if (audioVolVal) audioVolVal.textContent = `${pct}%`;
    if (audioLevelTrigger) audioLevelTrigger.textContent = `${pct}%`;
  });
}

audioLevelTrigger?.addEventListener('click', (e) => {
  e.stopPropagation();
  const isOpen = audioControl?.classList.toggle('is-open') ?? false;
  audioLevelTrigger.setAttribute('aria-expanded', String(isOpen));
});

document.addEventListener('pointerdown', (e) => {
  if (audioControl?.classList.contains('is-open') && !audioControl.contains(e.target)) {
    audioControl.classList.remove('is-open');
    audioLevelTrigger?.setAttribute('aria-expanded', 'false');
  }
});

audioBtn?.addEventListener('click', () => {
  const on = soundEngine.toggle();
  audioBtn.classList.toggle('is-on', on);
  audioBtn.setAttribute('aria-pressed', String(on));
  if (audioLabel) audioLabel.textContent = on ? 'AUDIO: ON' : 'AUDIO: OFF';
});

// Hero cursor telemetry
const heroCoordEl = document.getElementById('hero-cursor-coord');
window.addEventListener(
  'pointermove',
  (e) => {
    if (!heroCoordEl) return;
    const nx = ((e.clientX / Math.max(1, window.innerWidth)) * 2 - 1).toFixed(2);
    const ny = (-(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1).toFixed(2);
    heroCoordEl.textContent = `x: ${nx >= 0 ? '+' : ''}${nx}  y: ${ny >= 0 ? '+' : ''}${ny}`;
  },
  { passive: true }
);

// =========================================================================
// 3. Curtain Navigation Menu & Smooth Damped Anchor Scrolling
// =========================================================================
const menuToggle = document.getElementById('menu-toggle');
const curtainMenu = document.getElementById('curtain-menu');

function setMenuOpen(open) {
  curtainMenu.classList.toggle('is-open', open);
  curtainMenu.setAttribute('aria-hidden', String(!open));
  menuToggle.setAttribute('aria-expanded', String(open));
  scrollEngine.setLocked(open);
}

menuToggle?.addEventListener('click', () => {
  setMenuOpen(!curtainMenu.classList.contains('is-open'));
});

document.querySelectorAll('[data-scroll-to]').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    const target = btn.getAttribute('data-scroll-to');
    if (curtainMenu.classList.contains('is-open')) setMenuOpen(false);
    scrollEngine.scrollTo(target);
  });
});

// =========================================================================
// 4. Interactive Linear Algebra Exhibition Plates (Act III · Solemn Play)
// =========================================================================
const canvases = [];
const solvedCalibs = new Set();

function markCalibrated(id, canvasInst) {
  if (solvedCalibs.has(id)) return;
  solvedCalibs.add(id);
  const card = document.getElementById(`calib-card-${id}`);
  const plateEl = document.getElementById(`plate-el-${id}`);
  const pip = document.querySelector(`.pip[data-pip="${id}"]`);
  if (card) {
    card.classList.add('is-solved');
    const st = card.querySelector('[data-calib-state]');
    if (st) st.textContent = 'CALIBRATED ✓';
  }
  plateEl?.classList.add('is-calibrated');
  pip?.classList.add('is-lit');
  canvasInst?.triggerResonance?.();
  soundEngine.playResonance();
}

// Plate 01: Basis & Span — Calibrate: Collapse 2D space into 1D line
let plate1;
plate1 = new LinearAlgebraCanvas(document.getElementById('canvas-plate-1'), {
  mode: 'basis',
  initialMatrix: [1.2, 0.4, 0.2, 1.1],
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ a, b, c, d, analysis }) => {
    const wrap = document.getElementById('telemetry-plate-1');
    if (!wrap) return;
    wrap.querySelector('[data-field="i"]').textContent = `[${a.toFixed(2)}, ${c.toFixed(2)}]`;
    wrap.querySelector('[data-field="j"]').textContent = `[${b.toFixed(2)}, ${d.toFixed(2)}]`;
    const rankEl = wrap.querySelector('[data-field="rank"]');
    rankEl.textContent = analysis.rank === 2 ? 'DIM 2 · ℝ²' : analysis.rank === 1 ? 'COLLAPSED · ℝ¹' : 'ORIGIN · 0';
    rankEl.className = `tele-val ${analysis.rank < 2 ? 'crimson-text' : 'klein-text'}`;

    if (Math.abs(analysis.det) < 0.08 && Math.hypot(a, c) > 0.2 && Math.hypot(b, d) > 0.2) {
      markCalibrated(1, plate1);
    }
  },
});
canvases.push(plate1);

// Plate 02: Matrix as Linear Map — Calibrate: 90° CCW Rotation î->(0,1), ĵ->(-1,0)
let plate2;
plate2 = new LinearAlgebraCanvas(document.getElementById('canvas-plate-2'), {
  mode: 'matrix',
  initialMatrix: [1.0, 0.8, 0.0, 1.0],
  onSnap: () => soundEngine.playDetent(),
  targets: [
    { x: 0, y: 1, color: '#002FA7' },
    { x: -1, y: 0, color: '#C42847' },
  ],
  onChange: ({ a, b, c, d }) => {
    const wrap = document.getElementById('telemetry-plate-2');
    if (!wrap) return;
    wrap.querySelector('[data-field="a"]').textContent = a.toFixed(2);
    wrap.querySelector('[data-field="b"]').textContent = b.toFixed(2);
    wrap.querySelector('[data-field="c"]').textContent = c.toFixed(2);
    wrap.querySelector('[data-field="d"]').textContent = d.toFixed(2);

    if (Math.hypot(a - 0, c - 1) < 0.16 && Math.hypot(b + 1, d - 0) < 0.16) {
      markCalibrated(2, plate2);
    }
  },
});
canvases.push(plate2);

// Plate 03: Determinant — Calibrate: Flip space orientation (det < -0.2)
let plate3;
plate3 = new LinearAlgebraCanvas(document.getElementById('canvas-plate-3'), {
  mode: 'determinant',
  initialMatrix: [1.5, 0.3, 0.0, 1.0],
  showArea: true,
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ analysis }) => {
    const wrap = document.getElementById('telemetry-plate-3');
    if (!wrap) return;
    const detEl = wrap.querySelector('[data-field="det"]');
    const orientEl = wrap.querySelector('[data-field="orient"]');
    const sign = analysis.det > 0 ? '+' : '';
    detEl.textContent = `${sign}${analysis.det.toFixed(2)}`;
    if (Math.abs(analysis.det) < 0.03) {
      detEl.className = 'tele-val big-det crimson-text';
      orientEl.textContent = 'SINGULAR (COLLAPSED)';
    } else if (analysis.det > 0) {
      detEl.className = 'tele-val big-det klein-text';
      orientEl.textContent = 'PRESERVED (+)';
    } else {
      detEl.className = 'tele-val big-det crimson-text';
      orientEl.textContent = 'FLIPPED (−)';
      if (analysis.det < -0.2) {
        markCalibrated(3, plate3);
      }
    }
  },
});
canvases.push(plate3);

// Plate 04: Eigenvectors — Calibrate: Eliminate all real eigen-axes (complex rotation)
let plate4;
plate4 = new LinearAlgebraCanvas(document.getElementById('canvas-plate-4'), {
  mode: 'eigen',
  initialMatrix: [1.8, 0.4, 0.2, 0.7],
  showEigen: true,
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ analysis }) => {
    const wrap = document.getElementById('telemetry-plate-4');
    if (!wrap) return;
    const l1El = wrap.querySelector('[data-field="l1"]');
    const l2El = wrap.querySelector('[data-field="l2"]');
    const stEl = wrap.querySelector('[data-field="eigStatus"]');
    if (analysis.disc > 1e-4) {
      l1El.textContent = analysis.l1.toFixed(2);
      l2El.textContent = analysis.l2.toFixed(2);
      stEl.textContent = '2 REAL AXES';
      stEl.className = 'tele-val klein-text';
    } else if (analysis.disc >= -1e-4) {
      l1El.textContent = analysis.l1.toFixed(2);
      l2El.textContent = analysis.l1.toFixed(2);
      stEl.textContent = '1 REPEATED AXIS';
      stEl.className = 'tele-val';
    } else {
      l1El.textContent = 'COMPLEX';
      l2El.textContent = 'CONJUGATE';
      stEl.textContent = '0 REAL AXES';
      stEl.className = 'tele-val crimson-text';
      if (analysis.disc < -0.15) {
        markCalibrated(4, plate4);
      }
    }
  },
});
canvases.push(plate4);

// Plate 05: Matrix Composition (AB != BA)
// R = Rotate 90° CCW [[0, -1], [1, 0]], S = Shear X [[1, 1], [0, 1]]
// S * R = [[1, -1], [1, 0]]   vs   R * S = [[0, -1], [1, 1]]
const MAT_R = [0, -1, 1, 0];
const MAT_S = [1, 1, 0, 1];
const MAT_SR = [1, -1, 1, 0];
const MAT_RS = [0, -1, 1, 1];
let composeOrderSR = true;
let composeTimer = null;

const plate5 = new LinearAlgebraCanvas(document.getElementById('canvas-plate-5'), {
  mode: 'compose',
  initialMatrix: MAT_SR,
  ghostMatrix: MAT_RS,
  showArea: true,
  onSnap: () => soundEngine.playDetent(),
});
canvases.push(plate5);

function playComposeTwoStep() {
  if (composeTimer) clearTimeout(composeTimer);
  const first = composeOrderSR ? MAT_R : MAT_S;
  const finalM = composeOrderSR ? MAT_SR : MAT_RS;
  const reverseM = composeOrderSR ? MAT_RS : MAT_SR;
  plate5.setGhostMatrix(reverseM);
  plate5.setMatrix(1, 0, 0, 1, true);
  composeTimer = setTimeout(() => {
    plate5.setMatrix(...first);
    composeTimer = setTimeout(() => {
      plate5.setMatrix(...finalM);
    }, 680);
  }, 100);
}

document.getElementById('btn-compose-swap')?.addEventListener('click', () => {
  composeOrderSR = !composeOrderSR;
  soundEngine.playUIClick(composeOrderSR ? 620 : 480);
  const seqEl = document.getElementById('compose-seq-label');
  const formEl = document.getElementById('compose-formula');
  if (seqEl) seqEl.textContent = composeOrderSR ? 'ORDER: ROTATE 90° → SHEAR X' : 'ORDER: SHEAR X → ROTATE 90°';
  if (formEl) formEl.textContent = composeOrderSR ? 'S · R' : 'R · S';
  playComposeTwoStep();
  markCalibrated(5, plate5);
});

document.getElementById('btn-compose-play')?.addEventListener('click', () => {
  soundEngine.playUIClick(560);
  playComposeTwoStep();
});

// Plate 06: 3D Lattice Collapse (WebGL R^3 -> R^3)
const latticeRankEl = document.getElementById('lattice-rank-val');
const latticeSlider = document.getElementById('lattice-collapse-slider');
const lattice3D = new Lattice3DCanvas(document.getElementById('canvas-plate-6'), {
  onChange: ({ det, rank, collapse }) => {
    if (latticeRankEl) {
      latticeRankEl.textContent = `RANK ${rank} · VOLUME ${Math.abs(det).toFixed(2)}`;
      latticeRankEl.className = rank < 3 ? 'crimson-text' : 'klein-text';
    }
    if (collapse >= 0.9) {
      markCalibrated(6, null);
    }
  },
});

latticeSlider?.addEventListener('input', () => {
  lattice3D.setCollapse(parseFloat(latticeSlider.value));
});

document.querySelectorAll('[data-lattice-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const val = parseFloat(btn.getAttribute('data-lattice-preset'));
    soundEngine.playUIClick(520 + val * 80);
    if (latticeSlider) latticeSlider.value = String(val);
    lattice3D.setCollapse(val);
  });
});

// Plate preset buttons
const platePresets = {
  '1:standard': [plate1, [1, 0, 0, 1]],
  '1:oblique': [plate1, [1.4, 0.7, 0.3, 1.1]],
  '1:collapse': [plate1, [1.5, -0.75, 1.0, -0.5]],
  '2:shear': [plate2, [1, 1.0, 0, 1]],
  '2:rotate45': [plate2, [0.71, -0.71, 0.71, 0.71]],
  '2:scale': [plate2, [1.8, 0, 0, 0.65]],
  '3:expand': [plate3, [1.5, 0, 0, 1.5]],
  '3:flip': [plate3, [-1.0, 0.2, 0.2, 1.0]],
  '3:zero': [plate3, [1.2, 0.6, 0.8, 0.4]],
  '4:squeeze': [plate4, [1.9, 0.0, 0.0, 0.55]],
  '4:shear': [plate4, [1.0, 1.1, 0.0, 1.0]],
  '4:rotate': [plate4, [0.5, -0.87, 0.87, 0.5]],
};

document.querySelectorAll('[data-plate-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const entry = platePresets[btn.getAttribute('data-plate-preset')];
    if (entry) {
      soundEngine.playUIClick(580);
      entry[0].setMatrix(...entry[1]);
    }
  });
});

// =========================================================================
// 5. Act IV: Transform Lab Sandbox
// =========================================================================
const matInputs = {
  a: document.getElementById('mat-a'),
  b: document.getElementById('mat-b'),
  c: document.getElementById('mat-c'),
  d: document.getElementById('mat-d'),
};
const tSlider = document.getElementById('sandbox-t');
const tBadge = document.getElementById('sandbox-t-badge');
const playBtn = document.getElementById('sandbox-play');

let labAnimating = false;
let labAnimStart = 0;

const sandboxCanvas = new LinearAlgebraCanvas(document.getElementById('sandbox-canvas'), {
  mode: 'sandbox',
  initialMatrix: [1.4, 0.6, -0.3, 1.2],
  showArea: true,
  showCircle: true,
  showEigen: true,
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ a, b, c, d, analysis }) => {
    if (document.activeElement !== matInputs.a) matInputs.a.value = a.toFixed(2);
    if (document.activeElement !== matInputs.b) matInputs.b.value = b.toFixed(2);
    if (document.activeElement !== matInputs.c) matInputs.c.value = c.toFixed(2);
    if (document.activeElement !== matInputs.d) matInputs.d.value = d.toFixed(2);

    const detEl = document.getElementById('lab-det');
    const trEl = document.getElementById('lab-trace');
    const rkEl = document.getElementById('lab-rank');
    const eigEl = document.getElementById('lab-eig');
    if (detEl) {
      detEl.textContent = `${analysis.det > 0 ? '+' : ''}${analysis.det.toFixed(2)}`;
      detEl.className = analysis.det <= 0.02 ? 'crimson-text' : 'klein-text';
    }
    if (trEl) trEl.textContent = `${analysis.trace > 0 ? '+' : ''}${analysis.trace.toFixed(2)}`;
    if (rkEl) rkEl.textContent = String(analysis.rank);
    if (eigEl) eigEl.textContent = analysis.eigenSummary;
  },
});
canvases.push(sandboxCanvas);

const syncInputsToSandbox = () => {
  const a = parseFloat(matInputs.a.value) || 0;
  const b = parseFloat(matInputs.b.value) || 0;
  const c = parseFloat(matInputs.c.value) || 0;
  const d = parseFloat(matInputs.d.value) || 0;
  sandboxCanvas.setMatrix(a, b, c, d);
};
Object.values(matInputs).forEach((inp) => inp?.addEventListener('input', syncInputsToSandbox));

tSlider?.addEventListener('input', () => {
  labAnimating = false;
  const val = parseFloat(tSlider.value);
  sandboxCanvas.setT(val);
  tBadge.textContent = `t = ${val.toFixed(2)}`;
});

playBtn?.addEventListener('click', () => {
  labAnimating = true;
  labAnimStart = performance.now();
  sandboxCanvas.setT(0);
});

const labPresets = {
  identity: [1, 0, 0, 1],
  rotate60: [0.5, -0.87, 0.87, 0.5],
  shear: [1.0, 1.15, 0.0, 1.0],
  squeeze: [1.8, 0.0, 0.0, 0.56],
  reflect: [-1.0, 0.0, 0.0, 1.0],
  singular: [1.2, 0.6, 0.8, 0.4],
};

document.querySelectorAll('[data-lab-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const m = labPresets[btn.getAttribute('data-lab-preset')];
    if (!m) return;
    sandboxCanvas.setMatrix(...m);
    labAnimating = true;
    labAnimStart = performance.now();
    sandboxCanvas.setT(0);
  });
});

document.getElementById('toggle-circle')?.addEventListener('change', (e) => {
  sandboxCanvas.showCircle = e.target.checked;
  sandboxCanvas.markDirty();
});
document.getElementById('toggle-eigen')?.addEventListener('change', (e) => {
  sandboxCanvas.showEigen = e.target.checked;
  sandboxCanvas.markDirty();
});
document.getElementById('toggle-area')?.addEventListener('change', (e) => {
  sandboxCanvas.showArea = e.target.checked;
  sandboxCanvas.markDirty();
});

// Dedicated Image Matrix Projection Window (Transform Lab Only)
const imgToggle = document.getElementById('toggle-image');
imgToggle?.addEventListener('change', (e) => {
  soundEngine.playUIClick(e.target.checked ? 680 : 440);
  sandboxCanvas.setImageEnabled(e.target.checked);
});

document.getElementById('lab-image-upload')?.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    sandboxCanvas.setCustomImage(img);
    if (imgToggle) imgToggle.checked = true;
    soundEngine.playResonance();
    URL.revokeObjectURL(url);
  };
  img.src = url;
});

// =========================================================================
// 5.5 VOL. 02 · Fourier Epicycles Pavilion
// =========================================================================
const fourierNVal = document.getElementById('fourier-n-val');
const fourierSpeedVal = document.getElementById('fourier-speed-val');
const fourierCanvas = new FourierCanvas(document.getElementById('fourier-canvas'), {
  onChange: ({ harmonics }) => {
    if (fourierNVal) fourierNVal.textContent = `N = ${harmonics}`;
  },
});

document.getElementById('fourier-n')?.addEventListener('input', (e) => {
  const n = parseInt(e.target.value, 10);
  fourierCanvas.setHarmonics(n);
});

document.getElementById('fourier-speed')?.addEventListener('input', (e) => {
  const s = parseFloat(e.target.value);
  fourierCanvas.setSpeed(s);
  if (fourierSpeedVal) fourierSpeedVal.textContent = `${s.toFixed(1)}×`;
});

document.querySelectorAll('[data-fourier-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    soundEngine.playUIClick(600);
    fourierCanvas.loadPreset(btn.getAttribute('data-fourier-preset'));
  });
});

// =========================================================================
// 6. Scroll Choreography (Vertical ↓ → Horizontal → → Vertical ↓) + Main Loop
//    Zero forced layout reads inside rAF — all metrics cached on resize!
// =========================================================================
const hudHeader = document.querySelector('.hud-header');
const hudSection = document.getElementById('hud-section');
const hudAxis = document.getElementById('hud-axis');
const hudVel = document.getElementById('hud-velocity');
const hudProg = document.getElementById('hud-progress');
const hudProgBar = document.getElementById('hud-progress-bar');

const manifestoEl = document.getElementById('manifesto');
const galleryRunway = document.getElementById('gallery-runway');
const galleryTrack = document.getElementById('gallery-track');
const galleryRailFill = document.getElementById('gallery-rail-fill');
const galleryIndicator = document.getElementById('gallery-plate-indicator');
const sandboxEl = document.getElementById('sandbox');
const fourierEl = document.getElementById('fourier');
const colophonEl = document.querySelector('.colophon');
const plateEls = Array.from(document.querySelectorAll('#gallery-track .plate'));
const railPrevBtn = document.getElementById('rail-prev');
const railNextBtn = document.getElementById('rail-next');

const metrics = {
  mode: getGalleryLayoutMode(),
  winW: window.innerWidth,
  winH: window.innerHeight,
  manTop: 0,
  runwayTop: 0,
  runwayScrollable: 1,
  maxTranslate: 0,
  sandTop: 0,
  fourierTop: 0,
  colTop: 0,
  plateTops: [],
};

let snapPlateIdx = 1;
let snapProgress = 0;
let horizontalX = 0;
let lastSectionText = '';
let lastAxisText = '';
let lastPlateText = '';
let lastVelText = '';
let lastProgText = '';
let lastIsDark = false;

function updateSnapFromTrack() {
  if (metrics.mode !== 'snap' || !galleryTrack) return;
  const maxLeft = Math.max(1, galleryTrack.scrollWidth - galleryTrack.clientWidth);
  snapProgress = Math.max(0, Math.min(1, galleryTrack.scrollLeft / maxLeft));
  snapPlateIdx = Math.min(6, Math.max(1, Math.round(snapProgress * 5) + 1));
  galleryRailFill.style.transform = `scaleX(${snapProgress.toFixed(4)})`;
  const plateText = `PLATE 0${snapPlateIdx} / 06`;
  if (plateText !== lastPlateText) {
    galleryIndicator.textContent = plateText;
    lastPlateText = plateText;
  }
}

galleryTrack?.addEventListener('scroll', updateSnapFromTrack, { passive: true });

function jumpToPlate(idx) {
  const clamped = Math.max(0, Math.min(plateEls.length - 1, idx));
  if (metrics.mode === 'pinned') {
    const frac = clamped / Math.max(1, plateEls.length - 1);
    scrollEngine.scrollTo(metrics.runwayTop + frac * metrics.runwayScrollable);
  } else if (metrics.mode === 'snap') {
    const target = plateEls[clamped];
    if (target && galleryTrack) {
      const left = target.offsetLeft - (galleryTrack.clientWidth - target.offsetWidth) * 0.5;
      galleryTrack.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
    }
  } else {
    const target = plateEls[clamped];
    if (target) {
      const destY = target.getBoundingClientRect().top + (window.scrollY || 0) - 118;
      scrollEngine.scrollTo(destY);
    }
  }
}

document.querySelectorAll('[data-rail-jump]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const idx = parseInt(btn.getAttribute('data-rail-jump'), 10);
    if (!Number.isNaN(idx)) jumpToPlate(idx);
  });
});

railPrevBtn?.addEventListener('click', () => jumpToPlate(snapPlateIdx - 2));
railNextBtn?.addEventListener('click', () => jumpToPlate(snapPlateIdx));

function cacheLayoutMetrics() {
  const prevMode = metrics.mode;
  metrics.mode = getGalleryLayoutMode();
  metrics.winW = window.innerWidth;
  metrics.winH = window.innerHeight;
  if (metrics.mode !== 'pinned' && galleryTrack) {
    galleryTrack.style.transform = '';
  }
  metrics.manTop = manifestoEl.offsetTop - 90;
  metrics.runwayTop = galleryRunway.offsetTop;
  metrics.runwayScrollable = Math.max(1, galleryRunway.offsetHeight - metrics.winH);
  metrics.maxTranslate = Math.max(0, galleryTrack.scrollWidth - metrics.winW + 48);
  metrics.sandTop = sandboxEl.offsetTop - 120;
  metrics.fourierTop = fourierEl.offsetTop - 100;
  metrics.colTop = colophonEl.offsetTop - 90;
  const baseScroll = window.scrollY || 0;
  metrics.plateTops = plateEls.map((el) => el.getBoundingClientRect().top + baseScroll);
  if (metrics.mode === 'snap') updateSnapFromTrack();
  if (prevMode !== metrics.mode) {
    canvases.forEach((c) => c.resize());
    lattice3D?.resize();
  }
  scrollEngine.updateBounds();
}

cacheLayoutMetrics();
onStableResize(cacheLayoutMetrics);
window.addEventListener(
  'load',
  () => {
    cacheLayoutMetrics();
    if (window.location.hash && document.querySelector(window.location.hash)) {
      setTimeout(() => scrollEngine.scrollTo(window.location.hash), 80);
    }
  },
  { passive: true }
);

scrollEngine.onUpdate(({ scrollY, velocity, progress, dt }) => {
  // 1. Feed damped scroll state into GPU contour field & holographic hero
  contourField.setScrollState(scrollY, velocity);
  hologramHero.setScrollProgress(scrollY);

  // 2. Update HUD Telemetry (only touch DOM text when values change)
  const velText = `v ${Math.abs(velocity).toFixed(0).padStart(4, '0')}`;
  if (velText !== lastVelText) {
    hudVel.textContent = velText;
    lastVelText = velText;
  }

  const progText = `${String(Math.round(progress * 100)).padStart(2, '0')}%`;
  if (progText !== lastProgText) {
    hudProg.textContent = progText;
    lastProgText = progText;
  }

  // Pure GPU transform for progress bar (no layout reflow)
  hudProgBar.style.transform = `scaleX(${progress.toFixed(4)})`;

  // 3. Three-Tier Exhibition Gallery Progression
  let plateIdx = snapPlateIdx;
  if (metrics.mode === 'pinned') {
    const rawHorizProgress = (scrollY - metrics.runwayTop) / metrics.runwayScrollable;
    const horizProgress = Math.max(0, Math.min(1, rawHorizProgress));
    const inCorridor = rawHorizProgress > 0 && rawHorizProgress < 1;

    const targetX = horizProgress * metrics.maxTranslate;
    horizontalX += (targetX - horizontalX) * (1 - Math.exp(-16 * dt));
    const skew = inCorridor && !isCoarsePointer() ? Math.max(-1.8, Math.min(1.8, velocity / 2200)) : 0;

    galleryTrack.style.transform = `translate3d(${(-horizontalX).toFixed(2)}px, 0, 0) skewX(${skew.toFixed(2)}deg)`;
    galleryRailFill.style.transform = `scaleX(${horizProgress.toFixed(4)})`;

    plateIdx = Math.min(6, Math.floor(horizProgress * 6) + 1);
    const plateText = `PLATE 0${plateIdx} / 06`;
    if (plateText !== lastPlateText) {
      galleryIndicator.textContent = plateText;
      lastPlateText = plateText;
    }
  } else if (metrics.mode === 'vertical') {
    const probeY = scrollY + metrics.winH * 0.36;
    let found = 1;
    for (let i = 0; i < metrics.plateTops.length; i++) {
      if (probeY >= metrics.plateTops[i]) found = i + 1;
    }
    plateIdx = found;
    const vProg = (plateIdx - 1) / Math.max(1, metrics.plateTops.length - 1);
    galleryRailFill.style.transform = `scaleX(${vProg.toFixed(4)})`;
    const plateText = `PLATE 0${plateIdx} / 06`;
    if (plateText !== lastPlateText) {
      galleryIndicator.textContent = plateText;
      lastPlateText = plateText;
    }
  }

  // 4. Active Section & Dark/Light Header Contrast Adaptation
  const isDarkBand = (scrollY >= metrics.manTop && scrollY < metrics.runwayTop - 40) || scrollY >= metrics.fourierTop;
  if (isDarkBand !== lastIsDark) {
    hudHeader.classList.toggle('is-dark', isDarkBand);
    lastIsDark = isDarkBand;
  }

  let nextSection, nextAxis;
  if (scrollY < metrics.manTop) {
    nextSection = '01 / OVERTURE';
    nextAxis = 'AXIS: Y ↓';
  } else if (scrollY < metrics.runwayTop - 20) {
    nextSection = '02 / MANIFESTO';
    nextAxis = 'AXIS: Y ↓';
  } else if (scrollY < metrics.sandTop) {
    nextSection = `03 / EXHIBITION (0${plateIdx})`;
    nextAxis = metrics.mode === 'pinned' ? 'AXIS: X →' : metrics.mode === 'snap' ? 'AXIS: X ↔' : 'AXIS: Y ↓';
  } else if (scrollY < metrics.fourierTop) {
    nextSection = '04 / TRANSFORM LAB';
    nextAxis = 'AXIS: Y ↓';
  } else {
    nextSection = '05 / VOL. 02 FOURIER';
    nextAxis = 'AXIS: Y ↓';
  }

  if (nextSection !== lastSectionText) {
    hudSection.textContent = nextSection;
    lastSectionText = nextSection;
  }
  if (nextAxis !== lastAxisText) {
    hudAxis.textContent = nextAxis;
    lastAxisText = nextAxis;
  }

  // 5. Render GPU & Visibility-Gated Canvases (120fps Budget)
  contourField.render(dt);
  if (scrollY < metrics.winH * 1.25) {
    hologramHero.render(dt);
  }
  const plate6Top = metrics.plateTops[5] ?? metrics.runwayTop;
  const latticeVisible =
    metrics.mode === 'vertical'
      ? scrollY >= plate6Top - metrics.winH * 1.2 && scrollY <= metrics.sandTop + metrics.winH * 0.6
      : scrollY >= metrics.runwayTop - metrics.winH && scrollY <= metrics.sandTop + metrics.winH;
  if (latticeVisible) {
    lattice3D.render(dt);
  }
  if (scrollY >= metrics.fourierTop - metrics.winH * 1.2) {
    fourierCanvas.render(dt);
  }

  if (labAnimating) {
    const elapsed = (performance.now() - labAnimStart) / 1500;
    const ease = elapsed >= 1 ? 1 : 1 - Math.pow(1 - elapsed, 3);
    sandboxCanvas.setT(ease);
    tSlider.value = ease.toFixed(3);
    tBadge.textContent = `t = ${ease.toFixed(2)}`;
    if (elapsed >= 1) labAnimating = false;
  }

  for (const c of canvases) {
    c.render(dt);
  }
});
