import { DampedScrollEngine } from './scrollEngine.js';
import { ContourField } from './contourField.js';
import { HologramHero } from './hologramHero.js';
import { SoundEngine } from './soundEngine.js';
import { onStableResize } from './viewportUtils.js';

// =========================================================================
// 1. Opening Museum Curtain Preloader
// =========================================================================
function runPreloader() {
  const preloader = document.getElementById('preloader');
  const countEl = document.getElementById('preloader-count');
  const fillEl = document.getElementById('preloader-fill');
  if (!preloader) return;

  const start = performance.now();
  const duration = 760;

  const tick = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const progress = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    const pct = Math.round(progress * 100);
    if (countEl) countEl.textContent = String(pct).padStart(3, '0');
    if (fillEl) fillEl.style.width = `${pct}%`;

    if (t < 1) {
      requestAnimationFrame(tick);
    } else {
      setTimeout(() => preloader.classList.add('is-done'), 140);
    }
  };
  requestAnimationFrame(tick);
}

runPreloader();

// =========================================================================
// 2. Core Engines (Shared Damped Scroll, GPU Contours, 3D Hero, Acoustics)
// =========================================================================
const scrollEngine = new DampedScrollEngine({ lambda: 6.8, wheelMultiplier: 1.05 });
const contourField = new ContourField(document.getElementById('contour-canvas'));
const hologramHero = new HologramHero(document.getElementById('hologram-canvas'));
const soundEngine = new SoundEngine();

// Audio Toggle Pill & Touch Level Trigger (shared localStorage key)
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
    if (!heroCoordEl || e.pointerType === 'touch') return;
    const nx = ((e.clientX / Math.max(1, window.innerWidth)) * 2 - 1).toFixed(2);
    const ny = (-(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1).toFixed(2);
    heroCoordEl.textContent = `x: ${nx >= 0 ? '+' : ''}${nx}  y: ${ny >= 0 ? '+' : ''}${ny}`;
  },
  { passive: true }
);

// =========================================================================
// 3. Curtain Navigation Menu & Smooth Anchor Scrolling
// =========================================================================
const menuToggle = document.getElementById('menu-toggle');
const curtainMenu = document.getElementById('curtain-menu');

function setMenuOpen(open) {
  curtainMenu?.classList.toggle('is-open', open);
  curtainMenu?.setAttribute('aria-hidden', String(!open));
  menuToggle?.setAttribute('aria-expanded', String(open));
  scrollEngine.setLocked(open);
}

menuToggle?.addEventListener('click', () => {
  setMenuOpen(!curtainMenu?.classList.contains('is-open'));
});

document.querySelectorAll('[data-scroll-to]').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    const target = btn.getAttribute('data-scroll-to');
    if (curtainMenu?.classList.contains('is-open')) setMenuOpen(false);
    scrollEngine.scrollTo(target);
  });
});

// =========================================================================
// 4. Cached Layout Metrics & 120fps Scroll Choreography
// =========================================================================
const hudHeader = document.querySelector('.hud-header');
const hudSection = document.getElementById('hud-section');
const hudVel = document.getElementById('hud-velocity');
const hudProg = document.getElementById('hud-progress');
const hudProgBar = document.getElementById('hud-progress-bar');

const hallsEl = document.getElementById('exhibitions');
const philoEl = document.getElementById('philosophy');

const metrics = {
  winH: window.innerHeight,
  hallsTop: 0,
  philoTop: 0,
};

function cacheLayoutMetrics() {
  metrics.winH = window.innerHeight;
  metrics.hallsTop = (hallsEl?.offsetTop ?? 900) - 90;
  metrics.philoTop = (philoEl?.offsetTop ?? 1800) - 90;
  scrollEngine.updateBounds();
}

cacheLayoutMetrics();
onStableResize(cacheLayoutMetrics);
window.addEventListener('load', cacheLayoutMetrics, { passive: true });

let lastVel = '';
let lastProg = '';
let lastSec = '';
let lastDark = false;

scrollEngine.onUpdate(({ scrollY, velocity, progress, dt }) => {
  contourField.setScrollState(scrollY, velocity);
  hologramHero.setScrollProgress(scrollY);

  const velText = `v ${Math.abs(velocity).toFixed(0).padStart(4, '0')}`;
  if (velText !== lastVel && hudVel) {
    hudVel.textContent = velText;
    lastVel = velText;
  }

  const progText = `${String(Math.round(progress * 100)).padStart(2, '0')}%`;
  if (progText !== lastProg && hudProg) {
    hudProg.textContent = progText;
    lastProg = progText;
  }

  if (hudProgBar) {
    hudProgBar.style.transform = `scaleX(${progress.toFixed(4)})`;
  }

  const isDark = scrollY >= metrics.philoTop;
  if (isDark !== lastDark && hudHeader) {
    hudHeader.classList.toggle('is-dark', isDark);
    lastDark = isDark;
  }

  const nextSec =
    scrollY < metrics.hallsTop
      ? '00 / LOBBY'
      : scrollY < metrics.philoTop
        ? '01 / EXHIBITION HALLS'
        : '02 / SOLEMN PLAY';
  if (nextSec !== lastSec && hudSection) {
    hudSection.textContent = nextSec;
    lastSec = nextSec;
  }

  contourField.render(dt);
  if (scrollY < metrics.winH * 1.25) {
    hologramHero.render(dt);
  }
});
