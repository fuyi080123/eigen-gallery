import { createPenGuard, getHitRadius, onStableResize } from './viewportUtils.js';

/**
 * Interactive 2D Linear Algebra Geometric Canvas Engine
 * Supports draggable basis vectors î (Klein Blue) & ĵ (Crimson),
 * smooth exponential-decay matrix transitions, determinant area visualization,
 * unit circle deformation, and real-time eigenvector ray computation.
 */

export function analyzeMatrix(a, b, c, d) {
  const det = a * d - b * c;
  const trace = a + d;
  const disc = trace * trace - 4 * det;

  let rank = 2;
  if (Math.abs(det) < 0.03) {
    rank = Math.hypot(a, b, c, d) < 0.03 ? 0 : 1;
  }

  const eigenVectors = [];
  let eigenSummary = '';
  let l1 = null;
  let l2 = null;

  const findVec = (lambda) => {
    const m11 = a - lambda;
    const m12 = b;
    const m21 = c;
    const m22 = d - lambda;
    let vx, vy;
    if (Math.hypot(m11, m12) >= Math.hypot(m21, m22)) {
      vx = -m12;
      vy = m11;
    } else {
      vx = -m22;
      vy = m21;
    }
    const len = Math.hypot(vx, vy);
    if (len < 1e-5) return null;
    return [vx / len, vy / len];
  };

  if (disc > 1e-4) {
    const sq = Math.sqrt(disc);
    l1 = (trace + sq) / 2;
    l2 = (trace - sq) / 2;
    const v1 = findVec(l1);
    const v2 = findVec(l2);
    if (v1) eigenVectors.push({ lambda: l1, dir: v1 });
    if (v2) eigenVectors.push({ lambda: l2, dir: v2 });
    eigenSummary = `${l1.toFixed(2)}, ${l2.toFixed(2)}`;
  } else if (disc >= -1e-4) {
    l1 = trace / 2;
    l2 = l1;
    const v1 = findVec(l1);
    if (v1) {
      eigenVectors.push({ lambda: l1, dir: v1 });
    } else if (Math.abs(b) < 1e-4 && Math.abs(c) < 1e-4) {
      // Scalar multiple of identity: every direction is an eigenvector
      eigenVectors.push({ lambda: l1, dir: [1, 0] }, { lambda: l1, dir: [0, 1] });
    }
    eigenSummary = `${l1.toFixed(2)} (repeated)`;
  } else {
    const re = trace / 2;
    const im = Math.sqrt(-disc) / 2;
    eigenSummary = `${re.toFixed(2)} ± ${im.toFixed(2)}i`;
  }

  return { det, trace, rank, disc, l1, l2, eigenVectors, eigenSummary };
}

// Procedural minimalist Bauhaus Klein-Blue architectural plate for Transform Lab Image Projection
function createDefaultBauhausArtwork() {
  const off = document.createElement('canvas');
  off.width = 512;
  off.height = 512;
  const c = off.getContext('2d');

  // Alabaster paper base
  c.fillStyle = '#F3F4F6';
  c.fillRect(0, 0, 512, 512);

  // Subtle architectural frame
  c.strokeStyle = '#0B0E15';
  c.lineWidth = 10;
  c.strokeRect(18, 18, 476, 476);

  // Monumental Klein Blue geometric monolith
  c.fillStyle = '#002FA7';
  c.fillRect(54, 54, 210, 404);

  // Obsidian semicircle
  c.fillStyle = '#0B0E15';
  c.beginPath();
  c.arc(264, 256, 150, -Math.PI / 2, Math.PI / 2);
  c.closePath();
  c.fill();

  // Crisp crimson orientation marker (top-right corner — makes flips instantly obvious!)
  c.fillStyle = '#C42847';
  c.beginPath();
  c.arc(412, 102, 34, 0, Math.PI * 2);
  c.fill();

  // Asymmetric "F" / architectural index mark (immediately reveals mirror reflections!)
  c.fillStyle = '#F3F4F6';
  c.fillRect(96, 118, 110, 26);
  c.fillRect(96, 118, 28, 220);
  c.fillRect(96, 216, 84, 24);

  // Fine white precision rings
  c.strokeStyle = 'rgba(255,255,255,0.65)';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(264, 256, 190, 0, Math.PI * 2);
  c.stroke();

  return off;
}

export class LinearAlgebraCanvas {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.mode = options.mode || 'sandbox';
    this.onChange = options.onChange || (() => {});
    this.onSnap = options.onSnap || (() => {});

    // Matrix A = [[a, b], [c, d]] where col 1 = (a, c) = î, col 2 = (b, d) = ĵ
    const init = options.initialMatrix || [1, 0, 0, 1];
    this.target = [...init];
    this.current = [...init];
    this.t = options.t ?? 1;

    this.showArea = options.showArea ?? (this.mode === 'determinant' || this.mode === 'sandbox' || this.mode === 'compose');
    this.showCircle = options.showCircle ?? (this.mode === 'sandbox');
    this.showEigen = options.showEigen ?? (this.mode === 'eigen' || this.mode === 'sandbox');
    this.showTestVec = options.showTestVec ?? (this.mode === 'matrix' || this.mode === 'eigen');
    this.showImage = options.showImage ?? false;
    this.imageSource = null;
    this.ghostMatrix = options.ghostMatrix || null;
    this.lastSnapKey = '';

    this.dragging = null; // 'i' | 'j' | null
    this.draggingPointerType = 'mouse';
    this.hovering = null;
    this.dirty = true;
    this.resonance = 0; // 0..1 solemn Klein Blue optical pulse ring
    this.targets = options.targets || null; // optional optical reticle targets [{x, y, color}]
    this.width = 0;
    this.height = 0;
    this.scale = 70;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.bindPointer();
    this.resize();
    onStableResize(() => this.resize());
    this.emitChange();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.scale = Math.min(this.width, this.height) / 6.8;
    this.dirty = true;
  }

  setMatrix(a, b, c, d, immediate = false) {
    this.target = [a, b, c, d];
    if (immediate) this.current = [a, b, c, d];
    this.dirty = true;
    this.emitChange();
  }

  setT(t) {
    this.t = Math.max(0, Math.min(1, t));
    this.dirty = true;
  }

  markDirty() {
    this.dirty = true;
  }

  triggerResonance() {
    this.resonance = 1.0;
    this.dirty = true;
  }

  setImageEnabled(enabled) {
    this.showImage = enabled;
    if (enabled && !this.imageSource) {
      this.imageSource = createDefaultBauhausArtwork();
    }
    this.dirty = true;
  }

  setCustomImage(imgEl) {
    this.imageSource = imgEl;
    this.showImage = true;
    this.dirty = true;
  }

  setGhostMatrix(mat) {
    this.ghostMatrix = mat;
    this.dirty = true;
  }

  getInterpolatedMatrix() {
    const t = this.t;
    const [a, b, c, d] = this.current;
    return [
      1 + (a - 1) * t,
      0 + b * t,
      0 + c * t,
      1 + (d - 1) * t,
    ];
  }

  toScreen(x, y) {
    return [this.width * 0.5 + x * this.scale, this.height * 0.5 - y * this.scale];
  }

  toWorld(sx, sy) {
    return [(sx - this.width * 0.5) / this.scale, (this.height * 0.5 - sy) / this.scale];
  }

  emitChange() {
    const [a, b, c, d] = this.target;
    this.onChange({ a, b, c, d, analysis: analyzeMatrix(a, b, c, d) });
  }

  bindPointer() {
    const penGuard = createPenGuard();
    const getPos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return [e.clientX - rect.left, e.clientY - rect.top];
    };

    const hitTest = (sx, sy, e) => {
      const [a, b, c, d] = this.getInterpolatedMatrix();
      const [ix, iy] = this.toScreen(a, c);
      const [jx, jy] = this.toScreen(b, d);
      const radius = getHitRadius(e, 24);
      const di = Math.hypot(sx - ix, sy - iy);
      const dj = Math.hypot(sx - jx, sy - jy);
      if (di < radius && di <= dj) return 'i';
      if (dj < radius) return 'j';
      return null;
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (penGuard.shouldIgnore(e)) return;
      const [sx, sy] = getPos(e);
      const hit = hitTest(sx, sy, e);
      if (hit) {
        this.dragging = hit;
        this.draggingPointerType = e.pointerType || 'mouse';
        this.t = 1;
        this.canvas.setPointerCapture(e.pointerId);
        this.dirty = true;
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (penGuard.shouldIgnore(e)) return;
      const [sx, sy] = getPos(e);
      if (!this.dragging) {
        if (e.pointerType === 'touch') return;
        const nextHover = hitTest(sx, sy, e);
        if (nextHover !== this.hovering) {
          this.hovering = nextHover;
          this.dirty = true;
        }
        this.canvas.style.cursor = this.hovering ? 'grab' : 'default';
        return;
      }
      this.canvas.style.cursor = 'grabbing';
      let [wx, wy] = this.toWorld(sx, sy);
      wx = Math.max(-3.2, Math.min(3.2, wx));
      wy = Math.max(-3.2, Math.min(3.2, wy));

      // Magnetic detent to 0.5 grid increments + acoustic tick on snap
      let snapped = false;
      const snap = (v) => {
        const nearest = Math.round(v * 2) / 2;
        if (e.shiftKey || Math.abs(v - nearest) < 0.09) {
          snapped = true;
          return nearest;
        }
        return Math.round(v * 20) / 20;
      };
      wx = snap(wx);
      wy = snap(wy);

      // Magnetic collinearity detent on Basis plate so collapsing space feels crisp
      if (this.mode === 'basis') {
        const ox = this.dragging === 'i' ? this.target[1] : this.target[0];
        const oy = this.dragging === 'i' ? this.target[3] : this.target[2];
        const oLen = Math.hypot(ox, oy);
        if (oLen > 0.25) {
          const cross = Math.abs(wx * oy - wy * ox) / oLen;
          if (cross < 0.11) {
            const proj = (wx * ox + wy * oy) / (oLen * oLen);
            wx = Math.round(ox * proj * 20) / 20;
            wy = Math.round(oy * proj * 20) / 20;
            snapped = true;
          }
        }
      }

      if (snapped) {
        const key = `${this.dragging}:${wx.toFixed(2)},${wy.toFixed(2)}`;
        if (key !== this.lastSnapKey) {
          this.lastSnapKey = key;
          this.onSnap();
        }
      }

      if (this.dragging === 'i') {
        this.target[0] = wx;
        this.target[2] = wy;
        this.current[0] = wx;
        this.current[2] = wy;
      } else {
        this.target[1] = wx;
        this.target[3] = wy;
        this.current[1] = wx;
        this.current[3] = wy;
      }
      this.dirty = true;
      this.emitChange();
    });

    const release = () => {
      if (this.dragging) this.dirty = true;
      this.dragging = null;
      this.canvas.style.cursor = this.hovering ? 'grab' : 'default';
    };
    this.canvas.addEventListener('pointerup', release);
    this.canvas.addEventListener('pointercancel', release);
  }

  render(dt) {
    if (this.width < 10 || this.height < 10) {
      this.resize();
      if (this.width < 10) return;
    }

    // Check if matrix is still exponentially chasing target
    let settling = false;
    const alpha = 1 - Math.exp(-9.5 * dt);
    for (let k = 0; k < 4; k++) {
      const diff = this.target[k] - this.current[k];
      if (Math.abs(diff) > 1e-4) {
        this.current[k] += diff * alpha;
        settling = true;
      } else if (diff !== 0) {
        this.current[k] = this.target[k];
        this.dirty = true;
      }
    }

    // Advance solemn resonance wave if active
    let pulsing = false;
    if (this.resonance > 0.004) {
      this.resonance *= Math.exp(-2.4 * dt);
      pulsing = true;
    } else {
      this.resonance = 0;
    }

    // Zero CPU/GPU cost when canvas is completely idle
    if (!this.dirty && !settling && !pulsing) return;
    this.dirty = false;

    const ctx = this.ctx;
    const [a, b, c, d] = this.getInterpolatedMatrix();
    const analysis = analyzeMatrix(a, b, c, d);
    const transform = (x, y) => [a * x + b * y, c * x + d * y];

    ctx.clearRect(0, 0, this.width, this.height);

    // 1. Subtle static reference grid (standard R^2)
    ctx.save();
    ctx.strokeStyle = 'rgba(11, 14, 21, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let n = -6; n <= 6; n++) {
      const [x1, y1] = this.toScreen(n, -6);
      const [x2, y2] = this.toScreen(n, 6);
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      const [hx1, hy1] = this.toScreen(-6, n);
      const [hx2, hy2] = this.toScreen(6, n);
      ctx.moveTo(hx1, hy1);
      ctx.lineTo(hx2, hy2);
    }
    ctx.stroke();

    // 2. Transformed Linear Grid T(R^2)
    const range = 7;
    ctx.strokeStyle = 'rgba(0, 47, 167, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let n = -range; n <= range; n++) {
      const [p1x, p1y] = transform(n, -range);
      const [p2x, p2y] = transform(n, range);
      const [s1x, s1y] = this.toScreen(p1x, p1y);
      const [s2x, s2y] = this.toScreen(p2x, p2y);
      ctx.moveTo(s1x, s1y);
      ctx.lineTo(s2x, s2y);

      const [q1x, q1y] = transform(-range, n);
      const [q2x, q2y] = transform(range, n);
      const [r1x, r1y] = this.toScreen(q1x, q1y);
      const [r2x, r2y] = this.toScreen(q2x, q2y);
      ctx.moveTo(r1x, r1y);
      ctx.lineTo(r2x, r2y);
    }
    ctx.stroke();

    // Transformed primary axes (n=0)
    ctx.strokeStyle = 'rgba(0, 47, 167, 0.36)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const seg of [
      [transform(-range, 0), transform(range, 0)],
      [transform(0, -range), transform(0, range)],
    ]) {
      const [sx1, sy1] = this.toScreen(seg[0][0], seg[0][1]);
      const [sx2, sy2] = this.toScreen(seg[1][0], seg[1][1]);
      ctx.moveTo(sx1, sy1);
      ctx.lineTo(sx2, sy2);
    }
    ctx.stroke();

    // 2.5 Dedicated Image Matrix Projection (Transform Lab only — maps artwork onto unit square [0,1]^2)
    if (this.showImage && this.imageSource) {
      const [ox, oy] = this.toScreen(0, 0);
      const s = this.scale;
      ctx.save();
      ctx.globalAlpha = 0.92;
      // Map local image rect [0..1, 0..1] (with image top at y=1, bottom at y=0) through matrix A
      ctx.transform(a * s, -c * s, -b * s, d * s, ox + b * s, oy - d * s);
      ctx.drawImage(this.imageSource, 0, 0, 1, 1);
      ctx.restore();
    }

    // 2.8 Ghost Parallelogram Comparison (PLATE 05 AB != BA)
    if (this.ghostMatrix) {
      const [ga, gb, gc, gd] = this.ghostMatrix;
      const [gox, goy] = this.toScreen(0, 0);
      const [gix, giy] = this.toScreen(ga, gc);
      const [gijx, gijy] = this.toScreen(ga + gb, gc + gd);
      const [gjx, gjy] = this.toScreen(gb, gd);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(gox, goy);
      ctx.lineTo(gix, giy);
      ctx.lineTo(gijx, gijy);
      ctx.lineTo(gjx, gjy);
      ctx.closePath();
      ctx.fillStyle = 'rgba(196, 40, 71, 0.08)';
      ctx.strokeStyle = 'rgba(196, 40, 71, 0.55)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.5;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 3. Determinant Parallelogram (Unit Square Image)
    if (this.showArea) {
      const [ox, oy] = this.toScreen(0, 0);
      const [ix, iy] = this.toScreen(a, c);
      const [ijx, ijy] = this.toScreen(a + b, c + d);
      const [jx, jy] = this.toScreen(b, d);

      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ix, iy);
      ctx.lineTo(ijx, ijy);
      ctx.lineTo(jx, jy);
      ctx.closePath();

      if (Math.abs(analysis.det) < 0.03) {
        ctx.fillStyle = 'rgba(196, 40, 71, 0.14)';
        ctx.strokeStyle = 'rgba(196, 40, 71, 0.8)';
      } else if (analysis.det > 0) {
        ctx.fillStyle = 'rgba(0, 47, 167, 0.16)';
        ctx.strokeStyle = 'rgba(0, 47, 167, 0.65)';
      } else {
        ctx.fillStyle = 'rgba(196, 40, 71, 0.18)';
        ctx.strokeStyle = 'rgba(196, 40, 71, 0.72)';
      }
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // 4. Unit Circle Image (Ellipse)
    if (this.showCircle) {
      // Original ghost unit circle
      ctx.beginPath();
      const [cx, cy] = this.toScreen(0, 0);
      ctx.arc(cx, cy, this.scale, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(11, 14, 21, 0.16)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);

      // Transformed ellipse
      ctx.beginPath();
      const steps = 96;
      for (let i = 0; i <= steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        const [tx, ty] = transform(Math.cos(ang), Math.sin(ang));
        const [sx, sy] = this.toScreen(tx, ty);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.strokeStyle = 'rgba(0, 47, 167, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // 5. Real Eigenvector Invariant Lines & Sample Vector Field
    if (this.showEigen) {
      // Draw subtle radial test arrows (original -> transformed)
      if (this.mode === 'eigen') {
        const samples = 12;
        for (let k = 0; k < samples; k++) {
          const ang = (k / samples) * Math.PI * 2;
          const vx = Math.cos(ang) * 1.15;
          const vy = Math.sin(ang) * 1.15;
          const [tx, ty] = transform(vx, vy);
          const [sx1, sy1] = this.toScreen(vx, vy);
          const [sx2, sy2] = this.toScreen(tx, ty);

          ctx.strokeStyle = 'rgba(11, 14, 21, 0.14)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(sx1, sy1);
          ctx.lineTo(sx2, sy2);
          ctx.stroke();

          ctx.fillStyle = 'rgba(11, 14, 21, 0.28)';
          ctx.beginPath();
          ctx.arc(sx2, sy2, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw invariant eigen-lines
      analysis.eigenVectors.forEach((ev, idx) => {
        const [dx, dy] = ev.dir;
        const [s1x, s1y] = this.toScreen(-dx * 6, -dy * 6);
        const [s2x, s2y] = this.toScreen(dx * 6, dy * 6);
        ctx.save();
        ctx.strokeStyle = idx === 0 ? 'rgba(0, 47, 167, 0.85)' : 'rgba(180, 125, 22, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(s1x, s1y);
        ctx.lineTo(s2x, s2y);
        ctx.stroke();
        ctx.restore();

        // Eigenvalue scaled arrow along invariant axis
        this.drawArrow(
          ctx,
          0,
          0,
          dx * ev.lambda,
          dy * ev.lambda,
          idx === 0 ? '#002FA7' : '#B47D16',
          2,
          `λ${idx + 1}=${ev.lambda.toFixed(2)}`
        );
      });
    }

    // 6. Test Vector v = (1, 1) & Optical Calibration Reticles
    if (this.mode === 'matrix') {
      const [tvx, tvy] = transform(1, 1);
      this.drawArrow(ctx, 0, 0, tvx, tvy, '#0B0E15', 1.6, `Tv=(${tvx.toFixed(1)}, ${tvy.toFixed(1)})`);
    }

    if (this.targets) {
      for (const tg of this.targets) {
        const [tx, ty] = this.toScreen(tg.x, tg.y);
        ctx.save();
        ctx.strokeStyle = tg.color;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(tx, ty, 13, 0, Math.PI * 2);
        ctx.moveTo(tx - 18, ty);
        ctx.lineTo(tx + 18, ty);
        ctx.moveTo(tx, ty - 18);
        ctx.lineTo(tx, ty + 18);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Collinear collapse laser highlight (when 2D space snaps to 1D line)
    if (Math.abs(analysis.det) < 0.06 && analysis.rank === 1) {
      const lx = Math.hypot(a, c) >= Math.hypot(b, d) ? a : b;
      const ly = Math.hypot(a, c) >= Math.hypot(b, d) ? c : d;
      const llen = Math.hypot(lx, ly) || 1;
      const [s1x, s1y] = this.toScreen((-lx / llen) * 6, (-ly / llen) * 6);
      const [s2x, s2y] = this.toScreen((lx / llen) * 6, (ly / llen) * 6);
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 47, 167, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(s1x, s1y);
      ctx.lineTo(s2x, s2y);
      ctx.stroke();
      ctx.restore();
    }

    // Solemn Klein Blue optical resonance wave on calibration discovery
    if (this.resonance > 0.005) {
      const [ox, oy] = this.toScreen(0, 0);
      const progress = 1 - this.resonance;
      const rad = 18 + progress * this.scale * 3.8;
      ctx.save();
      ctx.strokeStyle = `rgba(0, 47, 167, ${(this.resonance * 0.75).toFixed(3)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(ox, oy, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(37, 88, 255, ${(this.resonance * 0.35).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ox, oy, rad * 0.68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Origin Dot
    const [ox, oy] = this.toScreen(0, 0);
    ctx.fillStyle = '#0B0E15';
    ctx.beginPath();
    ctx.arc(ox, oy, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // 8. Basis Vectors î (Klein Blue) & ĵ (Crimson) with Interactive Handles
    const touchLiftI = this.dragging === 'i' && this.draggingPointerType === 'touch';
    const touchLiftJ = this.dragging === 'j' && this.draggingPointerType === 'touch';
    this.drawArrow(ctx, 0, 0, a, c, '#002FA7', 2.8, `î (${a.toFixed(1)}, ${c.toFixed(1)})`, this.hovering === 'i' || this.dragging === 'i', touchLiftI);
    this.drawArrow(ctx, 0, 0, b, d, '#C42847', 2.8, `ĵ (${b.toFixed(1)}, ${d.toFixed(1)})`, this.hovering === 'j' || this.dragging === 'j', touchLiftJ);

    ctx.restore();
  }

  drawArrow(ctx, x0, y0, x1, y1, color, width = 2.4, label = '', active = false, liftLabel = false) {
    const [sx0, sy0] = this.toScreen(x0, y0);
    const [sx1, sy1] = this.toScreen(x1, y1);
    const dx = sx1 - sx0;
    const dy = sy1 - sy0;
    const len = Math.hypot(dx, dy);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(sx0, sy0);
    ctx.lineTo(sx1, sy1);
    ctx.stroke();

    if (len > 10) {
      const ang = Math.atan2(dy, dx);
      const head = 11;
      ctx.beginPath();
      ctx.moveTo(sx1, sy1);
      ctx.lineTo(sx1 - head * Math.cos(ang - 0.36), sy1 - head * Math.sin(ang - 0.36));
      ctx.lineTo(sx1 - head * Math.cos(ang + 0.36), sy1 - head * Math.sin(ang + 0.36));
      ctx.closePath();
      ctx.fill();
    }

    // Interactive drag handle ring
    if (width > 2.5) {
      ctx.beginPath();
      ctx.arc(sx1, sy1, active ? 11 : 7, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = active ? 2 : 1.2;
      ctx.fillStyle = active ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.75)';
      ctx.fill();
      ctx.stroke();
    }

    if (label) {
      ctx.font = '500 11px "JetBrains Mono", monospace';
      const padX = dx >= 0 ? 12 : -86;
      const padY = liftLabel ? -36 : dy >= 0 ? 16 : -10;
      const lx = Math.max(8, Math.min(this.width - 96, sx1 + padX));
      const ly = Math.max(18, Math.min(this.height - 10, sy1 + padY));
      ctx.fillStyle = color;
      ctx.fillText(label, lx, ly);
    }
    ctx.restore();
  }
}
