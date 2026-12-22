/**
 * Dynamic Simplex Noise Topographic Contour Field + Architectural Geometric Lines
 * Renders a living mathematical undercurrent at the bottom & background of the gallery.
 */

// Fast, deterministic 2D Simplex Noise
class Simplex2D {
  constructor(seed = 1337) {
    this.p = new Uint8Array(512);
    const perm = new Uint8Array(256);
    for (let i = 0; i < 256; i++) perm[i] = i;
    let s = seed;
    for (let i = 255; i > 0; i--) {
      s = (s * 16807) % 2147483647;
      const j = s % (i + 1);
      const tmp = perm[i];
      perm[i] = perm[j];
      perm[j] = tmp;
    }
    for (let i = 0; i < 512; i++) this.p[i] = perm[i & 255];
  }

  noise(xin, yin) {
    const F2 = 0.5 * (Math.sqrt(3) - 1);
    const G2 = (3 - Math.sqrt(3)) / 6;
    const s = (xin + yin) * F2;
    const i = Math.floor(xin + s);
    const j = Math.floor(yin + s);
    const t = (i + j) * G2;
    const X0 = i - t;
    const Y0 = j - t;
    const x0 = xin - X0;
    const y0 = yin - Y0;

    const i1 = x0 > y0 ? 1 : 0;
    const j1 = x0 > y0 ? 0 : 1;

    const x1 = x0 - i1 + G2;
    const y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2;
    const y2 = y0 - 1 + 2 * G2;

    const ii = i & 255;
    const jj = j & 255;

    const grad = (hash, x, y) => {
      const h = hash & 7;
      const u = h < 4 ? x : y;
      const v = h < 4 ? y : x;
      return ((h & 1) ? -u : u) + ((h & 2) ? -2 * v : 2 * v);
    };

    let n0 = 0, n1 = 0, n2 = 0;
    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 >= 0) {
      t0 *= t0;
      n0 = t0 * t0 * grad(this.p[ii + this.p[jj]], x0, y0);
    }
    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 >= 0) {
      t1 *= t1;
      n1 = t1 * t1 * grad(this.p[ii + i1 + this.p[jj + j1]], x1, y1);
    }
    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 >= 0) {
      t2 *= t2;
      n2 = t2 * t2 * grad(this.p[ii + 1 + this.p[jj + 1]], x2, y2);
    }

    return 45.23 * (n0 + n1 + n2);
  }
}

export class ContourField {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.simplex = new Simplex2D(2026);
    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.time = 0;
    this.scrollY = 0;
    this.velocity = 0;
    this.mouseX = 0.5;
    this.mouseY = 0.65;
    this.smoothMouseX = 0.5;
    this.smoothMouseY = 0.65;

    // Scalar grid for Marching Squares
    this.cellSize = 26;
    this.cols = 0;
    this.rows = 0;
    this.field = new Float32Array(0);

    this.resize();
    window.addEventListener('resize', () => this.resize(), { passive: true });
    window.addEventListener(
      'pointermove',
      (e) => {
        this.mouseX = e.clientX / Math.max(1, window.innerWidth);
        this.mouseY = e.clientY / Math.max(1, window.innerHeight);
      },
      { passive: true }
    );
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this.cols = Math.ceil(this.width / this.cellSize) + 2;
    this.rows = Math.ceil(this.height / this.cellSize) + 2;
    this.field = new Float32Array(this.cols * this.rows);
  }

  setScrollState(scrollY, velocity) {
    this.scrollY = scrollY;
    this.velocity = velocity;
  }

  render(dt) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    // Smooth mouse chase
    const mAlpha = 1 - Math.exp(-6 * dt);
    this.smoothMouseX += (this.mouseX - this.smoothMouseX) * mAlpha;
    this.smoothMouseY += (this.mouseY - this.smoothMouseY) * mAlpha;

    const speedBoost = Math.min(2.2, Math.abs(this.velocity) / 900);
    this.time += dt * (0.13 + speedBoost * 0.16);

    ctx.clearRect(0, 0, w, h);

    // 1. Subtle architectural geometric construction lines
    this.drawGeometricLines(ctx, w, h);

    // 2. Evaluate 2D Simplex Noise field (stronger undulating density in lower 65% of screen)
    const scale = 0.0029;
    const scrollShift = this.scrollY * 0.00055;
    const mx = this.smoothMouseX * w;
    const my = this.smoothMouseY * h;

    for (let r = 0; r < this.rows; r++) {
      const y = r * this.cellSize;
      const verticalBias = (y / h - 0.52) * 0.55; // Subtle topographic slope toward bottom
      for (let c = 0; c < this.cols; c++) {
        const x = c * this.cellSize;
        const n1 = this.simplex.noise(x * scale + this.time * 0.35, y * scale + scrollShift - this.time * 0.22);
        const n2 = this.simplex.noise(x * scale * 2.1 - this.time * 0.28, y * scale * 2.1 + scrollShift * 1.4) * 0.32;

        // Gentle magnetic cursor ripple
        const dx = x - mx;
        const dy = y - my;
        const dist2 = dx * dx + dy * dy;
        const ripple = Math.exp(-dist2 / 48000) * 0.38;

        this.field[r * this.cols + c] = n1 + n2 + verticalBias + ripple;
      }
    }

    // 3. Marching Squares iso-contour extraction
    const levels = [-0.65, -0.4, -0.15, 0.1, 0.35, 0.6, 0.85];
    const kleinPulse = Math.min(1, Math.abs(this.velocity) / 1400);

    for (let l = 0; l < levels.length; l++) {
      const iso = levels[l];
      const isAccentLevel = l === 2 || l === 4;

      ctx.beginPath();
      for (let r = 0; r < this.rows - 1; r++) {
        const y0 = r * this.cellSize;
        const y1 = y0 + this.cellSize;
        // Fade contours smoothly in upper third so editorial typography breathes cleanly
        const yNorm = y0 / h;
        if (yNorm < 0.18) continue;

        const rowOffset = r * this.cols;
        const nextRowOffset = (r + 1) * this.cols;

        for (let c = 0; c < this.cols - 1; c++) {
          const v0 = this.field[rowOffset + c];
          const v1 = this.field[rowOffset + c + 1];
          const v2 = this.field[nextRowOffset + c + 1];
          const v3 = this.field[nextRowOffset + c];

          let idx = 0;
          if (v0 > iso) idx |= 8;
          if (v1 > iso) idx |= 4;
          if (v2 > iso) idx |= 2;
          if (v3 > iso) idx |= 1;

          if (idx === 0 || idx === 15) continue;

          const x0 = c * this.cellSize;
          const x1 = x0 + this.cellSize;

          const interp = (a, b, va, vb) => {
            const denom = vb - va;
            if (Math.abs(denom) < 1e-5) return (a + b) * 0.5;
            return a + ((iso - va) / denom) * (b - a);
          };

          const topX = interp(x0, x1, v0, v1);
          const rightY = interp(y0, y1, v1, v2);
          const bottomX = interp(x0, x1, v3, v2);
          const leftY = interp(y0, y1, v0, v3);

          const seg = (ax, ay, bx, by) => {
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
          };

          switch (idx) {
            case 1:
            case 14:
              seg(x0, leftY, bottomX, y1);
              break;
            case 2:
            case 13:
              seg(bottomX, y1, x1, rightY);
              break;
            case 3:
            case 12:
              seg(x0, leftY, x1, rightY);
              break;
            case 4:
            case 11:
              seg(topX, y0, x1, rightY);
              break;
            case 5:
              seg(x0, leftY, topX, y0);
              seg(bottomX, y1, x1, rightY);
              break;
            case 6:
            case 9:
              seg(topX, y0, bottomX, y1);
              break;
            case 7:
            case 8:
              seg(x0, leftY, topX, y0);
              break;
            case 10:
              seg(x0, leftY, bottomX, y1);
              seg(topX, y0, x1, rightY);
              break;
          }
        }
      }

      if (isAccentLevel) {
        const alpha = 0.14 + kleinPulse * 0.14;
        ctx.strokeStyle = `rgba(0, 47, 167, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.15;
      } else {
        ctx.strokeStyle = 'rgba(11, 14, 21, 0.075)';
        ctx.lineWidth = 0.85;
      }
      ctx.stroke();
    }
  }

  drawGeometricLines(ctx, w, h) {
    const step = 120;
    const offsetY = -(this.scrollY * 0.18) % step;

    ctx.save();
    // Hairline architectural grid
    ctx.strokeStyle = 'rgba(11, 14, 21, 0.042)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = step; x < w; x += step) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
    }
    for (let y = offsetY; y < h; y += step) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
    }
    ctx.stroke();

    // Diagonal geometric construction lines (subtle Klein Blue)
    ctx.strokeStyle = 'rgba(0, 47, 167, 0.065)';
    ctx.setLineDash([5, 9]);
    ctx.beginPath();
    ctx.moveTo(w * 0.12, h);
    ctx.lineTo(w * 0.88, h * 0.14);
    ctx.moveTo(0, h * 0.72);
    ctx.lineTo(w * 0.62, h * 0.28);
    ctx.stroke();
    ctx.setLineDash([]);

    // Precision crosshairs at sparse intersections
    ctx.strokeStyle = 'rgba(0, 47, 167, 0.24)';
    ctx.lineWidth = 1;
    for (let x = step * 2; x < w; x += step * 3) {
      for (let y = offsetY + step; y < h; y += step * 2) {
        if (y < 60) continue;
        ctx.beginPath();
        ctx.moveTo(x - 4.5, y + 0.5);
        ctx.lineTo(x + 5.5, y + 0.5);
        ctx.moveTo(x + 0.5, y - 4.5);
        ctx.lineTo(x + 0.5, y + 5.5);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
