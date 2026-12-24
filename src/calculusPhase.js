import { createPenGuard, onStableResize } from './viewportUtils.js';

/**
 * ACT V · Dark Contrast Pavilion: Differential Equations & Phase Flow Engine
 * Renders real-world dynamical systems as luminous Klein-Blue & Ice-Silver
 * integral curves over an obsidian vector field:
 *   - pendulum:   Damped Physical Pendulum (θ'' + μθ' + sin θ = 0)
 *   - vanderpol:  Van der Pol Heartbeat Limit Cycle (x'' - μ(1-x²)x' + x = 0)
 *   - lotka:      Lotka-Volterra Predator-Prey Ecology
 *   - saddle:     Hyperbolic Saddle Watershed (Unstable Equilibrium)
 * Click or drag anywhere to drop new phase trajectories into the flow.
 */

const SYSTEMS = {
  pendulum: {
    name: 'DAMPED PENDULUM',
    eq: "θ'' + μ·θ' + sin(θ) = 0",
    axes: ['θ (ANGLE)', 'ω (VELOCITY)'],
    bounds: [-4.4, 4.4, -3.1, 3.1],
    defaultParam: 0.35,
    paramRange: [0, 1.4],
    paramLabel: 'DAMPING μ',
    deriv: (x, y, mu) => [y, -Math.sin(x) - mu * y],
    seeds: [
      [-3.4, 2.2], [-2.5, 2.4], [0.8, 2.1], [2.4, -1.9],
      [-1.5, -2.3], [3.2, -2.1], [-0.4, 1.6], [1.6, 0.2],
    ],
  },
  vanderpol: {
    name: 'VAN DER POL LIMIT CYCLE',
    eq: "x'' − μ(1 − x²)x' + x = 0",
    axes: ['x (POTENTIAL)', 'y (RATE)'],
    bounds: [-3.6, 3.6, -4.2, 4.2],
    defaultParam: 1.15,
    paramRange: [0.1, 2.4],
    paramLabel: 'NONLINEARITY μ',
    deriv: (x, y, mu) => [y, mu * (1 - x * x) * y - x],
    seeds: [
      [0.18, 0.12], [-0.25, -0.15], [2.9, 2.6], [-2.8, -2.4],
      [2.6, -2.8], [-2.7, 2.7], [0.05, 0.3], [-1.8, 3.2],
    ],
  },
  lotka: {
    name: 'PREDATOR-PREY ECOLOGY',
    eq: 'ẋ = αx − βxy,  ẏ = δxy − γy',
    axes: ['PREY (x)', 'PREDATOR (y)'],
    bounds: [0, 4.4, 0, 3.6],
    defaultParam: 0.9,
    paramRange: [0.35, 1.8],
    paramLabel: 'GROWTH α',
    deriv: (x, y, alpha) => {
      const cx = Math.max(0.02, x);
      const cy = Math.max(0.02, y);
      return [alpha * cx - 0.85 * cx * cy, 0.65 * cx * cy - 0.95 * cy];
    },
    seeds: [
      [1.4, 0.45], [1.9, 0.6], [2.5, 0.8], [3.1, 1.1],
      [0.8, 1.4], [1.6, 1.9], [2.8, 2.2], [3.6, 0.5],
    ],
  },
  saddle: {
    name: 'SADDLE WATERSHED',
    eq: 'ẋ = x + μy,  ẏ = −y',
    axes: ['x (UNSTABLE)', 'y (STABLE)'],
    bounds: [-3.4, 3.4, -2.6, 2.6],
    defaultParam: 0.45,
    paramRange: [-1.2, 1.2],
    paramLabel: 'SHEAR μ',
    deriv: (x, y, mu) => [0.85 * x + mu * y, -0.95 * y],
    seeds: [
      [-0.4, 2.3], [0.4, 2.3], [-0.12, 2.3], [0.12, 2.3],
      [-0.4, -2.3], [0.4, -2.3], [-0.12, -2.3], [0.12, -2.3],
      [-2.8, 0.6], [2.8, -0.6],
    ],
  },
};

export class CalculusPhaseCanvas {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    if (!canvas) return;
    this.ctx = canvas.getContext('2d');
    this.onChange = options.onChange || (() => {});

    this.systemKey = 'pendulum';
    this.param = SYSTEMS.pendulum.defaultParam;
    this.speed = 1.0;
    this.particles = [];
    this.maxParticles = 44;
    this.isDrawing = false;

    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.resize();
    this.loadSystem('pendulum');
    this.bindPointer();
    onStableResize(() => this.resize());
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
  }

  getSystem() {
    return SYSTEMS[this.systemKey];
  }

  loadSystem(key) {
    if (!SYSTEMS[key]) return;
    this.systemKey = key;
    const sys = SYSTEMS[key];
    this.param = sys.defaultParam;
    this.particles = [];
    for (const [x, y] of sys.seeds) {
      this.spawnParticle(x, y, false);
    }
    this.emitMeta();
  }

  setParam(v) {
    this.param = v;
    this.emitMeta();
  }

  setSpeed(v) {
    this.speed = Math.max(0.2, Math.min(2.4, v));
  }

  clearTrails() {
    this.particles = [];
    for (const [x, y] of this.getSystem().seeds) {
      this.spawnParticle(x, y, false);
    }
  }

  emitMeta() {
    const sys = this.getSystem();
    this.onChange({
      key: this.systemKey,
      name: sys.name,
      eq: sys.eq,
      param: this.param,
      paramLabel: sys.paramLabel,
      paramRange: sys.paramRange,
      count: this.particles.length,
    });
  }

  worldToScreen(wx, wy) {
    const [xmin, xmax, ymin, ymax] = this.getSystem().bounds;
    const sx = ((wx - xmin) / (xmax - xmin)) * this.width;
    const sy = (1 - (wy - ymin) / (ymax - ymin)) * this.height;
    return [sx, sy];
  }

  screenToWorld(sx, sy) {
    const [xmin, xmax, ymin, ymax] = this.getSystem().bounds;
    const wx = xmin + (sx / Math.max(1, this.width)) * (xmax - xmin);
    const wy = ymin + (1 - sy / Math.max(1, this.height)) * (ymax - ymin);
    return [wx, wy];
  }

  spawnParticle(wx, wy, isUser = true) {
    if (this.particles.length >= this.maxParticles) {
      this.particles.shift();
    }
    this.particles.push({
      x: wx,
      y: wy,
      initX: wx,
      initY: wy,
      trail: [[wx, wy]],
      age: 0,
      isUser,
    });
  }

  bindPointer() {
    const penGuard = createPenGuard();
    const getPos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return [e.clientX - rect.left, e.clientY - rect.top];
    };

    let lastSpawn = 0;
    const dropAt = (e) => {
      const [sx, sy] = getPos(e);
      const [wx, wy] = this.screenToWorld(sx, sy);
      this.spawnParticle(wx, wy, true);
      this.emitMeta();
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (penGuard.shouldIgnore(e)) return;
      this.isDrawing = true;
      this.canvas.setPointerCapture(e.pointerId);
      lastSpawn = performance.now();
      dropAt(e);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (penGuard.shouldIgnore(e)) return;
      if (!this.isDrawing) return;
      const now = performance.now();
      if (now - lastSpawn > (e.pointerType === 'pen' ? 65 : 95)) {
        lastSpawn = now;
        dropAt(e);
      }
    });

    const end = () => {
      this.isDrawing = false;
    };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
  }

  // RK4 step for crisp, stable mathematical phase trajectories
  rk4Step(x, y, h) {
    const f = this.getSystem().deriv;
    const mu = this.param;
    const [k1x, k1y] = f(x, y, mu);
    const [k2x, k2y] = f(x + 0.5 * h * k1x, y + 0.5 * h * k1y, mu);
    const [k3x, k3y] = f(x + 0.5 * h * k2x, y + 0.5 * h * k2y, mu);
    const [k4x, k4y] = f(x + h * k3x, y + h * k3y, mu);
    return [
      x + (h / 6) * (k1x + 2 * k2x + 2 * k3x + k4x),
      y + (h / 6) * (k1y + 2 * k2y + 2 * k3y + k4y),
    ];
  }

  render(dt) {
    if (!this.canvas || this.width < 10) return;
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const sys = this.getSystem();
    const [xmin, xmax, ymin, ymax] = sys.bounds;

    // Advance particles via RK4
    const step = Math.min(0.028, dt * 0.9 * this.speed);
    for (const p of this.particles) {
      const [nx, ny] = this.rk4Step(p.x, p.y, step);
      p.x = nx;
      p.y = ny;
      p.age += dt;

      // Reset out-of-bounds particles smoothly to keep living flow continuous
      const padX = (xmax - xmin) * 0.2;
      const padY = (ymax - ymin) * 0.2;
      if (
        !Number.isFinite(p.x) ||
        !Number.isFinite(p.y) ||
        p.x < xmin - padX ||
        p.x > xmax + padX ||
        p.y < ymin - padY ||
        p.y > ymax + padY ||
        p.age > 26
      ) {
        p.x = p.initX;
        p.y = p.initY;
        p.trail = [[p.x, p.y]];
        p.age = 0;
      } else {
        p.trail.push([p.x, p.y]);
        if (p.trail.length > 160) p.trail.shift();
      }
    }

    // 1. Deep Obsidian Base
    ctx.fillStyle = '#06090F';
    ctx.fillRect(0, 0, w, h);

    // 2. Coordinate Axes
    ctx.strokeStyle = 'rgba(243, 244, 246, 0.14)';
    ctx.lineWidth = 1;
    const [ox, oy] = this.worldToScreen(0, 0);
    if (ox >= 0 && ox <= w) {
      ctx.beginPath();
      ctx.moveTo(ox, 0);
      ctx.lineTo(ox, h);
      ctx.stroke();
    }
    if (oy >= 0 && oy <= h) {
      ctx.beginPath();
      ctx.moveTo(0, oy);
      ctx.lineTo(w, oy);
      ctx.stroke();
    }

    // 3. Precision Architectural Vector Field Arrows
    const cols = 18;
    const rows = 12;
    ctx.lineWidth = 1;
    for (let i = 1; i < cols; i++) {
      for (let j = 1; j < rows; j++) {
        const sx = (i / cols) * w;
        const sy = (j / rows) * h;
        const [wx, wy] = this.screenToWorld(sx, sy);
        const [dx, dy] = sys.deriv(wx, wy, this.param);
        const mag = Math.hypot(dx, dy);
        if (mag < 1e-4) continue;
        const nx = dx / mag;
        const ny = -dy / mag; // canvas y inverted
        const len = Math.min(18, 6 + Math.log1p(mag) * 6.5);
        const intensity = Math.min(0.42, 0.12 + mag * 0.08);

        ctx.strokeStyle = `rgba(154, 164, 184, ${intensity.toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(sx - nx * len * 0.45, sy - ny * len * 0.45);
        ctx.lineTo(sx + nx * len * 0.55, sy + ny * len * 0.55);
        ctx.stroke();

        // Crisp micro-tip
        ctx.fillStyle = `rgba(37, 88, 255, ${(intensity * 1.45).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx + nx * len * 0.55, sy + ny * len * 0.55, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. Luminous Integral Trajectories
    for (const p of this.particles) {
      const tr = p.trail;
      if (tr.length < 2) continue;

      ctx.beginPath();
      for (let i = 0; i < tr.length; i++) {
        const [sx, sy] = this.worldToScreen(tr[i][0], tr[i][1]);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.strokeStyle = p.isUser ? 'rgba(243, 244, 246, 0.72)' : 'rgba(37, 88, 255, 0.72)';
      ctx.lineWidth = p.isUser ? 1.8 : 1.5;
      ctx.stroke();

      // Head beacon
      const [hx, hy] = this.worldToScreen(p.x, p.y);
      ctx.fillStyle = p.isUser ? '#FFFFFF' : '#2558FF';
      ctx.beginPath();
      ctx.arc(hx, hy, p.isUser ? 3.5 : 2.8, 0, Math.PI * 2);
      ctx.fill();

      if (p.isUser) {
        ctx.strokeStyle = 'rgba(37, 88, 255, 0.65)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(hx, hy, 7.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 5. Architectural Axis Labels
    ctx.fillStyle = 'rgba(154, 164, 184, 0.75)';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(sys.eq, 16, 24);
    ctx.textAlign = 'right';
    ctx.fillText(sys.axes[0], w - 16, Math.min(h - 16, Math.max(24, oy - 8)));
    ctx.textAlign = 'left';
    ctx.fillText(sys.axes[1], Math.min(w - 110, Math.max(16, ox + 10)), 44);
  }
}
