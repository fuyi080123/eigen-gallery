import { createPenGuard, onStableResize } from './viewportUtils.js';

/**
 * VOL. 02 — Interactive Fourier Epicycles Engine (Draw Anything -> Rotating Circles)
 * Computes exact Discrete Fourier Transform (DFT) on user freehand strokes or
 * curated mathematical curves, reconstructing them with precision Klein Blue epicycles.
 */

function computeDFT(points) {
  const N = points.length;
  const X = [];
  for (let k = 0; k < N; k++) {
    let re = 0;
    let im = 0;
    const freq = k <= N / 2 ? k : k - N;
    for (let n = 0; n < N; n++) {
      const phi = (2 * Math.PI * freq * n) / N;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      const px = points[n][0];
      const py = points[n][1];
      re += px * cosP + py * sinP;
      im += py * cosP - px * sinP;
    }
    re /= N;
    im /= N;
    X.push({
      freq,
      amp: Math.hypot(re, im),
      phase: Math.atan2(im, re),
    });
  }
  // Sort by amplitude descending so largest circles anchor the chain
  X.sort((a, b) => b.amp - a.amp);
  return X;
}

function resampleClosedPath(raw, targetCount = 160) {
  if (raw.length < 4) return raw;
  // Close loop smoothly
  const pts = [...raw, raw[0]];
  const dists = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    dists.push(total);
  }
  if (total < 1) return raw;

  const out = [];
  for (let k = 0; k < targetCount; k++) {
    const targetD = (k / targetCount) * total;
    let idx = 0;
    while (idx < dists.length - 2 && dists[idx + 1] < targetD) idx++;
    const segLen = Math.max(1e-5, dists[idx + 1] - dists[idx]);
    const frac = (targetD - dists[idx]) / segLen;
    out.push([
      pts[idx][0] + (pts[idx + 1][0] - pts[idx][0]) * frac,
      pts[idx][1] + (pts[idx + 1][1] - pts[idx][1]) * frac,
    ]);
  }
  return out;
}

export class FourierCanvas {
  constructor(canvas, { onChange } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onChange = onChange || (() => {});
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = 0;
    this.height = 0;

    this.epicycles = [];
    this.maxHarmonics = 42;
    this.speed = 1.0;
    this.time = 0;
    this.trail = [];
    this.isDrawing = false;
    this.rawStroke = [];

    this.resize();
    this.bindEvents();
    this.loadPreset('trefoil');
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
  }

  setHarmonics(n) {
    this.maxHarmonics = Math.max(1, Math.min(140, n));
    this.trail = [];
    this.emitStatus();
  }

  setSpeed(s) {
    this.speed = s;
  }

  emitStatus() {
    this.onChange({
      harmonics: Math.min(this.maxHarmonics, this.epicycles.length),
      total: this.epicycles.length,
    });
  }

  loadPreset(name) {
    const N = 160;
    const R = Math.min(this.width || 620, this.height || 480) * 0.31;
    const pts = [];

    if (name === 'trefoil') {
      for (let i = 0; i < N; i++) {
        const t = (i / N) * Math.PI * 2;
        const x = (Math.sin(t) + 2 * Math.sin(2 * t)) * (R * 0.36);
        const y = (Math.cos(t) - 2 * Math.cos(2 * t)) * (R * 0.36);
        pts.push([x, y]);
      }
    } else if (name === 'star') {
      const spikes = 5;
      const verts = [];
      for (let i = 0; i < spikes * 2; i++) {
        const ang = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
        const rad = i % 2 === 0 ? R * 1.05 : R * 0.44;
        verts.push([Math.cos(ang) * rad, Math.sin(ang) * rad]);
      }
      pts.push(...resampleClosedPath(verts, N));
    } else if (name === 'infinity') {
      for (let i = 0; i < N; i++) {
        const t = (i / N) * Math.PI * 2;
        const denom = 1 + Math.sin(t) * Math.sin(t);
        const x = (Math.cos(t) / denom) * R * 1.25;
        const y = ((Math.sin(t) * Math.cos(t)) / denom) * R * 1.35;
        pts.push([x, y]);
      }
    } else {
      // Geometric architectural "E" monogram
      const s = R * 0.85;
      const verts = [
        [-s * 0.7, -s], [s * 0.75, -s], [s * 0.75, -s * 0.65], [-s * 0.3, -s * 0.65],
        [-s * 0.3, -s * 0.16], [s * 0.55, -s * 0.16], [s * 0.55, s * 0.16], [-s * 0.3, s * 0.16],
        [-s * 0.3, s * 0.65], [s * 0.75, s * 0.65], [s * 0.75, s], [-s * 0.7, s],
      ];
      pts.push(...resampleClosedPath(verts, N));
    }

    this.epicycles = computeDFT(pts);
    this.time = 0;
    this.trail = [];
    this.emitStatus();
  }

  bindEvents() {
    const penGuard = createPenGuard();
    const getLocal = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return [e.clientX - rect.left - this.width * 0.5, e.clientY - rect.top - this.height * 0.5];
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (penGuard.shouldIgnore(e)) return;
      this.isDrawing = true;
      this.activePointerType = e.pointerType || 'mouse';
      this.rawStroke = [getLocal(e)];
      this.trail = [];
      this.canvas.setPointerCapture(e.pointerId);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (penGuard.shouldIgnore(e)) return;
      if (!this.isDrawing) return;
      const pt = getLocal(e);
      const last = this.rawStroke[this.rawStroke.length - 1];
      // Apple Pencil / stylus captures finer geometry (2px threshold vs 4px)
      const minStep = e.pointerType === 'pen' ? 2 : 4;
      if (!last || Math.hypot(pt[0] - last[0], pt[1] - last[1]) > minStep) {
        this.rawStroke.push(pt);
      }
    });

    const finishDraw = () => {
      if (!this.isDrawing) return;
      this.isDrawing = false;
      if (this.rawStroke.length >= 8) {
        const resampled = resampleClosedPath(this.rawStroke, 160);
        this.epicycles = computeDFT(resampled);
        this.time = 0;
        this.trail = [];
        this.emitStatus();
      }
    };

    this.canvas.addEventListener('pointerup', finishDraw);
    this.canvas.addEventListener('pointercancel', finishDraw);
  }

  render(dt) {
    if (this.width < 10 || this.height < 10) {
      this.resize();
      if (this.width < 10) return;
    }

    const ctx = this.ctx;
    const cx = this.width * 0.5;
    const cy = this.height * 0.5;

    ctx.clearRect(0, 0, this.width, this.height);

    // Subtle dark-gallery coordinate hairlines
    ctx.strokeStyle = 'rgba(243, 244, 246, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(this.width, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, this.height);
    ctx.stroke();

    // If user is currently drawing freehand
    if (this.isDrawing && this.rawStroke.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#3B7BFF';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      this.rawStroke.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(cx + p[0], cy + p[1]);
        else ctx.lineTo(cx + p[0], cy + p[1]);
      });
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (!this.epicycles.length) return;

    // Advance phase
    const step = (Math.PI * 2) / 6.5; // 6.5s per full revolution at speed=1
    this.time += dt * step * this.speed;
    if (this.time >= Math.PI * 2) {
      this.time -= Math.PI * 2;
      this.trail = [];
    }

    // Evaluate epicycle chain
    const count = Math.min(this.maxHarmonics, this.epicycles.length);
    let x = cx;
    let y = cy;

    ctx.save();
    for (let i = 0; i < count; i++) {
      const { freq, amp, phase } = this.epicycles[i];
      const prevX = x;
      const prevY = y;
      const ang = freq * this.time + phase;
      x += amp * Math.cos(ang);
      y += amp * Math.sin(ang);

      if (amp > 1.4) {
        // Circle ring
        ctx.strokeStyle = i < 4 ? 'rgba(59, 123, 255, 0.42)' : 'rgba(243, 244, 246, 0.14)';
        ctx.lineWidth = i < 2 ? 1.2 : 0.85;
        ctx.beginPath();
        ctx.arc(prevX, prevY, amp, 0, Math.PI * 2);
        ctx.stroke();

        // Radius vector arm
        ctx.strokeStyle = i < 4 ? 'rgba(168, 197, 255, 0.65)' : 'rgba(243, 244, 246, 0.25)';
        ctx.beginPath();
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    }

    // Record glowing trace
    this.trail.push([x, y]);
    if (this.trail.length > 520) this.trail.shift();

    // Draw reconstructed curve in luminous Klein Blue + Ice Silver tip
    if (this.trail.length > 1) {
      ctx.strokeStyle = '#3B7BFF';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < this.trail.length; i++) {
        const pt = this.trail[i];
        if (i === 0) ctx.moveTo(pt[0], pt[1]);
        else ctx.lineTo(pt[0], pt[1]);
      }
      ctx.stroke();
    }

    // Precision stylus tip dot
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x, y, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
