import { createPenGuard, onStableResize } from './viewportUtils.js';

/**
 * VOL. 03 · TEXTBOOK PLATES (01A – 05A) — Pure Geometric Calculus Engines
 * Strict 120fps dirty-flag on-demand rendering (0ms CPU when static),
 * International Klein Blue (#002FA7), Architectural Crimson (#C42847),
 * Obsidian Ink (#0B0E15), magnetic detents, and solemn optical resonance rings.
 */

const KLEIN = '#002FA7';
const KLEIN_SOFT = 'rgba(0, 47, 167, 0.14)';
const CRIMSON = '#C42847';
const CRIMSON_SOFT = 'rgba(196, 40, 71, 0.14)';
const INK = '#0B0E15';
const MUTED = '#586174';
const GRID = 'rgba(11, 14, 21, 0.075)';
const AXIS = 'rgba(11, 14, 21, 0.24)';

class BaseCalculusCanvas {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onChange = options.onChange || (() => {});
    this.onSnap = options.onSnap || (() => {});
    this.dirty = true;
    this.resonance = 0;
    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.lastSnapKey = '';
    this.penGuard = createPenGuard();
  }

  initSizeAndResize() {
    // All 01A-05A textbook plates scrub horizontally along x; allow vertical touch scroll
    this.canvas.classList.add('is-pan-y');
    this.resize();
    onStableResize(() => this.resize());
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.dirty = true;
  }

  triggerResonance() {
    this.resonance = 1.0;
    this.dirty = true;
  }

  emitDetent(key) {
    if (key && key !== this.lastSnapKey) {
      this.lastSnapKey = key;
      this.onSnap();
    } else if (!key) {
      this.lastSnapKey = '';
    }
  }

  drawResonance(cx, cy) {
    if (this.resonance <= 0.004) return;
    const ctx = this.ctx;
    const prog = 1 - this.resonance;
    const maxR = Math.min(this.width, this.height) * 0.44;
    for (let k = 0; k < 2; k++) {
      const p = Math.max(0, Math.min(1, prog * 1.15 - k * 0.16));
      if (p <= 0 || p >= 1) continue;
      const radius = 16 + p * maxR;
      const alpha = (1 - p) * (1 - p) * 0.55;
      ctx.save();
      ctx.strokeStyle = `rgba(0, 47, 167, ${alpha.toFixed(3)})`;
      ctx.lineWidth = k === 0 ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  stepAnimation(dt) {
    let active = false;
    if (this.resonance > 0) {
      this.resonance = Math.max(0, this.resonance - dt * 1.15);
      active = true;
    }
    return active;
  }

  render(dt) {
    const anim = this.stepAnimation(dt);
    if (!this.dirty && !anim) return;
    this.dirty = false;
    if (this.width < 10 || this.height < 10) return;
    this.draw();
  }
}

// =========================================================================
// PLATE 01A · TEXTBOOK: LIMIT — SECANT COLLAPSING INTO TANGENT
// =========================================================================
export class SecantLimitCanvas extends BaseCalculusCanvas {
  constructor(canvas, options = {}) {
    super(canvas, options);
    this.x0 = 0.65;
    this.dx = options.initialDx ?? 1.55;
    this.targetDx = this.dx;
    this.dragging = false;
    this.bounds = { xmin: -1.4, xmax: 3.1, ymin: -0.6, ymax: 3.3 };

    this.initSizeAndResize();
    this.bindPointer();
    this.emitState();
  }

  f(x) {
    return 0.24 * x * x * x - 0.36 * x * x + 0.58 * x + 0.72;
  }

  df(x) {
    return 0.72 * x * x - 0.72 * x + 0.58;
  }

  toScreen(x, y) {
    const pad = { l: 48, r: 28, t: 32, b: 44 };
    const pw = this.width - pad.l - pad.r;
    const ph = this.height - pad.t - pad.b;
    const sx = pad.l + ((x - this.bounds.xmin) / (this.bounds.xmax - this.bounds.xmin)) * pw;
    const sy = pad.t + (1 - (y - this.bounds.ymin) / (this.bounds.ymax - this.bounds.ymin)) * ph;
    return [sx, sy];
  }

  toWorldX(sx) {
    const padL = 48, padR = 28;
    const pw = Math.max(1, this.width - padL - padR);
    return this.bounds.xmin + ((sx - padL) / pw) * (this.bounds.xmax - this.bounds.xmin);
  }

  setDeltaX(dx, immediate = false) {
    const clamped = Math.max(-1.6, Math.min(2.15, dx));
    this.targetDx = clamped;
    if (immediate) this.dx = clamped;
    this.dirty = true;
    this.emitState();
  }

  emitState() {
    const dx = Math.abs(this.targetDx) < 0.001 ? 0.001 : this.targetDx;
    const y0 = this.f(this.x0);
    const y1 = this.f(this.x0 + dx);
    const secantSlope = (y1 - y0) / dx;
    const tangentSlope = this.df(this.x0);
    this.onChange({
      dx: this.targetDx,
      dy: y1 - y0,
      secantSlope,
      tangentSlope,
      error: Math.abs(secantSlope - tangentSlope),
    });
  }

  bindPointer() {
    const updateFromPointer = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const wx = this.toWorldX(sx);
      let dx = wx - this.x0;
      // Magnetic detent right into tangent limit
      if (Math.abs(dx) < 0.075) {
        dx = dx >= 0 ? 0.015 : -0.015;
        this.emitDetent('limit-lock');
      } else {
        this.emitDetent('');
      }
      this.setDeltaX(dx, true);
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.canvas.setPointerCapture(e.pointerId);
      updateFromPointer(e);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      updateFromPointer(e);
    });
    const end = () => { this.dragging = false; };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
  }

  stepAnimation(dt) {
    let active = super.stepAnimation(dt);
    const diff = this.targetDx - this.dx;
    if (Math.abs(diff) > 0.0008) {
      this.dx += diff * (1 - Math.exp(-13 * dt));
      active = true;
    } else if (diff !== 0) {
      this.dx = this.targetDx;
      active = true;
    }
    return active;
  }

  draw() {
    const ctx = this.ctx;
    const w = this.width, h = this.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle blueprint grid
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 1;
    for (let x = -1; x <= 3; x += 0.5) {
      const [sx] = this.toScreen(x, 0);
      ctx.beginPath(); ctx.moveTo(sx, 20); ctx.lineTo(sx, h - 30); ctx.stroke();
    }
    for (let y = 0; y <= 3; y += 0.5) {
      const [, sy] = this.toScreen(0, y);
      ctx.beginPath(); ctx.moveTo(38, sy); ctx.lineTo(w - 20, sy); ctx.stroke();
    }

    // Axes
    const [ox, oy] = this.toScreen(0, 0);
    ctx.strokeStyle = AXIS;
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(38, oy); ctx.lineTo(w - 20, oy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ox, 20); ctx.lineTo(ox, h - 30); ctx.stroke();

    // True tangent line (dashed Klein Blue reference)
    const x0 = this.x0;
    const y0 = this.f(x0);
    const mTan = this.df(x0);
    const [tx1, ty1] = this.toScreen(this.bounds.xmin, y0 + mTan * (this.bounds.xmin - x0));
    const [tx2, ty2] = this.toScreen(this.bounds.xmax, y0 + mTan * (this.bounds.xmax - x0));
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 47, 167, 0.34)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(tx1, ty1); ctx.lineTo(tx2, ty2); ctx.stroke();
    ctx.restore();

    // Function curve f(x)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const x = this.bounds.xmin + (i / 140) * (this.bounds.xmax - this.bounds.xmin);
      const [sx, sy] = this.toScreen(x, this.f(x));
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Secant line through P(x0) and Q(x0 + dx)
    const effDx = Math.abs(this.dx) < 0.002 ? 0.002 : this.dx;
    const x1 = x0 + effDx;
    const y1 = this.f(x1);
    const mSec = (y1 - y0) / effDx;
    const isLocked = Math.abs(this.dx) <= 0.05;

    const [px, py] = this.toScreen(x0, y0);
    const [qx, qy] = this.toScreen(x1, y1);
    const [cornerX, cornerY] = this.toScreen(x1, y0);

    // Δx & Δy right-triangle bracket
    if (Math.abs(this.dx) > 0.06) {
      ctx.fillStyle = CRIMSON_SOFT;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(cornerX, cornerY);
      ctx.lineTo(qx, qy);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(196, 40, 71, 0.55)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(cornerX, cornerY);
      ctx.lineTo(qx, qy);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = MUTED;
      ctx.font = '10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`Δx = ${this.dx.toFixed(2)}`, (px + cornerX) / 2, cornerY + (y1 >= y0 ? 15 : -8));
      ctx.textAlign = this.dx >= 0 ? 'left' : 'right';
      ctx.fillText(`Δy = ${(y1 - y0).toFixed(2)}`, cornerX + (this.dx >= 0 ? 8 : -8), (cornerY + qy) / 2 + 4);
    }

    // Secant ray
    const [sx1, sy1] = this.toScreen(this.bounds.xmin, y0 + mSec * (this.bounds.xmin - x0));
    const [sx2, sy2] = this.toScreen(this.bounds.xmax, y0 + mSec * (this.bounds.xmax - x0));
    ctx.strokeStyle = isLocked ? KLEIN : CRIMSON;
    ctx.lineWidth = isLocked ? 2.4 : 1.9;
    ctx.beginPath(); ctx.moveTo(sx1, sy1); ctx.lineTo(sx2, sy2); ctx.stroke();

    // Optical reticle around P
    ctx.strokeStyle = 'rgba(0, 47, 167, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.stroke();

    // Fixed anchor P
    ctx.fillStyle = KLEIN;
    ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2); ctx.fill();

    // Draggable Q handle
    ctx.fillStyle = isLocked ? KLEIN : CRIMSON;
    ctx.beginPath(); ctx.arc(qx, qy, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Labels
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillStyle = KLEIN;
    ctx.textAlign = 'right';
    ctx.fillText('P(x₀)', px - 12, py - 12);
    if (!isLocked) {
      ctx.fillStyle = CRIMSON;
      const nearRight = qx > w - 95;
      ctx.textAlign = nearRight ? 'right' : 'left';
      ctx.fillText('Q(x₀ + Δx)', nearRight ? qx - 12 : qx + 12, qy - 10);
    } else {
      ctx.fillStyle = KLEIN;
      ctx.textAlign = 'left';
      ctx.fillText("TANGENT LOCKED · f'(x₀)", px + 16, py - 12);
    }

    this.drawResonance(px, py);
  }
}

// =========================================================================
// PLATE 02A · TEXTBOOK: DERIVATIVE & EXTREMA (SLOPE = 0)
// =========================================================================
export class DerivativeExtremaCanvas extends BaseCalculusCanvas {
  constructor(canvas, options = {}) {
    super(canvas, options);
    this.x = options.initialX ?? -0.15;
    this.targetX = this.x;
    this.dragging = false;
    this.xmin = -2.6;
    this.xmax = 2.9;

    this.initSizeAndResize();
    this.bindPointer();
    this.emitState();
  }

  f(x) {
    return 0.24 * x * x * x - 0.12 * x * x - 0.96 * x + 0.15;
  }

  df(x) {
    return 0.72 * x * x - 0.24 * x - 0.96;
  }

  // Exact extrema: 0.72x² - 0.24x - 0.96 = 0 => 3x² - x - 4 = 0 => x = -1.0 (max) & x = 4/3 (min)
  setX(x, immediate = false) {
    const c = Math.max(this.xmin + 0.15, Math.min(this.xmax - 0.15, x));
    this.targetX = c;
    if (immediate) this.x = c;
    this.dirty = true;
    this.emitState();
  }

  emitState() {
    const x = this.targetX;
    const y = this.f(x);
    const slope = this.df(x);
    let kind = slope > 0.08 ? 'CLIMBING (+)' : slope < -0.08 ? 'DESCENDING (−)' : 'CRITICAL · f\'(x)=0';
    this.onChange({ x, y, slope, kind, isCritical: Math.abs(slope) < 0.08 });
  }

  xToScreen(x) {
    const padL = 48, padR = 28;
    return padL + ((x - this.xmin) / (this.xmax - this.xmin)) * (this.width - padL - padR);
  }

  screenToX(sx) {
    const padL = 48, padR = 28;
    return this.xmin + ((sx - padL) / Math.max(1, this.width - padL - padR)) * (this.xmax - this.xmin);
  }

  bindPointer() {
    const update = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      let wx = this.screenToX(e.clientX - rect.left);
      // Magnetic detents at exact local max (-1.0) and local min (1.3333)
      if (Math.abs(wx - -1.0) < 0.11) {
        wx = -1.0;
        this.emitDetent('max');
      } else if (Math.abs(wx - 4 / 3) < 0.11) {
        wx = 4 / 3;
        this.emitDetent('min');
      } else {
        this.emitDetent('');
      }
      this.setX(wx, true);
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.canvas.setPointerCapture(e.pointerId);
      update(e);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.dragging) update(e);
    });
    const end = () => { this.dragging = false; };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
  }

  stepAnimation(dt) {
    let active = super.stepAnimation(dt);
    const diff = this.targetX - this.x;
    if (Math.abs(diff) > 0.001) {
      this.x += diff * (1 - Math.exp(-13 * dt));
      active = true;
    } else if (diff !== 0) {
      this.x = this.targetX;
      active = true;
    }
    return active;
  }

  draw() {
    const ctx = this.ctx;
    const w = this.width, h = this.height;
    ctx.clearRect(0, 0, w, h);

    const splitY = h * 0.56;
    const topY = (y) => 24 + (1 - (y - -1.7) / 3.4) * (splitY - 40);
    const botY = (y) => splitY + 26 + (1 - (y - -1.8) / 4.4) * (h - splitY - 56);

    // Panel divider
    ctx.strokeStyle = 'rgba(11, 14, 21, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(20, splitY); ctx.lineTo(w - 20, splitY); ctx.stroke();

    // Horizontal zero lines in both panels
    const zTop = topY(0);
    const zBot = botY(0);
    ctx.strokeStyle = AXIS;
    ctx.beginPath(); ctx.moveTo(44, zTop); ctx.lineTo(w - 24, zTop); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(44, zBot); ctx.lineTo(w - 24, zBot); ctx.stroke();

    // Subtle vertical guides at extrema
    for (const cx of [-1.0, 4 / 3]) {
      const sx = this.xToScreen(cx);
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 47, 167, 0.18)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(sx, 22); ctx.lineTo(sx, h - 26); ctx.stroke();
      ctx.restore();
    }

    // Top curve f(x)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const x = this.xmin + (i / 140) * (this.xmax - this.xmin);
      const sx = this.xToScreen(x);
      const sy = topY(this.f(x));
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Bottom curve f'(x) with positive/negative shading
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const x = this.xmin + (i / 140) * (this.xmax - this.xmin);
      const sx = this.xToScreen(x);
      const sy = botY(this.df(x));
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.strokeStyle = KLEIN;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Active probe vertical laser
    const px = this.xToScreen(this.x);
    const py = topY(this.f(this.x));
    const slope = this.df(this.x);
    const pyDeriv = botY(slope);
    const isZero = Math.abs(slope) < 0.08;

    ctx.strokeStyle = isZero ? KLEIN : 'rgba(11, 14, 21, 0.35)';
    ctx.lineWidth = isZero ? 1.5 : 1;
    ctx.beginPath(); ctx.moveTo(px, 24); ctx.lineTo(px, h - 28); ctx.stroke();

    // Tangent bar on f(x)
    const span = 0.72;
    const [tx1, ty1] = [this.xToScreen(this.x - span), topY(this.f(this.x) - slope * span)];
    const [tx2, ty2] = [this.xToScreen(this.x + span), topY(this.f(this.x) + slope * span)];
    ctx.strokeStyle = isZero ? KLEIN : slope < 0 ? CRIMSON : KLEIN;
    ctx.lineWidth = isZero ? 2.8 : 2.1;
    ctx.beginPath(); ctx.moveTo(tx1, ty1); ctx.lineTo(tx2, ty2); ctx.stroke();

    // Draggable bead on f(x)
    ctx.fillStyle = isZero ? KLEIN : slope < 0 ? CRIMSON : INK;
    ctx.beginPath(); ctx.arc(px, py, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Synchronized readout dot on f'(x)
    ctx.fillStyle = isZero ? KLEIN : slope < 0 ? CRIMSON : KLEIN;
    ctx.beginPath(); ctx.arc(px, pyDeriv, 5.5, 0, Math.PI * 2); ctx.fill();

    // Panel tags
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'left';
    ctx.fillText('f(x) · ELEVATION', 48, 22);
    ctx.fillText("f'(x) · INSTANTANEOUS SLOPE", 48, splitY + 18);
    ctx.textAlign = 'right';
    ctx.fillStyle = isZero ? KLEIN : MUTED;
    ctx.fillText(isZero ? "HORIZONTAL TANGENT · f'(x) = 0" : `SLOPE = ${slope >= 0 ? '+' : ''}${slope.toFixed(2)}`, w - 26, 22);

    this.drawResonance(px, py);
  }
}

// =========================================================================
// PLATE 03A · TEXTBOOK: RIEMANN INTEGRAL — INFINITE SLICES CONVERGE
// =========================================================================
export class RiemannIntegralCanvas extends BaseCalculusCanvas {
  constructor(canvas, options = {}) {
    super(canvas, options);
    this.n = options.initialN ?? 5;
    this.rule = 'left'; // 'left' | 'mid' | 'right'
    this.a = 0.0;
    this.b = 3.14159265;
    this.dragging = false;

    this.initSizeAndResize();
    this.bindPointer();
    this.emitState();
  }

  f(x) {
    return 0.65 + 1.15 * Math.sin(x) + 0.28 * Math.sin(2.0 * x);
  }

  exactArea() {
    // ∫_0^π (0.65 + 1.15 sin x + 0.28 sin 2x) dx = 0.65π + 2.30 + 0
    return 0.65 * Math.PI + 2.3;
  }

  computeRiemann() {
    const dx = (this.b - this.a) / this.n;
    let sum = 0;
    for (let i = 0; i < this.n; i++) {
      const sampleX =
        this.rule === 'mid'
          ? this.a + (i + 0.5) * dx
          : this.rule === 'right'
          ? this.a + (i + 1) * dx
          : this.a + i * dx;
      sum += this.f(sampleX) * dx;
    }
    return sum;
  }

  setN(n) {
    const clamped = Math.max(2, Math.min(120, Math.round(n)));
    if (clamped !== this.n) {
      this.n = clamped;
      this.dirty = true;
      this.emitState();
    }
  }

  setRule(rule) {
    this.rule = rule;
    this.dirty = true;
    this.emitState();
  }

  emitState() {
    const approx = this.computeRiemann();
    const exact = this.exactArea();
    const errPct = (Math.abs(approx - exact) / exact) * 100;
    this.onChange({ n: this.n, rule: this.rule, approx, exact, errPct });
  }

  bindPointer() {
    const update = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const t = Math.max(0, Math.min(1, (e.clientX - rect.left - 44) / Math.max(1, this.width - 76)));
      // Smooth exponential mapping from N=2 to N=120
      const n = Math.round(2 * Math.pow(60, t));
      if (n >= 48 && this.n < 48) this.emitDetent('converged');
      else if (n < 48) this.emitDetent('');
      this.setN(n);
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.canvas.setPointerCapture(e.pointerId);
      update(e);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.dragging) update(e);
    });
    const end = () => { this.dragging = false; };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
  }

  toScreen(x, y) {
    const padL = 48, padR = 28, padT = 36, padB = 48;
    const sx = padL + ((x - this.a) / (this.b - this.a)) * (this.width - padL - padR);
    const sy = padT + (1 - y / 2.25) * (this.height - padT - padB);
    return [sx, sy];
  }

  draw() {
    const ctx = this.ctx;
    const w = this.width, h = this.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle architectural grid
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 1;
    for (let y = 0; y <= 2.0; y += 0.5) {
      const [, sy] = this.toScreen(0, y);
      ctx.beginPath(); ctx.moveTo(42, sy); ctx.lineTo(w - 22, sy); ctx.stroke();
    }

    const [ax0, baseY] = this.toScreen(this.a, 0);
    const [ax1] = this.toScreen(this.b, 0);

    // Riemann Rectangles
    const dx = (this.b - this.a) / this.n;
    const showBorders = this.n <= 64;
    for (let i = 0; i < this.n; i++) {
      const xL = this.a + i * dx;
      const xR = xL + dx;
      const sampleX =
        this.rule === 'mid' ? xL + dx * 0.5 : this.rule === 'right' ? xR : xL;
      const val = this.f(sampleX);
      const [sxL, syTop] = this.toScreen(xL, val);
      const [sxR] = this.toScreen(xR, 0);

      ctx.fillStyle = this.n >= 48 ? 'rgba(0, 47, 167, 0.22)' : 'rgba(0, 47, 167, 0.14)';
      ctx.fillRect(sxL, syTop, Math.max(0.8, sxR - sxL), baseY - syTop);

      if (showBorders) {
        ctx.strokeStyle = 'rgba(0, 47, 167, 0.52)';
        ctx.lineWidth = this.n > 36 ? 0.65 : 1.05;
        ctx.strokeRect(sxL, syTop, sxR - sxL, baseY - syTop);
      }
    }

    // Exact smooth curve overlay
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i <= 160; i++) {
      const x = this.a + (i / 160) * (this.b - this.a);
      const [sx, sy] = this.toScreen(x, this.f(x));
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Base axis
    ctx.strokeStyle = AXIS;
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(ax0 - 8, baseY); ctx.lineTo(ax1 + 8, baseY); ctx.stroke();

    // Readout corner
    const approx = this.computeRiemann();
    const exact = this.exactArea();
    ctx.font = '10.5px "JetBrains Mono", monospace';
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'left';
    ctx.fillText(`N = ${this.n} SLICES · Δx = ${dx.toFixed(3)}`, 48, 24);
    ctx.textAlign = 'right';
    ctx.fillStyle = this.n >= 48 ? KLEIN : CRIMSON;
    ctx.fillText(`Σ = ${approx.toFixed(3)}  vs  ∫ = ${exact.toFixed(3)}`, w - 26, 24);

    // Interactive horizontal scrub indicator at bottom
    const scrubT = Math.log(this.n / 2) / Math.log(60);
    const barX = ax0 + scrubT * (ax1 - ax0);
    ctx.strokeStyle = 'rgba(0, 47, 167, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ax0, h - 22); ctx.lineTo(ax1, h - 22); ctx.stroke();
    ctx.fillStyle = KLEIN;
    ctx.beginPath(); ctx.arc(barX, h - 22, 5.5, 0, Math.PI * 2); ctx.fill();

    this.drawResonance(w * 0.5, h * 0.48);
  }
}

// =========================================================================
// PLATE 04A · TEXTBOOK: FUNDAMENTAL THEOREM OF CALCULUS
// =========================================================================
export class FtcBridgeCanvas extends BaseCalculusCanvas {
  constructor(canvas, options = {}) {
    super(canvas, options);
    this.x = options.initialX ?? 1.1;
    this.targetX = this.x;
    this.xmin = 0;
    this.xmax = 5.6;
    this.dragging = false;

    this.initSizeAndResize();
    this.bindPointer();
    this.emitState();
  }

  // f(t) = 1.35 cos(0.75 t) -> crosses zero cleanly at t* = π / 1.5 ≈ 2.0944!
  f(t) {
    return 1.35 * Math.cos(0.75 * t);
  }

  // Exact antiderivative A(x) = ∫_0^x f(t) dt = (1.35 / 0.75) sin(0.75 x) = 1.8 sin(0.75 x)
  area(x) {
    return 1.8 * Math.sin(0.75 * x);
  }

  setX(x, immediate = false) {
    const c = Math.max(0.05, Math.min(this.xmax - 0.05, x));
    this.targetX = c;
    if (immediate) this.x = c;
    this.dirty = true;
    this.emitState();
  }

  emitState() {
    const x = this.targetX;
    const fx = this.f(x);
    const ax = this.area(x);
    const isPeak = Math.abs(x - Math.PI / 1.5) < 0.1;
    this.onChange({ x, fx, ax, isPeak });
  }

  xToScreen(x) {
    const padL = 48, padR = 28;
    return padL + ((x - this.xmin) / (this.xmax - this.xmin)) * (this.width - padL - padR);
  }

  screenToX(sx) {
    const padL = 48, padR = 28;
    return this.xmin + ((sx - padL) / Math.max(1, this.width - padL - padR)) * (this.xmax - this.xmin);
  }

  bindPointer() {
    const update = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      let wx = this.screenToX(e.clientX - rect.left);
      const zeroCross = Math.PI / 1.5; // 2.0944
      if (Math.abs(wx - zeroCross) < 0.12) {
        wx = zeroCross;
        this.emitDetent('ftc-peak');
      } else {
        this.emitDetent('');
      }
      this.setX(wx, true);
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.canvas.setPointerCapture(e.pointerId);
      update(e);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.dragging) update(e);
    });
    const end = () => { this.dragging = false; };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
  }

  stepAnimation(dt) {
    let active = super.stepAnimation(dt);
    const diff = this.targetX - this.x;
    if (Math.abs(diff) > 0.001) {
      this.x += diff * (1 - Math.exp(-13 * dt));
      active = true;
    } else if (diff !== 0) {
      this.x = this.targetX;
      active = true;
    }
    return active;
  }

  draw() {
    const ctx = this.ctx;
    const w = this.width, h = this.height;
    ctx.clearRect(0, 0, w, h);

    const splitY = h * 0.5;
    const topY = (v) => 28 + (1 - (v - -1.65) / 3.3) * (splitY - 46);
    const botY = (v) => splitY + 28 + (1 - (v - -2.05) / 4.25) * (h - splitY - 56);
    const zTop = topY(0);
    const zBot = botY(0);

    // Divider & zero axes
    ctx.strokeStyle = 'rgba(11, 14, 21, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(20, splitY); ctx.lineTo(w - 20, splitY); ctx.stroke();
    ctx.strokeStyle = AXIS;
    ctx.beginPath(); ctx.moveTo(44, zTop); ctx.lineTo(w - 24, zTop); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(44, zBot); ctx.lineTo(w - 24, zBot); ctx.stroke();

    // Shaded signed area under f(t) from 0 to this.x
    const steps = 110;
    for (let i = 0; i < steps; i++) {
      const t0 = (i / steps) * this.x;
      const t1 = ((i + 1) / steps) * this.x;
      const tm = (t0 + t1) * 0.5;
      const val = this.f(tm);
      const sx0 = this.xToScreen(t0);
      const sx1 = this.xToScreen(t1);
      const sy = topY(val);
      ctx.fillStyle = val >= 0 ? 'rgba(0, 47, 167, 0.19)' : 'rgba(196, 40, 71, 0.19)';
      ctx.fillRect(sx0, Math.min(sy, zTop), Math.max(1, sx1 - sx0 + 0.5), Math.abs(sy - zTop));
    }

    // Top curve f(t)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const t = (i / 140) * this.xmax;
      const sx = this.xToScreen(t);
      const sy = topY(this.f(t));
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Bottom accumulated curve A(x) — faint full ghost + solid Klein Blue up to x
    ctx.strokeStyle = 'rgba(11, 14, 21, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const t = (i / 140) * this.xmax;
      const sx = this.xToScreen(t);
      const sy = botY(this.area(t));
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    ctx.strokeStyle = KLEIN;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const t = (i / 100) * this.x;
      const sx = this.xToScreen(t);
      const sy = botY(this.area(t));
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Vertical scanline & live tangent on A(x) whose slope = f(x)
    const sx = this.xToScreen(this.x);
    const fx = this.f(this.x);
    const ax = this.area(this.x);
    const syTop = topY(fx);
    const syBot = botY(ax);
    const isPeak = Math.abs(this.x - Math.PI / 1.5) < 0.1;

    ctx.strokeStyle = isPeak ? KLEIN : 'rgba(0, 47, 167, 0.55)';
    ctx.lineWidth = isPeak ? 1.8 : 1.2;
    ctx.beginPath(); ctx.moveTo(sx, 24); ctx.lineTo(sx, h - 26); ctx.stroke();

    // Tangent bar on A(x) showing A'(x) = f(x)
    const span = 0.65;
    ctx.strokeStyle = fx >= -0.05 ? KLEIN : CRIMSON;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(this.xToScreen(this.x - span), botY(ax - fx * span));
    ctx.lineTo(this.xToScreen(this.x + span), botY(ax + fx * span));
    ctx.stroke();

    // Handles
    ctx.fillStyle = fx >= 0 ? KLEIN : CRIMSON;
    ctx.beginPath(); ctx.arc(sx, syTop, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();

    ctx.fillStyle = KLEIN;
    ctx.beginPath(); ctx.arc(sx, syBot, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();

    // Labels
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'left';
    ctx.fillText('RATE HEIGHT f(t)  [+ BLUE / − RED]', 48, 20);
    ctx.fillText("ACCUMULATED AREA A(x) = ∫₀ˣ f(t)dt  (SLOPE = f(x))", 48, splitY + 19);

    this.drawResonance(sx, syBot);
  }
}

// =========================================================================
// PLATE 05A · TEXTBOOK: TAYLOR POLYNOMIAL LOCAL CLONING
// =========================================================================
export class TaylorSeriesCanvas extends BaseCalculusCanvas {
  constructor(canvas, options = {}) {
    super(canvas, options);
    this.order = options.initialOrder ?? 1;
    this.center = 0.0;
    this.dragging = false;
    this.bounds = { xmin: -4.8, xmax: 4.8, ymin: -2.2, ymax: 2.2 };

    this.initSizeAndResize();
    this.bindPointer();
    this.emitState();
  }

  f(x) {
    return Math.sin(x);
  }

  // Exact nth derivative of sin(x) at x0
  nthDerivSin(n, x0) {
    const mod = ((n % 4) + 4) % 4;
    if (mod === 0) return Math.sin(x0);
    if (mod === 1) return Math.cos(x0);
    if (mod === 2) return -Math.sin(x0);
    return -Math.cos(x0);
  }

  evalTaylor(x) {
    let sum = 0;
    let fact = 1;
    let pow = 1;
    const dx = x - this.center;
    for (let k = 0; k <= this.order; k++) {
      if (k > 0) {
        fact *= k;
        pow *= dx;
      }
      sum += (this.nthDerivSin(k, this.center) / fact) * pow;
    }
    return sum;
  }

  setOrder(n) {
    const clamped = Math.max(0, Math.min(9, Math.round(n)));
    if (clamped !== this.order) {
      this.order = clamped;
      this.dirty = true;
      this.emitState();
    }
  }

  setCenter(x0) {
    this.center = Math.max(-2.5, Math.min(2.5, x0));
    this.dirty = true;
    this.emitState();
  }

  emitState() {
    // Max error across [center - pi/2, center + pi/2]
    let maxErr = 0;
    const span = Math.PI * 0.5;
    for (let i = 0; i <= 32; i++) {
      const x = this.center - span + (i / 32) * (2 * span);
      maxErr = Math.max(maxErr, Math.abs(this.evalTaylor(x) - this.f(x)));
    }
    this.onChange({
      order: this.order,
      center: this.center,
      maxErr,
      locked: this.order >= 5 && maxErr < 0.03,
    });
  }

  toScreen(x, y) {
    const padL = 44, padR = 24, padT = 32, padB = 40;
    const sx = padL + ((x - this.bounds.xmin) / (this.bounds.xmax - this.bounds.xmin)) * (this.width - padL - padR);
    const sy = padT + (1 - (y - this.bounds.ymin) / (this.bounds.ymax - this.bounds.ymin)) * (this.height - padT - padB);
    return [sx, sy];
  }

  bindPointer() {
    const update = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const padL = 44, padR = 24;
      const t = (e.clientX - rect.left - padL) / Math.max(1, this.width - padL - padR);
      let wx = this.bounds.xmin + t * (this.bounds.xmax - this.bounds.xmin);
      if (Math.abs(wx) < 0.14) {
        wx = 0;
        this.emitDetent('origin');
      } else {
        this.emitDetent('');
      }
      this.setCenter(wx);
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.canvas.setPointerCapture(e.pointerId);
      update(e);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.dragging) update(e);
    });
    const end = () => { this.dragging = false; };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
  }

  draw() {
    const ctx = this.ctx;
    const w = this.width, h = this.height;
    ctx.clearRect(0, 0, w, h);

    // Grid & axes
    const [ox, oy] = this.toScreen(0, 0);
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 1;
    for (let x = -4; x <= 4; x += 1) {
      const [sx] = this.toScreen(x, 0);
      ctx.beginPath(); ctx.moveTo(sx, 24); ctx.lineTo(sx, h - 30); ctx.stroke();
    }
    ctx.strokeStyle = AXIS;
    ctx.beginPath(); ctx.moveTo(36, oy); ctx.lineTo(w - 20, oy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ox, 24); ctx.lineTo(ox, h - 30); ctx.stroke();

    // Evaluation window band [center - pi/2, center + pi/2]
    const [wl] = this.toScreen(this.center - Math.PI * 0.5, 0);
    const [wr] = this.toScreen(this.center + Math.PI * 0.5, 0);
    ctx.fillStyle = 'rgba(0, 47, 167, 0.045)';
    ctx.fillRect(wl, 26, wr - wl, h - 58);

    // Crimson error ribbon between sin(x) and T_n(x) inside window
    ctx.fillStyle = CRIMSON_SOFT;
    ctx.beginPath();
    const wSteps = 60;
    for (let i = 0; i <= wSteps; i++) {
      const x = this.center - Math.PI * 0.5 + (i / wSteps) * Math.PI;
      const [sx, sy] = this.toScreen(x, this.f(x));
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    for (let i = wSteps; i >= 0; i--) {
      const x = this.center - Math.PI * 0.5 + (i / wSteps) * Math.PI;
      const ty = Math.max(this.bounds.ymin - 0.5, Math.min(this.bounds.ymax + 0.5, this.evalTaylor(x)));
      const [sx, sy] = this.toScreen(x, ty);
      ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();

    // Target sin(x)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i <= 180; i++) {
      const x = this.bounds.xmin + (i / 180) * (this.bounds.xmax - this.bounds.xmin);
      const [sx, sy] = this.toScreen(x, this.f(x));
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Taylor polynomial T_n(x)
    ctx.strokeStyle = KLEIN;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    let penDown = false;
    for (let i = 0; i <= 200; i++) {
      const x = this.bounds.xmin + (i / 200) * (this.bounds.xmax - this.bounds.xmin);
      const y = this.evalTaylor(x);
      if (y < this.bounds.ymin - 1.2 || y > this.bounds.ymax + 1.2) {
        penDown = false;
        continue;
      }
      const [sx, sy] = this.toScreen(x, y);
      if (!penDown) {
        ctx.moveTo(sx, sy);
        penDown = true;
      } else {
        ctx.lineTo(sx, sy);
      }
    }
    ctx.stroke();

    // Draggable expansion center x0
    const [cx, cy] = this.toScreen(this.center, this.f(this.center));
    ctx.fillStyle = KLEIN;
    ctx.beginPath(); ctx.arc(cx, cy, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '10.5px "JetBrains Mono", monospace';
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'left';
    ctx.fillText(`BLACK: sin(x)   ·   BLUE: T_${this.order}(x) AT x₀ = ${this.center.toFixed(2)}`, 44, 22);

    this.drawResonance(cx, cy);
  }
}
