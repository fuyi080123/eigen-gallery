import { createPenGuard, getHitRadius, onStableResize } from './viewportUtils.js';

/**
 * VOL. 03 · REAL-LIFE TWIN PLATES (01B – 05B) — 1:1 Physical Blueprint Mirrors
 * Pure Swiss architectural blueprint aesthetic (Klein Blue #002FA7, Crimson #C42847,
 * Obsidian #0B0E15) — ZERO cheap cartoons, 120fps dirty-flag on-demand rendering.
 *
 *   01B · Highway Instantaneous Speed Trap (Limit)
 *   02B · 330mL Aluminum Can Minimal-Material CAD (Derivative & Extrema)
 *   03B · Throttle Curve & Odometer Distance Strip (Riemann Integral)
 *   04B · Storm Reservoir Inflow vs Flood Peak (Fundamental Theorem)
 *   05B · Autonomous S-Curve Optical Lookahead (Taylor Series)
 */

const KLEIN = '#002FA7';
const KLEIN_SOFT = 'rgba(0, 47, 167, 0.14)';
const CRIMSON = '#C42847';
const CRIMSON_SOFT = 'rgba(196, 40, 71, 0.14)';
const INK = '#0B0E15';
const MUTED = '#586174';
const GRID = 'rgba(11, 14, 21, 0.075)';
const AXIS = 'rgba(11, 14, 21, 0.24)';

class BaseTwinCanvas {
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

  initSizeAndResize(allowPanY = true) {
    if (allowPanY) this.canvas.classList.add('is-pan-y');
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
    const maxR = Math.min(this.width, this.height) * 0.42;
    for (let k = 0; k < 2; k++) {
      const p = Math.max(0, Math.min(1, prog * 1.15 - k * 0.16));
      if (p <= 0 || p >= 1) continue;
      const radius = 18 + p * maxR;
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
// PLATE 01B · REAL LIFE: HIGHWAY INSTANTANEOUS SPEED TRAP (LIMIT TWIN)
// =========================================================================
export class HighwaySpeedTrapCanvas extends BaseTwinCanvas {
  constructor(canvas, options = {}) {
    super(canvas, options);
    this.t1 = 2.0; // Fixed first radar gantry (seconds)
    this.dtWindow = options.initialDt ?? 3.2; // Draggable interval Δt in [0.02, 4.2]
    this.targetDt = this.dtWindow;
    this.dragging = false;

    this.initSizeAndResize(true);
    this.bindPointer();
    this.emitState();
  }

  // Accelerating car: s(t) = 2.6 t² + 7.5 t (meters) -> v(t) = 5.2 t + 7.5 m/s
  // At t1 = 2.0s: v(2) = 17.9 m/s = 64.44 km/h
  s(t) {
    return 2.6 * t * t + 7.5 * t;
  }

  vTrue(t) {
    return 5.2 * t + 7.5; // m/s
  }

  setInterval(dtVal, immediate = false) {
    const c = Math.max(0.02, Math.min(4.2, dtVal));
    this.targetDt = c;
    if (immediate) this.dtWindow = c;
    this.dirty = true;
    this.emitState();
  }

  emitState() {
    const dt = this.targetDt;
    const ds = this.s(this.t1 + dt) - this.s(this.t1);
    const avgKmh = (ds / dt) * 3.6;
    const trueKmh = this.vTrue(this.t1) * 3.6;
    this.onChange({
      dt,
      ds,
      avgKmh,
      trueKmh,
      locked: dt <= 0.1,
    });
  }

  bindPointer() {
    const update = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const padL = 52, padR = 36;
      const sx = e.clientX - rect.left;
      const frac = Math.max(0, Math.min(1, (sx - padL) / Math.max(1, this.width - padL - padR)));
      // Map road x linearly to t in [1.4, 6.4]
      const tPos = 1.4 + frac * 5.0;
      let dt = Math.max(0.02, tPos - this.t1);
      if (dt < 0.14) {
        dt = 0.02;
        this.emitDetent('radar-lock');
      } else {
        this.emitDetent('');
      }
      this.setInterval(dt, true);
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
    const diff = this.targetDt - this.dtWindow;
    if (Math.abs(diff) > 0.001) {
      this.dtWindow += diff * (1 - Math.exp(-13 * dt));
      active = true;
    } else if (diff !== 0) {
      this.dtWindow = this.targetDt;
      active = true;
    }
    return active;
  }

  draw() {
    const ctx = this.ctx;
    const w = this.width, h = this.height;
    ctx.clearRect(0, 0, w, h);

    const padL = 52, padR = 36;
    const roadTop = 44;
    const roadH = h * 0.34;
    const roadMidY = roadTop + roadH * 0.5;
    const tToX = (t) => padL + ((t - 1.4) / 5.0) * (w - padL - padR);

    const x1 = tToX(this.t1);
    const x2 = tToX(this.t1 + this.dtWindow);
    const isLocked = this.dtWindow <= 0.1;

    // 1. Top Blueprint Highway Strip
    ctx.fillStyle = 'rgba(11, 14, 21, 0.03)';
    ctx.fillRect(padL - 10, roadTop, w - padL - padR + 20, roadH);
    ctx.strokeStyle = AXIS;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padL - 10, roadTop); ctx.lineTo(w - padR + 10, roadTop);
    ctx.moveTo(padL - 10, roadTop + roadH); ctx.lineTo(w - padR + 10, roadTop + roadH);
    ctx.stroke();

    // Dashed lane centerline
    ctx.save();
    ctx.strokeStyle = 'rgba(11, 14, 21, 0.2)';
    ctx.setLineDash([10, 10]);
    ctx.beginPath(); ctx.moveTo(padL - 10, roadMidY); ctx.lineTo(w - padR + 10, roadMidY); ctx.stroke();
    ctx.restore();

    // Measurement Zone Highlight between Gantry 1 & Gantry 2
    ctx.fillStyle = isLocked ? 'rgba(0, 47, 167, 0.22)' : CRIMSON_SOFT;
    ctx.fillRect(x1, roadTop, Math.max(2, x2 - x1), roadH);

    // Geometric Architectural Vehicle Chassis at G1 (t1)
    ctx.save();
    ctx.translate(x1, roadMidY);
    ctx.fillStyle = INK;
    ctx.fillRect(-18, -9, 36, 18);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.3;
    ctx.strokeRect(-10, -6, 18, 12);
    ctx.fillStyle = KLEIN;
    ctx.fillRect(14, -7, 4, 14);
    ctx.restore();

    // Fixed Radar Gantry G1 (Klein Blue)
    ctx.strokeStyle = KLEIN;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(x1, roadTop - 10); ctx.lineTo(x1, roadTop + roadH + 10); ctx.stroke();
    ctx.fillStyle = KLEIN;
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('GATE 1 (t₀)', x1, roadTop - 16);

    // Draggable Radar Gantry G2 (Crimson -> Klein Blue on lock)
    ctx.strokeStyle = isLocked ? KLEIN : CRIMSON;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x2, roadTop - 10); ctx.lineTo(x2, roadTop + roadH + 10); ctx.stroke();
    ctx.fillStyle = isLocked ? KLEIN : CRIMSON;
    ctx.beginPath(); ctx.arc(x2, roadTop + roadH * 0.5, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();
    if (!isLocked) {
      ctx.fillStyle = CRIMSON;
      ctx.fillText('GATE 2 (DRAG ←)', x2, roadTop - 16);
    }

    // 2. Bottom Split: Left = Speedometer Dial | Right = Distance-Time Secant
    const botTop = roadTop + roadH + 30;
    const botH = h - botTop - 24;
    const dialCx = padL + Math.min(110, (w - padL - padR) * 0.23);
    const dialCy = botTop + botH * 0.58;
    const dialR = Math.min(botH * 0.48, 72);

    const ds = this.s(this.t1 + this.dtWindow) - this.s(this.t1);
    const avgKmh = (ds / this.dtWindow) * 3.6;
    const trueKmh = this.vTrue(this.t1) * 3.6;

    // Minimalist Teenage Engineering Speedometer Arc (0..120 km/h)
    const startA = Math.PI * 0.82;
    const endA = Math.PI * 2.18;
    const valToAng = (kmh) => startA + Math.min(1, kmh / 120) * (endA - startA);

    ctx.strokeStyle = 'rgba(11, 14, 21, 0.14)';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(dialCx, dialCy, dialR, startA, endA); ctx.stroke();

    // Ticks
    for (let v = 0; v <= 120; v += 20) {
      const a = valToAng(v);
      ctx.strokeStyle = AXIS;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(dialCx + Math.cos(a) * (dialR - 7), dialCy + Math.sin(a) * (dialR - 7));
      ctx.lineTo(dialCx + Math.cos(a) * (dialR + 2), dialCy + Math.sin(a) * (dialR + 2));
      ctx.stroke();
    }

    // True Instantaneous Speed Needle (Klein Blue)
    const aTrue = valToAng(trueKmh);
    ctx.strokeStyle = KLEIN;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(dialCx, dialCy);
    ctx.lineTo(dialCx + Math.cos(aTrue) * (dialR - 8), dialCy + Math.sin(aTrue) * (dialR - 8));
    ctx.stroke();

    // Interval Average Speed Needle (Crimson)
    const aAvg = valToAng(avgKmh);
    ctx.strokeStyle = isLocked ? KLEIN : CRIMSON;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(dialCx, dialCy);
    ctx.lineTo(dialCx + Math.cos(aAvg) * (dialR - 14), dialCy + Math.sin(aAvg) * (dialR - 14));
    ctx.stroke();

    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(dialCx, dialCy, 4, 0, Math.PI * 2); ctx.fill();

    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = isLocked ? KLEIN : CRIMSON;
    ctx.fillText(`AVG ${avgKmh.toFixed(1)} km/h`, dialCx, dialCy + dialR * 0.56);
    ctx.fillStyle = KLEIN;
    ctx.fillText(`TRUE ${trueKmh.toFixed(1)} km/h`, dialCx, dialCy + dialR * 0.56 + 14);

    // Bottom-Right: Live s(t) telemetry mini-graph
    const gx0 = dialCx + dialR + 46;
    const gx1 = w - padR;
    const gy0 = botTop + 8;
    const gy1 = botTop + botH - 6;
    if (gx1 - gx0 > 90) {
      const mapGX = (t) => gx0 + ((t - 1.4) / 5.0) * (gx1 - gx0);
      const mapGY = (sVal) => gy1 - ((sVal - 10) / 145) * (gy1 - gy0);

      ctx.strokeStyle = AXIS;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(gx0, gy1); ctx.lineTo(gx1, gy1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(gx0, gy0); ctx.lineTo(gx0, gy1); ctx.stroke();

      // Parabola s(t)
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const t = 1.4 + (i / 80) * 5.0;
        const px = mapGX(t), py = mapGY(this.s(t));
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Secant chord on s(t)
      const [p1x, p1y] = [mapGX(this.t1), mapGY(this.s(this.t1))];
      const [p2x, p2y] = [mapGX(this.t1 + this.dtWindow), mapGY(this.s(this.t1 + this.dtWindow))];
      ctx.strokeStyle = isLocked ? KLEIN : CRIMSON;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(p1x, p1y); ctx.lineTo(p2x, p2y); ctx.stroke();
      ctx.fillStyle = KLEIN;
      ctx.beginPath(); ctx.arc(p1x, p1y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isLocked ? KLEIN : CRIMSON;
      ctx.beginPath(); ctx.arc(p2x, p2y, 4.5, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = MUTED;
      ctx.textAlign = 'left';
      ctx.fillText(`Δs = ${ds.toFixed(1)} m  /  Δt = ${this.dtWindow.toFixed(2)} s`, gx0 + 6, gy0 + 12);
    }

    this.drawResonance(x1, roadMidY);
  }
}

// =========================================================================
// PLATE 02B · REAL LIFE: 330mL ALUMINUM CAN OPTIMIZATION (EXTREMA TWIN)
// =========================================================================
export class CanOptimizationCanvas extends BaseTwinCanvas {
  constructor(canvas, options = {}) {
    super(canvas, options);
    this.V = 330; // 330 cm³ = 330 mL
    this.rOpt = Math.cbrt(this.V / (2 * Math.PI)); // ≈ 3.7449 cm
    this.r = options.initialR ?? 2.35;
    this.targetR = this.r;
    this.rMin = 1.9;
    this.rMax = 6.2;
    this.dragging = false;

    this.initSizeAndResize(true);
    this.bindPointer();
    this.emitState();
  }

  heightOf(r) {
    return this.V / (Math.PI * r * r);
  }

  areaOf(r) {
    return 2 * Math.PI * r * r + (2 * this.V) / r;
  }

  dAreaDr(r) {
    return 4 * Math.PI * r - (2 * this.V) / (r * r);
  }

  setRadius(r, immediate = false) {
    const c = Math.max(this.rMin, Math.min(this.rMax, r));
    this.targetR = c;
    if (immediate) this.r = c;
    this.dirty = true;
    this.emitState();
  }

  emitState() {
    const r = this.targetR;
    const h = this.heightOf(r);
    const S = this.areaOf(r);
    const dS = this.dAreaDr(r);
    const ratio = h / (2 * r);
    this.onChange({
      r,
      h,
      S,
      dS,
      ratio,
      isOptimal: Math.abs(r - this.rOpt) < 0.14,
    });
  }

  bindPointer() {
    const update = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const splitX = this.width * 0.45;
      let rVal;
      if (sx >= splitX) {
        // Drag directly along S(r) curve on the right
        const gx0 = splitX + 36;
        const gx1 = this.width - 26;
        const t = Math.max(0, Math.min(1, (sx - gx0) / Math.max(1, gx1 - gx0)));
        rVal = this.rMin + t * (this.rMax - this.rMin);
      } else {
        // Drag can radius directly on the left blueprint
        const canCx = splitX * 0.5;
        const dist = Math.abs(sx - canCx);
        const pxPerCm = Math.min(14, (splitX * 0.38) / this.rMax);
        rVal = dist / Math.max(1, pxPerCm);
      }
      if (Math.abs(rVal - this.rOpt) < 0.13) {
        rVal = this.rOpt;
        this.emitDetent('can-opt');
      } else {
        this.emitDetent('');
      }
      this.setRadius(rVal, true);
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
    const diff = this.targetR - this.r;
    if (Math.abs(diff) > 0.002) {
      this.r += diff * (1 - Math.exp(-13 * dt));
      active = true;
    } else if (diff !== 0) {
      this.r = this.targetR;
      active = true;
    }
    return active;
  }

  draw() {
    const ctx = this.ctx;
    const w = this.width, h = this.height;
    ctx.clearRect(0, 0, w, h);

    const splitX = w * 0.45;
    const isOpt = Math.abs(this.r - this.rOpt) < 0.14;

    // Vertical architectural partition
    ctx.strokeStyle = 'rgba(11, 14, 21, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(splitX, 20); ctx.lineTo(splitX, h - 20); ctx.stroke();

    // 1. Left Side: Precision Wireframe 330mL Aluminum Cylinder CAD
    const canCx = splitX * 0.5;
    const canCy = h * 0.52;
    const pxPerCm = Math.min(13.5, (splitX * 0.36) / this.rMax);
    const rPx = this.r * pxPerCm;
    const hCm = this.heightOf(this.r);
    const hPx = Math.min(h * 0.68, hCm * pxPerCm);
    const ellRy = Math.max(5, rPx * 0.26);

    const topY = canCy - hPx * 0.5;
    const botY = canCy + hPx * 0.5;

    // Cylinder fill
    ctx.fillStyle = isOpt ? 'rgba(0, 47, 167, 0.12)' : 'rgba(11, 14, 21, 0.05)';
    ctx.fillRect(canCx - rPx, topY, rPx * 2, hPx);

    // Cylinder walls
    ctx.strokeStyle = isOpt ? KLEIN : INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(canCx - rPx, topY); ctx.lineTo(canCx - rPx, botY);
    ctx.moveTo(canCx + rPx, topY); ctx.lineTo(canCx + rPx, botY);
    ctx.stroke();

    // Top & bottom ellipses
    ctx.fillStyle = isOpt ? 'rgba(0, 47, 167, 0.18)' : 'rgba(11, 14, 21, 0.09)';
    ctx.beginPath(); ctx.ellipse(canCx, topY, rPx, ellRy, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.beginPath(); ctx.ellipse(canCx, botY, rPx, ellRy, 0, 0, Math.PI); ctx.stroke();
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(11, 14, 21, 0.28)';
    ctx.beginPath(); ctx.ellipse(canCx, botY, rPx, ellRy, 0, Math.PI, Math.PI * 2); ctx.stroke();
    ctx.restore();

    // Radius caliper handle
    ctx.strokeStyle = isOpt ? KLEIN : CRIMSON;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(canCx, canCy); ctx.lineTo(canCx + rPx, canCy); ctx.stroke();
    ctx.fillStyle = isOpt ? KLEIN : CRIMSON;
    ctx.beginPath(); ctx.arc(canCx + rPx, canCy, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.8; ctx.stroke();

    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'center';
    ctx.fillText('V = 330 mL (FIXED)', canCx, 26);
    ctx.fillStyle = isOpt ? KLEIN : INK;
    ctx.fillText(`2r = ${(2 * this.r).toFixed(1)} cm  ·  h = ${hCm.toFixed(1)} cm`, canCx, h - 22);

    // 2. Right Side: Live Surface Area Curve S(r)
    const gx0 = splitX + 38;
    const gx1 = w - 26;
    const gy0 = 42;
    const gy1 = h - 46;
    const mapX = (r) => gx0 + ((r - this.rMin) / (this.rMax - this.rMin)) * (gx1 - gx0);
    const mapY = (S) => gy1 - ((S - 230) / (460 - 230)) * (gy1 - gy0);

    // Axes & optimal dashed crosshair
    ctx.strokeStyle = AXIS;
    ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(gx0, gy1); ctx.lineTo(gx1, gy1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx0, gy0); ctx.lineTo(gx0, gy1); ctx.stroke();

    const optX = mapX(this.rOpt);
    const optY = mapY(this.areaOf(this.rOpt));
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 47, 167, 0.3)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(optX, gy0); ctx.lineTo(optX, gy1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gx0, optY); ctx.lineTo(gx1, optY); ctx.stroke();
    ctx.restore();

    // S(r) Curve
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const r = this.rMin + (i / 120) * (this.rMax - this.rMin);
      const S = Math.min(460, this.areaOf(r));
      const sx = mapX(r), sy = mapY(S);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Active point & tangent slope dS/dr
    const px = mapX(this.r);
    const Sval = this.areaOf(this.r);
    const py = mapY(Math.min(460, Sval));
    const slope = this.dAreaDr(this.r);
    const span = 0.65;
    ctx.strokeStyle = isOpt ? KLEIN : CRIMSON;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(mapX(this.r - span), mapY(Math.min(465, Math.max(225, Sval - slope * span))));
    ctx.lineTo(mapX(this.r + span), mapY(Math.min(465, Math.max(225, Sval + slope * span))));
    ctx.stroke();

    ctx.fillStyle = isOpt ? KLEIN : CRIMSON;
    ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = MUTED;
    ctx.fillText('ALUMINUM AREA S(r) [cm²]', gx0 + 4, 26);
    ctx.textAlign = 'right';
    ctx.fillStyle = isOpt ? KLEIN : MUTED;
    ctx.fillText(isOpt ? 'MINIMUM · h = 2r (dS/dr = 0)' : `dS/dr = ${slope >= 0 ? '+' : ''}${slope.toFixed(1)}`, gx1, 26);

    this.drawResonance(canCx, canCy);
  }
}

// =========================================================================
// PLATE 03B · REAL LIFE: THROTTLE CURVE -> ODOMETER DISTANCE (INTEGRAL TWIN)
// =========================================================================
export class OdometerAreaCanvas extends BaseTwinCanvas {
  constructor(canvas, options = {}) {
    super(canvas, options);
    // 3 draggable speed knots (m/s) across a 20-second drive
    this.knots = [
      { t: 4, v: 9.0 },
      { t: 10, v: 13.0 },
      { t: 16, v: 8.5 },
    ];
    this.nSlices = 20;
    this.targetDist = 300; // Optical finish target: 300 meters!
    this.draggingKnot = -1;

    this.initSizeAndResize(false); // 2D vertical throttle-node sculpting needs full touch capture
    this.bindPointer();
    this.emitState();
  }

  // Smooth piecewise cubic/cosine-blended velocity profile passing through (0,0), knots, (20,0)
  vAt(t) {
    const pts = [
      { t: 0, v: 0 },
      ...this.knots,
      { t: 20, v: 0 },
    ];
    if (t <= 0 || t >= 20) return 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      if (t >= a.t && t <= b.t) {
        const u = (t - a.t) / (b.t - a.t);
        const s = 0.5 - 0.5 * Math.cos(u * Math.PI);
        return a.v + (b.v - a.v) * s;
      }
    }
    return 0;
  }

  computeDistance() {
    const dt = 20 / this.nSlices;
    let dist = 0;
    for (let i = 0; i < this.nSlices; i++) {
      dist += this.vAt((i + 0.5) * dt) * dt;
    }
    return dist;
  }

  setPreset(name) {
    if (name === 'cruise') {
      this.knots[0].v = 15.0; this.knots[1].v = 15.0; this.knots[2].v = 15.0;
    } else if (name === 'sprint') {
      this.knots[0].v = 24.0; this.knots[1].v = 16.0; this.knots[2].v = 8.0;
    } else if (name === 'target300') {
      // Exact integral = 35 + 120 + 114 + 31 = 300.0 m
      this.knots[0].v = 17.5; this.knots[1].v = 22.5; this.knots[2].v = 15.5;
    } else {
      this.knots[0].v = 9.0; this.knots[1].v = 13.0; this.knots[2].v = 8.5;
    }
    this.dirty = true;
    this.emitState();
  }

  setSlices(n) {
    this.nSlices = Math.max(5, Math.min(80, Math.round(n)));
    this.dirty = true;
    this.emitState();
  }

  emitState() {
    const dist = this.computeDistance();
    const peakV = Math.max(this.knots[0].v, this.knots[1].v, this.knots[2].v) * 3.6;
    const onTarget = Math.abs(dist - this.targetDist) <= 10;
    this.onChange({
      dist,
      targetDist: this.targetDist,
      peakKmh: peakV,
      slices: this.nSlices,
      onTarget,
    });
  }

  getTopBox() {
    return { x0: 48, x1: this.width - 28, y0: 36, y1: this.height * 0.62 };
  }

  tToX(t) {
    const b = this.getTopBox();
    return b.x0 + (t / 20) * (b.x1 - b.x0);
  }

  vToY(v) {
    const b = this.getTopBox();
    return b.y1 - (v / 30) * (b.y1 - b.y0);
  }

  bindPointer() {
    const getPos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return [e.clientX - rect.left, e.clientY - rect.top];
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.penGuard.shouldIgnore(e)) return;
      const [sx, sy] = getPos(e);
      let best = -1, bestD = getHitRadius(e, 34);
      this.knots.forEach((k, idx) => {
        const d = Math.hypot(sx - this.tToX(k.t), sy - this.vToY(k.v));
        if (d < bestD) { bestD = d; best = idx; }
      });
      // Allow clicking anywhere in column near a knot to immediately sculpt throttle
      if (best === -1) {
        let minDx = Infinity;
        this.knots.forEach((k, idx) => {
          const dx = Math.abs(sx - this.tToX(k.t));
          if (dx < minDx) { minDx = dx; best = idx; }
        });
      }
      this.draggingKnot = best;
      this.canvas.setPointerCapture(e.pointerId);
      if (best >= 0) this.updateKnot(sy);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.draggingKnot < 0) return;
      const [, sy] = getPos(e);
      this.updateKnot(sy);
    });

    const end = () => { this.draggingKnot = -1; };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
  }

  updateKnot(sy) {
    const b = this.getTopBox();
    const v = Math.max(1.0, Math.min(28.5, ((b.y1 - sy) / Math.max(1, b.y1 - b.y0)) * 30));
    this.knots[this.draggingKnot].v = v;
    const dist = this.computeDistance();
    if (Math.abs(dist - this.targetDist) <= 9) this.emitDetent('dist-300');
    else this.emitDetent('');
    this.dirty = true;
    this.emitState();
  }

  draw() {
    const ctx = this.ctx;
    const w = this.width, h = this.height;
    ctx.clearRect(0, 0, w, h);

    const b = this.getTopBox();
    const dist = this.computeDistance();
    const onTarget = Math.abs(dist - this.targetDist) <= 10;

    // 1. Top Velocity-Time Graph & Riemann Sampling Bars
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 1;
    for (let v = 5; v <= 25; v += 5) {
      const sy = this.vToY(v);
      ctx.beginPath(); ctx.moveTo(b.x0, sy); ctx.lineTo(b.x1, sy); ctx.stroke();
    }

    const dt = 20 / this.nSlices;
    const sliceDistances = [];
    for (let i = 0; i < this.nSlices; i++) {
      const tL = i * dt;
      const tR = tL + dt;
      const v = this.vAt(tL + dt * 0.5);
      sliceDistances.push(v * dt);

      const xL = this.tToX(tL), xR = this.tToX(tR);
      const yTop = this.vToY(v);
      ctx.fillStyle = onTarget ? 'rgba(0, 47, 167, 0.2)' : 'rgba(0, 47, 167, 0.13)';
      ctx.fillRect(xL, yTop, Math.max(1, xR - xL), b.y1 - yTop);
      if (this.nSlices <= 45) {
        ctx.strokeStyle = 'rgba(0, 47, 167, 0.42)';
        ctx.lineWidth = 0.85;
        ctx.strokeRect(xL, yTop, xR - xL, b.y1 - yTop);
      }
    }

    // Smooth Velocity Curve
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const t = (i / 120) * 20;
      const sx = this.tToX(t), sy = this.vToY(this.vAt(t));
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Axes
    ctx.strokeStyle = AXIS;
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(b.x0, b.y1); ctx.lineTo(b.x1, b.y1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x0, b.y1); ctx.stroke();

    // Draggable Throttle Knots
    this.knots.forEach((k) => {
      const kx = this.tToX(k.t), ky = this.vToY(k.v);
      ctx.fillStyle = KLEIN;
      ctx.beginPath(); ctx.arc(kx, ky, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();
      ctx.font = '9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = KLEIN;
      ctx.textAlign = 'center';
      ctx.fillText(`${k.v.toFixed(0)} m/s`, kx, ky - 12);
    });

    // 2. Bottom Architectural Road Odometer Strip (0m -> 450m)
    const trackY = h * 0.79;
    const trackH = 28;
    const maxM = 450;
    const mToX = (m) => b.x0 + (Math.min(maxM, m) / maxM) * (b.x1 - b.x0);

    ctx.fillStyle = 'rgba(11, 14, 21, 0.04)';
    ctx.fillRect(b.x0, trackY - trackH / 2, b.x1 - b.x0, trackH);
    ctx.strokeStyle = AXIS;
    ctx.strokeRect(b.x0, trackY - trackH / 2, b.x1 - b.x0, trackH);

    // Stacked distance bricks — visibly 1-to-1 with each velocity slice above!
    let acc = 0;
    for (let i = 0; i < sliceDistances.length; i++) {
      const next = acc + sliceDistances[i];
      const sx0 = mToX(acc), sx1 = mToX(next);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0, 47, 167, 0.28)' : 'rgba(0, 47, 167, 0.16)';
      ctx.fillRect(sx0, trackY - trackH / 2 + 2, Math.max(0.5, sx1 - sx0 - 0.5), trackH - 4);
      acc = next;
    }

    // Optical 300m Target Gate
    const targetX = mToX(this.targetDist);
    ctx.strokeStyle = onTarget ? KLEIN : CRIMSON;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(targetX, trackY - 26); ctx.lineTo(targetX, trackY + 26); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = onTarget ? KLEIN : CRIMSON;
    ctx.textAlign = 'center';
    ctx.fillText('TARGET 300 m', targetX, trackY - 30);

    // Vehicle Marker at Total Accumulated Distance
    const carX = mToX(dist);
    ctx.fillStyle = INK;
    ctx.fillRect(carX - 10, trackY - 6, 20, 12);
    ctx.fillStyle = onTarget ? KLEIN : CRIMSON;
    ctx.fillRect(carX + 6, trackY - 5, 4, 10);

    // Headers
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'left';
    ctx.fillText('DRAG BLUE THROTTLE KNOTS · v(t) [m/s]', b.x0, 22);
    ctx.fillText(`ODOMETER DISTANCE = ∫ v(t)dt = ${dist.toFixed(0)} m`, b.x0, h - 18);

    this.drawResonance(targetX, trackY);
  }
}

// =========================================================================
// PLATE 04B · REAL LIFE: STORM RESERVOIR INFLOW VS FLOOD PEAK (FTC TWIN)
// =========================================================================
export class ReservoirFlowCanvas extends BaseTwinCanvas {
  constructor(canvas, options = {}) {
    super(canvas, options);
    this.hour = options.initialHour ?? 6.0; // Starts right on peak rain (the intuitive trap!)
    this.targetHour = this.hour;
    this.dragging = false;

    this.initSizeAndResize(true);
    this.bindPointer();
    this.emitState();
  }

  // Net inflow rate r(t) [million m³/h]:
  // Peaks at t = 6h (+4.0), crosses 0 at t = 12h (exact storage summit!), drains to -4.0 at t = 18h.
  inflow(t) {
    return 4.0 * Math.sin((Math.PI * t) / 12.0);
  }

  // Reservoir Volume V(t) = V0 + ∫_0^t r(τ)dτ = 32 + (48/π)(1 - cos(πt/12))
  // Base 32M m³, Peak at t = 12h -> 32 + 96/π ≈ 62.56M m³!
  volume(t) {
    return 32 + (48 / Math.PI) * (1 - Math.cos((Math.PI * t) / 12.0));
  }

  setHour(hr, immediate = false) {
    const c = Math.max(0, Math.min(24, hr));
    this.targetHour = c;
    if (immediate) this.hour = c;
    this.dirty = true;
    this.emitState();
  }

  emitState() {
    const t = this.targetHour;
    const rate = this.inflow(t);
    const vol = this.volume(t);
    const isPeak = Math.abs(t - 12.0) <= 0.45;
    this.onChange({ hour: t, rate, vol, isPeak });
  }

  bindPointer() {
    const update = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const gx0 = this.width * 0.28;
      const gx1 = this.width - 28;
      const frac = Math.max(0, Math.min(1, (e.clientX - rect.left - gx0) / Math.max(1, gx1 - gx0)));
      let hr = frac * 24;
      if (Math.abs(hr - 12.0) < 0.55) {
        hr = 12.0;
        this.emitDetent('flood-peak');
      } else {
        this.emitDetent('');
      }
      this.setHour(hr, true);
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
    const diff = this.targetHour - this.hour;
    if (Math.abs(diff) > 0.01) {
      this.hour += diff * (1 - Math.exp(-13 * dt));
      active = true;
    } else if (diff !== 0) {
      this.hour = this.targetHour;
      active = true;
    }
    return active;
  }

  draw() {
    const ctx = this.ctx;
    const w = this.width, h = this.height;
    ctx.clearRect(0, 0, w, h);

    const tankRight = w * 0.24;
    const gx0 = w * 0.28;
    const gx1 = w - 28;
    const splitY = h * 0.5;
    const isPeak = Math.abs(this.hour - 12.0) <= 0.45;
    const vol = this.volume(this.hour);
    const rate = this.inflow(this.hour);

    // 1. Left Column: Architectural Dam & Water Reservoir Tank Cross-Section
    const tx0 = 26, tx1 = tankRight;
    const ty0 = 56, ty1 = h - 42;
    const tankH = ty1 - ty0;
    const fillFrac = (vol - 20) / 50; // 0.24 .. 0.85
    const waterTop = ty1 - Math.max(0.08, Math.min(0.95, fillFrac)) * tankH;

    // Tank shell
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx0, ty0); ctx.lineTo(tx0, ty1); ctx.lineTo(tx1, ty1); ctx.lineTo(tx1, ty0);
    ctx.stroke();

    // Water column
    ctx.fillStyle = isPeak ? 'rgba(0, 47, 167, 0.28)' : 'rgba(0, 47, 167, 0.16)';
    ctx.fillRect(tx0 + 1, waterTop, tx1 - tx0 - 2, ty1 - waterTop - 1);
    ctx.strokeStyle = KLEIN;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(tx0, waterTop); ctx.lineTo(tx1, waterTop); ctx.stroke();

    // Max Flood Crest Mark
    const peakY = ty1 - ((this.volume(12) - 20) / 50) * tankH;
    ctx.save();
    ctx.strokeStyle = CRIMSON;
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(tx0 - 4, peakY); ctx.lineTo(tx1 + 4, peakY); ctx.stroke();
    ctx.restore();

    ctx.font = '9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = MUTED;
    ctx.fillText('RESERVOIR', (tx0 + tx1) / 2, 28);
    ctx.fillStyle = isPeak ? KLEIN : INK;
    ctx.fillText(`${vol.toFixed(1)} M m³`, (tx0 + tx1) / 2, 43);

    // 2. Right Side: Top = Net Inflow r(t) | Bottom = Storage Volume V(t)
    const mapX = (hr) => gx0 + (hr / 24) * (gx1 - gx0);
    const mapTopY = (r) => 34 + (1 - (r + 4.8) / 9.6) * (splitY - 50);
    const mapBotY = (v) => splitY + 30 + (1 - (v - 26) / 42) * (h - splitY - 62);
    const zTop = mapTopY(0);

    ctx.strokeStyle = 'rgba(11, 14, 21, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(gx0, splitY); ctx.lineTo(gx1, splitY); ctx.stroke();
    ctx.strokeStyle = AXIS;
    ctx.beginPath(); ctx.moveTo(gx0, zTop); ctx.lineTo(gx1, zTop); ctx.stroke();

    // Shaded signed inflow up to current hour
    for (let i = 0; i < 96; i++) {
      const t0 = (i / 96) * this.hour;
      const t1 = ((i + 1) / 96) * this.hour;
      const rVal = this.inflow((t0 + t1) * 0.5);
      const sx0 = mapX(t0), sx1 = mapX(t1);
      const sy = mapTopY(rVal);
      ctx.fillStyle = rVal >= 0 ? 'rgba(0, 47, 167, 0.19)' : 'rgba(196, 40, 71, 0.19)';
      ctx.fillRect(sx0, Math.min(sy, zTop), Math.max(1, sx1 - sx0 + 0.5), Math.abs(sy - zTop));
    }

    // Inflow curve r(t)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const hr = (i / 120) * 24;
      const sx = mapX(hr), sy = mapTopY(this.inflow(hr));
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Peak rain annotation at 06:00 (intuitive trap marker)
    const rainX = mapX(6), rainY = mapTopY(4.0);
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'center';
    ctx.fillText('PEAK RAIN 06:00', rainX, rainY - 8);

    // Storage curve V(t)
    ctx.strokeStyle = 'rgba(11, 14, 21, 0.18)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const hr = (i / 120) * 24;
      const sx = mapX(hr), sy = mapBotY(this.volume(hr));
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    ctx.strokeStyle = KLEIN;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i <= 96; i++) {
      const hr = (i / 96) * this.hour;
      const sx = mapX(hr), sy = mapBotY(this.volume(hr));
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Time cursor probe
    const px = mapX(this.hour);
    ctx.strokeStyle = isPeak ? KLEIN : 'rgba(0, 47, 167, 0.55)';
    ctx.lineWidth = isPeak ? 1.8 : 1.2;
    ctx.beginPath(); ctx.moveTo(px, 28); ctx.lineTo(px, h - 28); ctx.stroke();

    ctx.fillStyle = rate >= 0 ? KLEIN : CRIMSON;
    ctx.beginPath(); ctx.arc(px, mapTopY(rate), 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.8; ctx.stroke();

    ctx.fillStyle = KLEIN;
    ctx.beginPath(); ctx.arc(px, mapBotY(vol), 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.8; ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = MUTED;
    ctx.fillText('NET INFLOW RATE r(t)  [+ FILLING / − DRAINING]', gx0, 22);
    ctx.fillText(`STORAGE VOLUME V(t)  ·  CLOCK ${String(Math.floor(this.hour)).padStart(2, '0')}:00`, gx0, splitY + 19);

    this.drawResonance(px, mapBotY(vol));
  }
}

// =========================================================================
// PLATE 05B · REAL LIFE: AUTONOMOUS S-CURVE LOOKAHEAD (TAYLOR TWIN)
// =========================================================================
export class AutoSteerTaylorCanvas extends BaseTwinCanvas {
  constructor(canvas, options = {}) {
    super(canvas, options);
    this.order = options.initialOrder ?? 1; // 1 = Tangent (veers off!), 2 = Curvature, 3/5 = Safe S-Curve
    this.carX = -1.1; // Car position along highway x
    this.lookahead = 3.1; // Predict 3.1 units ahead
    this.laneHalfWidth = 0.44;
    this.dragging = false;
    this.bounds = { xmin: -2.6, xmax: 4.8, ymin: -2.4, ymax: 2.4 };

    this.initSizeAndResize(true);
    this.bindPointer();
    this.emitState();
  }

  // Highway S-curve centerline: y(x) = 1.12 sin(0.68 x)
  roadY(x) {
    return 1.12 * Math.sin(0.68 * x);
  }

  roadDeriv(n, x0) {
    const k = 0.68;
    const amp = 1.12 * Math.pow(k, n);
    const mod = ((n % 4) + 4) % 4;
    if (mod === 0) return amp * Math.sin(k * x0);
    if (mod === 1) return amp * Math.cos(k * x0);
    if (mod === 2) return -amp * Math.sin(k * x0);
    return -amp * Math.cos(k * x0);
  }

  predictY(x) {
    let sum = 0, fact = 1, pow = 1;
    const dx = x - this.carX;
    for (let k = 0; k <= this.order; k++) {
      if (k > 0) { fact *= k; pow *= dx; }
      sum += (this.roadDeriv(k, this.carX) / fact) * pow;
    }
    return sum;
  }

  setOrder(n) {
    this.order = Math.max(1, Math.min(5, Math.round(n)));
    this.dirty = true;
    this.emitState();
  }

  setCarX(x) {
    this.carX = Math.max(-2.1, Math.min(1.2, x));
    this.dirty = true;
    this.emitState();
  }

  emitState() {
    const targetX = this.carX + this.lookahead;
    const err = Math.abs(this.predictY(targetX) - this.roadY(targetX));
    const safe = err <= this.laneHalfWidth * 0.45;
    this.onChange({
      order: this.order,
      carX: this.carX,
      lookaheadErr: err,
      offLane: err > this.laneHalfWidth,
      safe,
    });
  }

  toScreen(x, y) {
    const padL = 32, padR = 26, padT = 34, padB = 34;
    const sx = padL + ((x - this.bounds.xmin) / (this.bounds.xmax - this.bounds.xmin)) * (this.width - padL - padR);
    const sy = padT + (1 - (y - this.bounds.ymin) / (this.bounds.ymax - this.bounds.ymin)) * (this.height - padT - padB);
    return [sx, sy];
  }

  bindPointer() {
    const update = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const padL = 32, padR = 26;
      const t = (e.clientX - rect.left - padL) / Math.max(1, this.width - padL - padR);
      const wx = this.bounds.xmin + t * (this.bounds.xmax - this.bounds.xmin);
      this.setCarX(wx);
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

    // Architectural coordinate grid
    ctx.strokeStyle = GRID;
    ctx.lineWidth = 1;
    for (let x = -2; x <= 4; x += 1) {
      const [sx] = this.toScreen(x, 0);
      ctx.beginPath(); ctx.moveTo(sx, 24); ctx.lineTo(sx, h - 24); ctx.stroke();
    }

    // Highway Corridor Fill (upper + lower lane margins along normal)
    const steps = 140;
    const upper = [], lower = [];
    for (let i = 0; i <= steps; i++) {
      const x = this.bounds.xmin + (i / steps) * (this.bounds.xmax - this.bounds.xmin);
      const y = this.roadY(x);
      const dy = this.roadDeriv(1, x);
      const norm = Math.hypot(1, dy);
      const nx = -dy / norm;
      const ny = 1 / norm;
      upper.push(this.toScreen(x + nx * this.laneHalfWidth, y + ny * this.laneHalfWidth));
      lower.push(this.toScreen(x - nx * this.laneHalfWidth, y - ny * this.laneHalfWidth));
    }

    ctx.fillStyle = 'rgba(11, 14, 21, 0.055)';
    ctx.beginPath();
    upper.forEach(([sx, sy], i) => (i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy)));
    for (let i = lower.length - 1; i >= 0; i--) ctx.lineTo(lower[i][0], lower[i][1]);
    ctx.closePath();
    ctx.fill();

    // Lane edge lines
    ctx.strokeStyle = 'rgba(11, 14, 21, 0.32)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    upper.forEach(([sx, sy], i) => (i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy)));
    ctx.stroke();
    ctx.beginPath();
    lower.forEach(([sx, sy], i) => (i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy)));
    ctx.stroke();

    // Highway centerline
    ctx.save();
    ctx.strokeStyle = 'rgba(11, 14, 21, 0.24)';
    ctx.setLineDash([7, 7]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const x = this.bounds.xmin + (i / steps) * (this.bounds.xmax - this.bounds.xmin);
      const [sx, sy] = this.toScreen(x, this.roadY(x));
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.restore();

    // Taylor Lookahead Trajectory Beam from carX to carX + lookahead
    const endX = this.carX + this.lookahead;
    const endErr = Math.abs(this.predictY(endX) - this.roadY(endX));
    const offLane = endErr > this.laneHalfWidth;

    ctx.strokeStyle = offLane ? CRIMSON : KLEIN;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let i = 0; i <= 70; i++) {
      const x = this.carX + (i / 70) * this.lookahead;
      const py = Math.max(this.bounds.ymin - 0.6, Math.min(this.bounds.ymax + 0.6, this.predictY(x)));
      const [sx, sy] = this.toScreen(x, py);
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Lookahead error bracket at horizon
    const [txTrue, tyTrue] = this.toScreen(endX, this.roadY(endX));
    const clampedPred = Math.max(this.bounds.ymin + 0.08, Math.min(this.bounds.ymax - 0.08, this.predictY(endX)));
    const [txPred, tyPred] = this.toScreen(endX, clampedPred);

    ctx.strokeStyle = offLane ? CRIMSON : KLEIN;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(txTrue, tyTrue); ctx.lineTo(txPred, tyPred); ctx.stroke();
    ctx.setLineDash([]);

    // True road reticle
    ctx.strokeStyle = KLEIN;
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(txTrue, tyTrue, 10, 0, Math.PI * 2); ctx.stroke();

    // Predicted target point
    ctx.fillStyle = offLane ? CRIMSON : KLEIN;
    ctx.beginPath(); ctx.arc(txPred, tyPred, 5.5, 0, Math.PI * 2); ctx.fill();

    // Precision Autonomous Vehicle Chassis rotated along road tangent
    const [cx, cy] = this.toScreen(this.carX, this.roadY(this.carX));
    const [cx2, cy2] = this.toScreen(this.carX + 0.1, this.roadY(this.carX + 0.1));
    const angle = Math.atan2(cy2 - cy, cx2 - cx);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = INK;
    ctx.fillRect(-16, -8, 32, 16);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-8, -5, 16, 10);
    ctx.fillStyle = offLane ? CRIMSON : KLEIN;
    ctx.fillRect(12, -6, 4, 12);
    ctx.restore();

    // Status Header
    ctx.font = '10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = MUTED;
    ctx.fillText(`TAYLOR ORDER n = ${this.order}  ·  DRAG CHASSIS ALONG S-CURVE`, 32, 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = offLane ? CRIMSON : KLEIN;
    ctx.fillText(offLane ? `LANE DEPARTURE · ERR ${endErr.toFixed(2)} m` : `LANE LOCKED · ERR ${endErr.toFixed(2)} m`, w - 26, 22);

    this.drawResonance(txTrue, tyTrue);
  }
}
