import { DampedScrollEngine } from './scrollEngine.js';
import { ContourField } from './contourField.js';
import { SoundEngine } from './soundEngine.js';
import { CalculusHero } from './calculusHero.js';
import {
  SecantLimitCanvas,
  DerivativeExtremaCanvas,
  RiemannIntegralCanvas,
  FtcBridgeCanvas,
  TaylorSeriesCanvas,
} from './calculusPlates.js';
import {
  HighwaySpeedTrapCanvas,
  CanOptimizationCanvas,
  OdometerAreaCanvas,
  ReservoirFlowCanvas,
  AutoSteerTaylorCanvas,
} from './calculusRealLife.js';
import { CalculusLabCanvas } from './calculusLab.js';
import { CalculusPhaseCanvas } from './calculusPhase.js';
import { getGalleryLayoutMode, isCoarsePointer, onStableResize } from './viewportUtils.js';

// =========================================================================
// 1. Opening Museum Curtain Preloader (VOL. 03)
// =========================================================================
function runPreloader() {
  const preloader = document.getElementById('preloader');
  const countEl = document.getElementById('preloader-count');
  const fillEl = document.getElementById('preloader-fill');
  const limEl = document.getElementById('preloader-lim');
  if (!preloader) return;

  const start = performance.now();
  const duration = 900;

  const tick = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const progress = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    const pct = Math.round(progress * 100);
    if (countEl) countEl.textContent = String(pct).padStart(3, '0');
    if (fillEl) fillEl.style.width = `${pct}%`;
    if (limEl) {
      const dx = Math.max(0.001, (1 - progress) * 1.5);
      limEl.textContent = `Δx → ${dx.toFixed(3)}`;
    }
    if (t < 1) {
      requestAnimationFrame(tick);
    } else {
      setTimeout(() => preloader.classList.add('is-done'), 160);
    }
  };
  requestAnimationFrame(tick);
}

// =========================================================================
// 2. Core Engines (Reusing Shared Damped Scroll, Contour, & Locked Acoustics)
// =========================================================================
runPreloader();

const scrollEngine = new DampedScrollEngine({ lambda: 6.8, wheelMultiplier: 1.05 });
const contourField = new ContourField(document.getElementById('contour-canvas'));
const calculusHero = new CalculusHero(document.getElementById('calculus-hero-canvas'));
const soundEngine = new SoundEngine();

// Audio Toggle Pill & Master Volume Fader (shared localStorage key)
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
    heroCoordEl.textContent = `x: ${nx >= 0 ? '+' : ''}${nx}  t: ${ny >= 0 ? '+' : ''}${ny}`;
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
// 4. ACT III · 1:1 Paired Plates (5 Textbook + 5 Real-Life Twins = 10 Plates)
// =========================================================================
const plateCanvases = [];
const solvedCalibs = new Set();

function markCalibrated(key, canvasInst) {
  if (solvedCalibs.has(key)) return;
  solvedCalibs.add(key);
  const card = document.getElementById(`calib-card-${key}`);
  const plateEl = document.getElementById(`plate-el-${key}`);
  const pip = document.querySelector(`.pip[data-pip="${key}"]`);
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

// --- PAIR 01: LIMIT (01A Textbook Secant→Tangent | 01B Real-Life Highway Speed Trap) ---
let plate1a;
plate1a = new SecantLimitCanvas(document.getElementById('canvas-plate-1a'), {
  initialDx: 1.55,
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ dx, secantSlope, tangentSlope }) => {
    const wrap = document.getElementById('telemetry-plate-1a');
    if (!wrap) return;
    wrap.querySelector('[data-field="dx"]').textContent = dx.toFixed(3);
    wrap.querySelector('[data-field="sec"]').textContent = secantSlope.toFixed(2);
    wrap.querySelector('[data-field="tan"]').textContent = tangentSlope.toFixed(2);
    if (Math.abs(dx) <= 0.05) {
      markCalibrated('1a', plate1a);
    }
  },
});
plateCanvases.push(plate1a);

let plate1b;
plate1b = new HighwaySpeedTrapCanvas(document.getElementById('canvas-plate-1b'), {
  initialDt: 3.2,
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ dt, avgKmh, trueKmh, locked }) => {
    const wrap = document.getElementById('telemetry-plate-1b');
    if (!wrap) return;
    wrap.querySelector('[data-field="dt"]').textContent = `${dt.toFixed(2)} s`;
    const avgEl = wrap.querySelector('[data-field="avg"]');
    avgEl.textContent = `${avgKmh.toFixed(1)} km/h`;
    avgEl.className = `tele-val ${locked ? 'klein-text' : 'crimson-text'}`;
    wrap.querySelector('[data-field="true"]').textContent = `${trueKmh.toFixed(1)} km/h`;
    if (locked) {
      markCalibrated('1b', plate1b);
    }
  },
});
plateCanvases.push(plate1b);

// --- PAIR 02: DERIVATIVE & EXTREMA (02A Textbook f'(x)=0 | 02B Real-Life 330mL Can) ---
let plate2a;
plate2a = new DerivativeExtremaCanvas(document.getElementById('canvas-plate-2a'), {
  initialX: -0.15,
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ x, slope, kind, isCritical }) => {
    const wrap = document.getElementById('telemetry-plate-2a');
    if (!wrap) return;
    wrap.querySelector('[data-field="x"]').textContent = x.toFixed(2);
    const sEl = wrap.querySelector('[data-field="slope"]');
    sEl.textContent = `${slope >= 0 ? '+' : ''}${slope.toFixed(2)}`;
    sEl.className = `tele-val ${isCritical ? 'klein-text' : slope < 0 ? 'crimson-text' : ''}`;
    wrap.querySelector('[data-field="state"]').textContent = kind;
    if (isCritical) {
      markCalibrated('2a', plate2a);
    }
  },
});
plateCanvases.push(plate2a);

let plate2b;
plate2b = new CanOptimizationCanvas(document.getElementById('canvas-plate-2b'), {
  initialR: 2.35,
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ r, h, S, dS, isOptimal }) => {
    const wrap = document.getElementById('telemetry-plate-2b');
    if (!wrap) return;
    wrap.querySelector('[data-field="r"]').textContent = `${r.toFixed(2)} cm`;
    wrap.querySelector('[data-field="area"]').textContent = `${S.toFixed(1)} cm²`;
    const dsEl = wrap.querySelector('[data-field="ds"]');
    dsEl.textContent = isOptimal ? '0.0 (MIN)' : `${dS >= 0 ? '+' : ''}${dS.toFixed(1)}`;
    dsEl.className = `tele-val ${isOptimal ? 'klein-text' : 'crimson-text'}`;
    if (isOptimal) {
      markCalibrated('2b', plate2b);
    }
  },
});
plateCanvases.push(plate2b);

// --- PAIR 03: RIEMANN INTEGRAL (03A Textbook Slices | 03B Real-Life Odometer) ---
let plate3a;
const riemannSlider = document.getElementById('riemann-n-slider');
plate3a = new RiemannIntegralCanvas(document.getElementById('canvas-plate-3a'), {
  initialN: 5,
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ n, approx, exact, errPct }) => {
    const wrap = document.getElementById('telemetry-plate-3a');
    if (riemannSlider && document.activeElement !== riemannSlider) {
      riemannSlider.value = String(n);
    }
    if (!wrap) return;
    wrap.querySelector('[data-field="n"]').textContent = `N = ${n}`;
    wrap.querySelector('[data-field="sum"]').textContent = approx.toFixed(3);
    const errEl = wrap.querySelector('[data-field="err"]');
    errEl.textContent = `${errPct.toFixed(2)}%`;
    errEl.className = `tele-val ${errPct < 1.0 ? 'klein-text' : 'crimson-text'}`;
    if (n >= 48 && errPct < 1.0) {
      markCalibrated('3a', plate3a);
    }
  },
});
plateCanvases.push(plate3a);

riemannSlider?.addEventListener('input', () => {
  plate3a.setN(parseInt(riemannSlider.value, 10));
});

let plate3b;
plate3b = new OdometerAreaCanvas(document.getElementById('canvas-plate-3b'), {
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ dist, peakKmh, onTarget }) => {
    const wrap = document.getElementById('telemetry-plate-3b');
    if (!wrap) return;
    const dEl = wrap.querySelector('[data-field="dist"]');
    dEl.textContent = `${dist.toFixed(0)} m`;
    dEl.className = `tele-val ${onTarget ? 'klein-text' : ''}`;
    wrap.querySelector('[data-field="peak"]').textContent = `${peakKmh.toFixed(0)} km/h`;
    const stEl = wrap.querySelector('[data-field="status"]');
    stEl.textContent = onTarget ? '300m LOCKED' : `${dist > 300 ? '+' : ''}${(dist - 300).toFixed(0)} m`;
    stEl.className = `tele-val ${onTarget ? 'klein-text' : 'crimson-text'}`;
    if (onTarget) {
      markCalibrated('3b', plate3b);
    }
  },
});
plateCanvases.push(plate3b);

// --- PAIR 04: FUNDAMENTAL THEOREM (04A Textbook A'(x)=f(x) | 04B Real-Life Reservoir) ---
let plate4a;
plate4a = new FtcBridgeCanvas(document.getElementById('canvas-plate-4a'), {
  initialX: 1.1,
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ x, fx, ax, isPeak }) => {
    const wrap = document.getElementById('telemetry-plate-4a');
    if (!wrap) return;
    wrap.querySelector('[data-field="x"]').textContent = x.toFixed(2);
    const fxEl = wrap.querySelector('[data-field="fx"]');
    fxEl.textContent = `${fx >= 0 ? '+' : ''}${fx.toFixed(2)}`;
    fxEl.className = `tele-val ${isPeak ? 'klein-text' : fx < 0 ? 'crimson-text' : ''}`;
    wrap.querySelector('[data-field="ax"]').textContent = `${ax >= 0 ? '+' : ''}${ax.toFixed(2)}`;
    if (isPeak) {
      markCalibrated('4a', plate4a);
    }
  },
});
plateCanvases.push(plate4a);

let plate4b;
plate4b = new ReservoirFlowCanvas(document.getElementById('canvas-plate-4b'), {
  initialHour: 6.0,
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ hour, rate, vol, isPeak }) => {
    const wrap = document.getElementById('telemetry-plate-4b');
    if (!wrap) return;
    wrap.querySelector('[data-field="hour"]').textContent = `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor((hour % 1) * 60)).padStart(2, '0')}`;
    const rEl = wrap.querySelector('[data-field="rate"]');
    rEl.textContent = `${rate >= 0 ? '+' : ''}${rate.toFixed(1)} M/h`;
    rEl.className = `tele-val ${isPeak ? 'klein-text' : rate < 0 ? 'crimson-text' : ''}`;
    wrap.querySelector('[data-field="vol"]').textContent = `${vol.toFixed(1)} M m³`;
    if (isPeak) {
      markCalibrated('4b', plate4b);
    }
  },
});
plateCanvases.push(plate4b);

// --- PAIR 05: TAYLOR SERIES (05A Textbook sin(x) Clone | 05B Real-Life AutoSteer) ---
let plate5a;
const taylorOrderSlider = document.getElementById('taylor-order-slider');
plate5a = new TaylorSeriesCanvas(document.getElementById('canvas-plate-5a'), {
  initialOrder: 1,
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ order, maxErr, locked }) => {
    const wrap = document.getElementById('telemetry-plate-5a');
    if (taylorOrderSlider && document.activeElement !== taylorOrderSlider) {
      taylorOrderSlider.value = String(order);
    }
    if (!wrap) return;
    wrap.querySelector('[data-field="order"]').textContent = `ORDER n = ${order}`;
    const eEl = wrap.querySelector('[data-field="err"]');
    eEl.textContent = maxErr.toFixed(4);
    eEl.className = `tele-val ${locked ? 'klein-text' : 'crimson-text'}`;
    if (locked) {
      markCalibrated('5a', plate5a);
    }
  },
});
plateCanvases.push(plate5a);

taylorOrderSlider?.addEventListener('input', () => {
  plate5a.setOrder(parseInt(taylorOrderSlider.value, 10));
});

let plate5b;
plate5b = new AutoSteerTaylorCanvas(document.getElementById('canvas-plate-5b'), {
  initialOrder: 1,
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ order, lookaheadErr, offLane, safe }) => {
    const wrap = document.getElementById('telemetry-plate-5b');
    if (!wrap) return;
    wrap.querySelector('[data-field="order"]').textContent = `ORDER ${order}`;
    const errEl = wrap.querySelector('[data-field="err"]');
    errEl.textContent = `${lookaheadErr.toFixed(2)} m`;
    errEl.className = `tele-val ${offLane ? 'crimson-text' : 'klein-text'}`;
    const stEl = wrap.querySelector('[data-field="status"]');
    stEl.textContent = offLane ? 'OFF LANE' : safe ? 'LOCKED ✓' : 'MARGINAL';
    stEl.className = `tele-val ${offLane ? 'crimson-text' : 'klein-text'}`;

    document.querySelectorAll('[data-steer-order]').forEach((b) => {
      b.classList.toggle('btn-inline-klein', parseInt(b.getAttribute('data-steer-order'), 10) === order);
    });

    if (order >= 3 && safe) {
      markCalibrated('5b', plate5b);
    }
  },
});
plateCanvases.push(plate5b);

// Plate Presets Wire-Up
document.querySelectorAll('[data-calc-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.getAttribute('data-calc-preset');
    switch (key) {
      case '1a:wide': plate1a.setDeltaX(1.65); break;
      case '1a:mid': plate1a.setDeltaX(0.65); break;
      case '1a:limit': plate1a.setDeltaX(0.015); break;

      case '1b:interval': plate1b.setInterval(3.4); break;
      case '1b:short': plate1b.setInterval(0.8); break;
      case '1b:radar': plate1b.setInterval(0.02); break;

      case '2a:climb': plate2a.setX(-1.85); break;
      case '2a:max': plate2a.setX(-1.0); break;
      case '2a:min': plate2a.setX(4 / 3); break;

      case '2b:tall': plate2b.setRadius(2.2); break;
      case '2b:opt': plate2b.setRadius(Math.cbrt(330 / (2 * Math.PI))); break;
      case '2b:flat': plate2b.setRadius(5.5); break;

      case '3a:coarse': plate3a.setN(4); break;
      case '3a:mid': plate3a.setN(18); break;
      case '3a:fine': plate3a.setN(72); break;

      case '3b:reset': plate3b.setPreset('reset'); break;
      case '3b:sprint': plate3b.setPreset('sprint'); break;
      case '3b:target300': plate3b.setPreset('target300'); break;

      case '4a:start': plate4a.setX(0.85); break;
      case '4a:peak': plate4a.setX(Math.PI / 1.5); break;
      case '4a:drain': plate4a.setX(4.1); break;

      case '4b:rain': plate4b.setHour(6.0); break;
      case '4b:peak': plate4b.setHour(12.0); break;
      case '4b:drain': plate4b.setHour(18.0); break;

      case '5a:n1': plate5a.setOrder(1); break;
      case '5a:n3': plate5a.setOrder(3); break;
      case '5a:n7': plate5a.setOrder(7); break;
    }
  });
});

document.querySelectorAll('[data-steer-order]').forEach((btn) => {
  btn.addEventListener('click', () => {
    plate5b.setOrder(parseInt(btn.getAttribute('data-steer-order'), 10));
  });
});

// =========================================================================
// 5. ACT IV · Flux Lab Dual-Lens Sandbox
// =========================================================================
const labXSlider = document.getElementById('lab-x-slider');
const labSweepBtn = document.getElementById('lab-sweep-btn');
const labBadge = document.getElementById('lab-overlay-badge');
let labSweeping = false;
let labSweepStart = 0;

const fluxLab = new CalculusLabCanvas(document.getElementById('flux-lab-canvas'), {
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ x, a, b, fx, dfx, area, lens }) => {
    if (labXSlider && document.activeElement !== labXSlider) {
      labXSlider.value = x.toFixed(2);
    }
    if (labBadge) {
      labBadge.textContent = `x = ${x.toFixed(2)} · [${a.toFixed(1)}, ${b.toFixed(1)}] · ${lens.title}`;
    }
    const setField = (id, label, val) => {
      const box = document.getElementById(id);
      if (!box) return;
      const lbl = box.querySelector('span');
      const strong = box.querySelector('strong');
      if (lbl) lbl.textContent = label;
      if (strong) strong.textContent = val;
    };
    setField('lab-tele-f', lens.fName, `${fx >= 0 ? '+' : ''}${fx.toFixed(2)}${lens.unitF}`);
    setField('lab-tele-df', lens.dfName, `${dfx >= 0 ? '+' : ''}${dfx.toFixed(2)}${lens.unitDf}`);
    setField('lab-tele-int', lens.intName, `${area >= 0 ? '+' : ''}${area.toFixed(2)}${lens.unitInt}`);
    setField('lab-tele-win', 'WINDOW [a, b]', `[${a.toFixed(1)}, ${b.toFixed(1)}]`);
  },
});

labXSlider?.addEventListener('input', () => {
  labSweeping = false;
  fluxLab.setX(parseFloat(labXSlider.value));
});

labSweepBtn?.addEventListener('click', () => {
  labSweeping = true;
  labSweepStart = performance.now();
});

document.querySelectorAll('[data-lab-func]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.getAttribute('data-lab-func');
    document.querySelectorAll('[data-lab-func]').forEach((b) => b.classList.toggle('is-active', b === btn));
    fluxLab.setFunc(key);
  });
});

document.querySelectorAll('[data-lab-lens]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.getAttribute('data-lab-lens');
    document.querySelectorAll('[data-lab-lens]').forEach((b) => b.classList.toggle('is-active', b === btn));
    fluxLab.setLens(key);
  });
});

document.getElementById('toggle-lab-tangent')?.addEventListener('change', (e) => {
  fluxLab.showTangent = e.target.checked;
  fluxLab.markDirty();
});
document.getElementById('toggle-lab-deriv')?.addEventListener('change', (e) => {
  fluxLab.showDerivCurve = e.target.checked;
  fluxLab.markDirty();
});
document.getElementById('toggle-lab-area')?.addEventListener('change', (e) => {
  fluxLab.showArea = e.target.checked;
  fluxLab.markDirty();
});

// =========================================================================
// 6. ACT V · Dark Contrast Pavilion: Differential Equations Phase Flow
// =========================================================================
const phaseParamSlider = document.getElementById('phase-param');
const phaseParamLabel = document.getElementById('phase-param-label');
const phaseParamVal = document.getElementById('phase-param-val');
const phaseSpeedSlider = document.getElementById('phase-speed');
const phaseSpeedVal = document.getElementById('phase-speed-val');
const phaseEqEl = document.getElementById('phase-eq-display');

const phaseCanvas = new CalculusPhaseCanvas(document.getElementById('phase-canvas'), {
  onChange: ({ eq, param, paramLabel, paramRange }) => {
    if (phaseEqEl) phaseEqEl.textContent = eq;
    if (phaseParamLabel) phaseParamLabel.textContent = paramLabel;
    if (phaseParamVal) phaseParamVal.textContent = param.toFixed(2);
    if (phaseParamSlider && document.activeElement !== phaseParamSlider) {
      phaseParamSlider.min = String(paramRange[0]);
      phaseParamSlider.max = String(paramRange[1]);
      phaseParamSlider.value = String(param);
    }
  },
});

phaseParamSlider?.addEventListener('input', () => {
  phaseCanvas.setParam(parseFloat(phaseParamSlider.value));
});

phaseSpeedSlider?.addEventListener('input', () => {
  const s = parseFloat(phaseSpeedSlider.value);
  phaseCanvas.setSpeed(s);
  if (phaseSpeedVal) phaseSpeedVal.textContent = `${s.toFixed(1)}×`;
});

document.querySelectorAll('[data-phase-system]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.getAttribute('data-phase-system');
    document.querySelectorAll('[data-phase-system]').forEach((b) => b.classList.toggle('is-active', b === btn));
    phaseCanvas.loadSystem(key);
  });
});

document.getElementById('btn-phase-reset')?.addEventListener('click', () => {
  phaseCanvas.clearTrails();
});

// =========================================================================
// 7. Scroll Choreography (Vertical ↓ → Horizontal → → Vertical ↓)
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
const phaseEl = document.getElementById('phase-flow');
const plateEls = Array.from(document.querySelectorAll('#gallery-track .plate'));
const railPrevBtn = document.getElementById('rail-prev');
const railNextBtn = document.getElementById('rail-next');

const PLATE_LABELS = [
  '01A / TEXTBOOK · LIMIT',
  '01B / REAL LIFE · SPEED TRAP',
  '02A / TEXTBOOK · EXTREMA',
  '02B / REAL LIFE · 330mL CAN',
  '03A / TEXTBOOK · RIEMANN',
  '03B / REAL LIFE · ODOMETER',
  '04A / TEXTBOOK · FTC',
  '04B / REAL LIFE · RESERVOIR',
  '05A / TEXTBOOK · TAYLOR',
  '05B / REAL LIFE · AUTOSTEER',
];

const metrics = {
  mode: getGalleryLayoutMode(),
  winW: window.innerWidth,
  winH: window.innerHeight,
  manTop: 0,
  runwayTop: 0,
  runwayScrollable: 1,
  maxTranslate: 0,
  sandTop: 0,
  phaseTop: 0,
  plateTops: [],
};

let snapPlateIdx = 0;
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
  const snapProg = Math.max(0, Math.min(1, galleryTrack.scrollLeft / maxLeft));
  snapPlateIdx = Math.min(9, Math.max(0, Math.round(snapProg * 9)));
  galleryRailFill.style.transform = `scaleX(${snapProg.toFixed(4)})`;
  const plateText = PLATE_LABELS[snapPlateIdx];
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
  metrics.phaseTop = phaseEl.offsetTop - 100;
  const baseScroll = window.scrollY || 0;
  metrics.plateTops = plateEls.map((el) => el.getBoundingClientRect().top + baseScroll);
  if (metrics.mode === 'snap') updateSnapFromTrack();
  if (prevMode !== metrics.mode) {
    plateCanvases.forEach((c) => c.resize());
    fluxLab?.resize();
    phaseCanvas?.resize();
  }
  scrollEngine.updateBounds();
}

cacheLayoutMetrics();
onStableResize(cacheLayoutMetrics);
window.addEventListener('load', cacheLayoutMetrics, { passive: true });

// Clickable bottom rail chapter shortcuts (jump straight to any 1:1 concept pair!)
document.querySelectorAll('[data-rail-jump]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const idx = parseInt(btn.getAttribute('data-rail-jump'), 10);
    if (!Number.isNaN(idx)) jumpToPlate(idx);
  });
});

railPrevBtn?.addEventListener('click', () => jumpToPlate(snapPlateIdx - 1));
railNextBtn?.addEventListener('click', () => jumpToPlate(snapPlateIdx + 1));

scrollEngine.onUpdate(({ scrollY, velocity, progress, dt }) => {
  contourField.setScrollState(scrollY, velocity);
  calculusHero.setScrollProgress(scrollY);

  // HUD Telemetry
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
  hudProgBar.style.transform = `scaleX(${progress.toFixed(4)})`;

  // Three-Tier Corridor Progression
  let plateIdx = snapPlateIdx;
  if (metrics.mode === 'pinned') {
    const rawHoriz = (scrollY - metrics.runwayTop) / metrics.runwayScrollable;
    const horiz = Math.max(0, Math.min(1, rawHoriz));
    const inCorridor = rawHoriz > 0 && rawHoriz < 1;

    const targetX = horiz * metrics.maxTranslate;
    horizontalX += (targetX - horizontalX) * (1 - Math.exp(-16 * dt));
    const skew = inCorridor && !isCoarsePointer() ? Math.max(-1.6, Math.min(1.6, velocity / 2400)) : 0;

    galleryTrack.style.transform = `translate3d(${(-horizontalX).toFixed(2)}px, 0, 0) skewX(${skew.toFixed(2)}deg)`;
    galleryRailFill.style.transform = `scaleX(${horiz.toFixed(4)})`;

    plateIdx = Math.min(9, Math.floor(horiz * 10));
    const plateText = PLATE_LABELS[plateIdx];
    if (plateText !== lastPlateText) {
      galleryIndicator.textContent = plateText;
      lastPlateText = plateText;
    }
  } else if (metrics.mode === 'vertical') {
    const probeY = scrollY + metrics.winH * 0.36;
    let found = 0;
    for (let i = 0; i < metrics.plateTops.length; i++) {
      if (probeY >= metrics.plateTops[i]) found = i;
    }
    plateIdx = found;
    const vProg = plateIdx / Math.max(1, metrics.plateTops.length - 1);
    galleryRailFill.style.transform = `scaleX(${vProg.toFixed(4)})`;
    const plateText = PLATE_LABELS[plateIdx];
    if (plateText !== lastPlateText) {
      galleryIndicator.textContent = plateText;
      lastPlateText = plateText;
    }
  }
  const plateText = PLATE_LABELS[plateIdx];

  // Dark / Light HUD Adaptation
  const isDarkBand = (scrollY >= metrics.manTop && scrollY < metrics.runwayTop - 40) || scrollY >= metrics.phaseTop;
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
    nextSection = `03 / EXHIBITION (${plateText.slice(0, 3)})`;
    nextAxis = metrics.mode === 'pinned' ? 'AXIS: X →' : metrics.mode === 'snap' ? 'AXIS: X ↔' : 'AXIS: Y ↓';
  } else if (scrollY < metrics.phaseTop) {
    nextSection = '04 / FLUX LAB';
    nextAxis = 'AXIS: Y ↓';
  } else {
    nextSection = '05 / PHASE FLOW';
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

  // Visibility-gated 120fps renders
  contourField.render(dt);
  if (scrollY < metrics.winH * 1.25) {
    calculusHero.render(dt);
  }
  if (scrollY >= metrics.phaseTop - metrics.winH * 1.1) {
    phaseCanvas.render(dt);
  }

  if (labSweeping) {
    const t = (performance.now() - labSweepStart) / 2800;
    const clamped = Math.min(1, t);
    const sweepX = -3.1 + clamped * 6.2;
    fluxLab.setX(sweepX);
    if (clamped >= 1) labSweeping = false;
  }
  fluxLab.render();

  for (const c of plateCanvases) {
    c.render(dt);
  }
});
