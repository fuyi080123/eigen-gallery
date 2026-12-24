import { createPenGuard, getHitRadius, onStableResize } from './viewportUtils.js';

/**
 * ACT IV · Flux Lab — Dual-Lens Calculus Sandbox Engine
 * Synchronizes f(x), instantaneous derivative f'(x), secant chord Δx,
 * and definite integral ∫_a^b f(t)dt under switchable Textbook & Real-World Lenses:
 *   - geometry:   Pure Calculus  (f(x) · Slope f'(x) · Area ∫f)
 *   - kinematics: Motion Physics (Velocity v(t) · Accel a(t) · Distance Δs)
 *   - power:      Energy Grid    (Power P(t) · Ramp dP/dt · Energy kWh)
 */

const KLEIN = '#002FA7';
const CRIMSON = '#C42847';
const INK = '#0B0E15';
const MUTED = '#586174';
const GRID = 'rgba(11, 14, 21, 0.075)';
const AXIS = 'rgba(11, 14, 21, 0.24)';

const FUNCTIONS = {
  wave: {
    label: 'sin(x) + 0.35·cos(2x)',
    f: (x) => Math.sin(x) + 0.35 * Math.cos(2 * x),
    df: (x) => Math.cos(x) - 0.7 * Math.sin(2 * x),
  },
  cubic: {
    label: '0.12x³ − 0.65x + 0.3',
    f: (x) => 0.12 * x * x * x - 0.65 * x + 0.3,
    df: (x) => 0.36 * x * x - 0.65,
  },
  gaussian: {
    label: '1.65·exp(−0.45x²)',
    f: (x) => 1.65 * Math.exp(-0.45 * x * x),
    df: (x) => -1.485 * x * Math.exp(-0.45 * x * x),
  },
  pulse: {
    label: '1.5·sin(1.4x)·exp(−0.18x²)',
    f: (x) => 1.5 * Math.sin(1.4 * x) * Math.exp(-0.18 * x * x),
    df: (x) =>
      1.5 * Math.exp(-0.18 * x * x) * (1.4 * Math.cos(1.4 * x) - 0.36 * x * Math.sin(1.4 * x)),
  },
};

export const LAB_LENSES = {
  geometry: {
    title: 'PURE GEOMETRY',
    fName: 'f(x)',
    dfName: "f'(x) SLOPE",
    intName: '∫ f(t)dt AREA',
    unitF: '',
    unitDf: '',
    unitInt: '',
  },
  kinematics: {
    title: 'MOTION PHYSICS',
    fName: 'v(t) SPEED',
    dfName: 'a(t) ACCEL',
    intName: 'Δs DISTANCE',
    unitF: ' m/s',
    unitDf: ' m/s²',
    unitInt: ' m',
  },
  power: {
    title: 'ENERGY GRID',
    fName: 'P(t) POWER',
    dfName: 'dP/dt RAMP',
    intName: 'E ENERGY',
    unitF: ' kW',
    unitDf: ' kW/h',
    unitInt: ' kWh',
  },
};

export class CalculusLabCanvas {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    if (!canvas) return;
    this.ctx = canvas.getContext('2d');
    this.onChange = options.onChange || (() => {});
    this.onSnap = options.onSnap || (() => {});

    this.funcKey = 'wave';
    this.lensKey = 'geometry';
    this.x = 0.65;
    this.a = -1.2;
    this.b = 1.6;
    this.showTangent = true;
    this.showDerivCurve = true;
    this.showArea = true;

    this.bounds = { xmin: -3.6, xmax: 3.6, ymin: -2.2, ymax: 2.2 };
    this.dragging = null; // 'x' | 'a' | 'b' | null
    this.dirty = true;
    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.lastSnapKey = '';

    this.resize();
    this.bindPointer();
    onStableResize(() => this.resize());
    this.emitState();
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.dirty = true;
  }

  getFunc() {
    return FUNCTIONS[this.funcKey];
  }

  setFunc(key) {
    if (!FUNCTIONS[key]) return;
    this.funcKey = key;
    this.dirty = true;
    this.emitState();
  }

  setLens(key) {
    if (!LAB_LENSES[key]) return;
    this.lensKey = key;
    this.dirty = true;
    this.emitState();
  }

  setX(x) {
    this.x = Math.max(this.bounds.xmin + 0.15, Math.min(this.bounds.xmax - 0.15, x));
    this.dirty = true;
    this.emitState();
  }

  setWindow(a, b) {
    this.a = Math.max(this.bounds.xmin + 0.1, Math.min(this.bounds.xmax - 0.2, a));
    this.b = Math.max(this.bounds.xmin + 0.2, Math.min(this.bounds.xmax - 0.1, b));
    if (this.a > this.b) {
      const tmp = this.a;
      this.a = this.b;
      this.b = tmp;
    }
    this.dirty = true;
    this.emitState();
  }

  markDirty() {
    this.dirty = true;
  }

  // Simpson's rule numerical integral over [a, b]
  computeIntegral() {
    const fn = this.getFunc().f;
    const n = 120;
    const h = (this.b - this.a) / n;
    let sum = fn(this.a) + fn(this.b);
    for (let i = 1; i < n; i++) {
      sum += (i % 2 === 0 ? 2 : 4) * fn(this.a + i * h);
    }
    return (h / 3) * sum;
  }

  emitState() {
    const fn = this.getFunc();
    const lens = LAB_LENSES[this.lensKey];
    const fx = fn.f(this.x);
    const dfx = fn.df(this.x);
    const area = this.computeIntegral();
    this.onChange({
      x: this.x,
      a: this.a,
      b: this.b,
      fx,
      dfx,
      area,
      funcLabel: fn.label,
      lens,
    });
  }

  toScreen(x, y) {
    const padL = 48, padR = 28, padT = 36, padB = 40;
    const sx = padL + ((x - this.bounds.xmin) / (this.bounds.xmax - this.bounds.xmin)) * (this.width - padL - padR);
    const sy = padT + (1 - (y - this.bounds.ymin) / (this.bounds.ymax - this.bounds.ymin)) * (this.height - padT - padB);
    return [sx, sy];
  }

  screenToX(sx) {
    const padL = 48, padR = 28;
    const t = (sx - padL) / Math.max(1, this.width - padL - padR);
    return this.bounds.xmin + t * (this.bounds.xmax - this.bounds.xmin);
  }

  bindPointer() {
    const penGuard = createPenGuard();
    // 1D horizontal scrub canvas: allow vertical page scroll on touch devices
    this.canvas.classList.add('is-pan-y');
    const getPos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return [e.clientX - rect.left, e.clientY - rect.top];
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (penGuard.shouldIgnore(e)) return;
      const [sx, sy] = getPos(e);
      const [px, py] = this.toScreen(this.x, this.getFunc().f(this.x));
      const [ax, ay] = this.toScreen(this.a, 0);
      const [bx, by] = this.toScreen(this.b, 0);
      const hitMain = getHitRadius(e, 26);
      const hitEdge = getHitRadius(e, 22);

      if (Math.hypot(sx - px, sy - py) < hitMain) this.dragging = 'x';
      else if (this.showArea && Math.hypot(sx - ax, sy - ay) < hitEdge) this.dragging = 'a';
      else if (this.showArea && Math.hypot(sx - bx, sy - by) < hitEdge) this.dragging = 'b';
      else this.dragging = 'x';

      this.canvas.setPointerCapture(e.pointerId);
      this.handleDrag(sx);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (penGuard.shouldIgnore(e)) return;
      if (!this.dragging) return;
      const [sx] = getPos(e);
      this.handleDrag(sx);
    });

    const end = () => { this.dragging = null; };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
  }

  handleDrag(sx) {
    let wx = this.screenToX(sx);
    // Gentle magnetic snap to integer ticks
    const nearInt = Math.round(wx);
    if (Math.abs(wx - nearInt) < 0.08) {
      wx = nearInt;
      const key = `${this.dragging}:${nearInt}`;
      if (key !== this.lastSnapKey) {
        this.lastSnapKey = key;
        this.onSnap();
      }
    } else {
      this.lastSnapKey = '';
    }

    if (this.dragging === 'x') this.setX(wx);
    else if (this.dragging === 'a') this.setWindow(Math.min(wx, this.b - 0.15), this.b);
    else if (this.dragging === 'b') this.setWindow(this.a, Math.max(wx, this.a + 0.15));
  }

  render() {
    if (!this.dirty || !this.canvas || this.width < 10) return;
    this.dirty = false;
    const ctx = this.ctx;
    const w = this.width, h = this.height;
    const fn = this.getFunc();
    const lens = LAB_LENSES[this.lensKey];

    ctx.clearRect(0, 0, w, h);

    // Grid
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 1;
    for (let gx = -3; gx <= 3; gx++) {
      const [sx] = this.toScreen(gx, 0);
      ctx.beginPath(); ctx.moveTo(sx, 28); ctx.lineTo(sx, h - 32); ctx.stroke();
    }
    for (let gy = -2; gy <= 2; gy++) {
      const [, sy] = this.toScreen(0, gy);
      ctx.beginPath(); ctx.moveTo(40, sy); ctx.lineTo(w - 22, sy); ctx.stroke();
    }

    const [ox, oy] = this.toScreen(0, 0);
    ctx.strokeStyle = AXIS;
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(40, oy); ctx.lineTo(w - 22, oy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ox, 28); ctx.lineTo(ox, h - 32); ctx.stroke();

    // 1. Shaded Definite Integral Area [a, b]
    if (this.showArea) {
      const segs = 100;
      for (let i = 0; i < segs; i++) {
        const t0 = this.a + (i / segs) * (this.b - this.a);
        const t1 = this.a + ((i + 1) / segs) * (this.b - this.a);
        const val = fn.f((t0 + t1) * 0.5);
        const [sx0, sy] = this.toScreen(t0, val);
        const [sx1] = this.toScreen(t1, 0);
        ctx.fillStyle = val >= 0 ? 'rgba(0, 47, 167, 0.16)' : 'rgba(196, 40, 71, 0.16)';
        ctx.fillRect(sx0, Math.min(sy, oy), Math.max(1, sx1 - sx0 + 0.5), Math.abs(sy - oy));
      }

      // Draggable [a, b] bound gates on x-axis
      for (const [val, label] of [[this.a, 'a'], [this.b, 'b']]) {
        const [bx, by] = this.toScreen(val, 0);
        ctx.strokeStyle = 'rgba(0, 47, 167, 0.45)';
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(bx, 32); ctx.lineTo(bx, h - 36); ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = KLEIN;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(bx, by, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = KLEIN;
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(label, bx, by + 18);
      }
    }

    // 2. Derivative Curve f'(x) (Dashed Crimson)
    if (this.showDerivCurve) {
      ctx.save();
      ctx.strokeStyle = 'rgba(196, 40, 71, 0.62)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i <= 160; i++) {
        const x = this.bounds.xmin + (i / 160) * (this.bounds.xmax - this.bounds.xmin);
        const [sx, sy] = this.toScreen(x, fn.df(x));
        if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 3. Primary Function f(x) (Obsidian Ink)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i <= 180; i++) {
      const x = this.bounds.xmin + (i / 180) * (this.bounds.xmax - this.bounds.xmin);
      const [sx, sy] = this.toScreen(x, fn.f(x));
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // 4. Instantaneous Tangent Line at x
    const fx = fn.f(this.x);
    const dfx = fn.df(this.x);
    const [px, py] = this.toScreen(this.x, fx);

    if (this.showTangent) {
      const span = 1.1;
      const [tx1, ty1] = this.toScreen(this.x - span, fx - dfx * span);
      const [tx2, ty2] = this.toScreen(this.x + span, fx + dfx * span);
      ctx.strokeStyle = KLEIN;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(tx1, ty1); ctx.lineTo(tx2, ty2); ctx.stroke();
    }

    // Probe Handle
    ctx.fillStyle = KLEIN;
    ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Subtle legend
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'right';
    ctx.fillText(`LENS: ${lens.title}  ·  ${fn.label}`, w - 26, h - 14);
  }
}
