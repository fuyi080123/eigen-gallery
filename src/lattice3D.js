import { createPenGuard, getWebGLDpr, onStableResize } from './viewportUtils.js';

/**
 * WebGL 3D Lattice Collapse Interactive Stage (PLATE 06 · R^3 -> R^3)
 * Drag to orbit the 3D crystal lattice; smoothly collapses from Rank 3 (3D volume)
 * to Rank 2 (flat luminous plane) to Rank 1 (1D laser line) with exponential damping.
 */

function perspective(fovRad, aspect, near, far) {
  const f = 1 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function mulMat4(a, b) {
  const out = new Float32Array(16);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      out[j * 4 + i] =
        a[0 * 4 + i] * b[j * 4 + 0] +
        a[1 * 4 + i] * b[j * 4 + 1] +
        a[2 * 4 + i] * b[j * 4 + 2] +
        a[3 * 4 + i] * b[j * 4 + 3];
    }
  }
  return out;
}

function rotY(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
}

function rotX(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
}

function translate(x, y, z) {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
}

export class Lattice3DCanvas {
  constructor(canvas, { onChange } = {}) {
    this.canvas = canvas;
    this.onChange = onChange || (() => {});
    this.gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!this.gl) return;

    // Target & current 3x3 column-major matrix (default: Identity I_3)
    this.targetM = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    this.currM = [1, 0, 0, 0, 1, 0, 0, 0, 1];

    this.rotX = 0.42;
    this.rotY = -0.62;
    this.targetRotX = 0.42;
    this.targetRotY = -0.62;
    this.isDragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.dirty = true;
    this.time = 0;

    this.initProgram();
    this.initGeometry();
    this.bindEvents();
    this.resize();
    this.emitChange();
  }

  initProgram() {
    const gl = this.gl;
    const vsSrc = `
      precision highp float;
      attribute vec3 aPos;
      attribute vec4 aColor;
      uniform mat4 uMVP;
      uniform mat3 uTransform;
      varying vec4 vColor;
      void main() {
        vec3 p = uTransform * aPos;
        vColor = aColor;
        gl_Position = uMVP * vec4(p, 1.0);
      }
    `;
    const fsSrc = `
      precision highp float;
      varying vec4 vColor;
      void main() {
        gl_FragColor = vColor;
      }
    `;

    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };

    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    this.prog = prog;

    this.aPos = gl.getAttribLocation(prog, 'aPos');
    this.aColor = gl.getAttribLocation(prog, 'aColor');
    this.uMVP = gl.getUniformLocation(prog, 'uMVP');
    this.uTransform = gl.getUniformLocation(prog, 'uTransform');
  }

  initGeometry() {
    const gl = this.gl;
    const verts = [];
    const cols = [];
    const pushLine = (a, b, c) => {
      verts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
      cols.push(c[0], c[1], c[2], c[3], c[0], c[1], c[2], c[3]);
    };

    // 3x3x3 Precision Architectural Lattice Cube in [-1, 1]^3
    const steps = [-1, -0.5, 0, 0.5, 1];
    const outerCol = [0.0, 0.184, 0.655, 0.42];
    const innerCol = [0.0, 0.184, 0.655, 0.16];

    for (const u of steps) {
      for (const v of steps) {
        const isEdge = Math.abs(u) === 1 && Math.abs(v) === 1;
        const c = isEdge ? outerCol : innerCol;
        pushLine([-1, u, v], [1, u, v], c);
        pushLine([u, -1, v], [u, 1, v], c);
        pushLine([u, v, -1], [u, v, 1], c);
      }
    }

    // 3 Orthogonal Basis Vectors (î Klein Blue, ĵ Crimson, k̂ Obsidian)
    pushLine([0, 0, 0], [1.35, 0, 0], [0.0, 0.184, 0.655, 0.98]);
    pushLine([0, 0, 0], [0, 1.35, 0], [0.77, 0.16, 0.28, 0.95]);
    pushLine([0, 0, 0], [0, 0, 1.35], [0.07, 0.09, 0.14, 0.92]);

    this.count = verts.length / 3;
    this.posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);

    this.colBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.colBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cols), gl.STATIC_DRAW);
  }

  // Collapse parameter s in [0, 2]:
  //   0 -> Rank 3 (Identity 3D cube)
  //   1 -> Rank 2 (Flat tilted plane, det = 0)
  //   2 -> Rank 1 (1D laser line, det = 0)
  setCollapse(s) {
    const t = Math.max(0, Math.min(2, s));
    let m;
    if (t <= 1) {
      // Smoothly project k-axis onto the i-j diagonal plane
      const p = t;
      m = [
        1, 0, 0,
        0, 1, 0,
        0.55 * p, 0.45 * p, 1 - p,
      ];
    } else {
      // Smoothly collapse the plane onto a single 1D line
      const q = t - 1;
      m = [
        1, 0.25 * q, 0.15 * q,
        0.85 * q, 1 - 0.78 * q, 0.13 * q,
        0.55 + 0.2 * q, 0.45 * (1 - q) + 0.19 * q, 0,
      ];
    }
    this.targetM = m;
    this.collapseVal = t;
    this.dirty = true;
    this.emitChange();
  }

  getDeterminant() {
    const m = this.targetM;
    return (
      m[0] * (m[4] * m[8] - m[5] * m[7]) -
      m[3] * (m[1] * m[8] - m[2] * m[7]) +
      m[6] * (m[1] * m[5] - m[2] * m[4])
    );
  }

  emitChange() {
    const det = this.getDeterminant();
    const s = this.collapseVal || 0;
    const rank = s >= 1.88 ? 1 : s >= 0.92 ? 2 : 3;
    this.onChange({ det, rank, collapse: s });
  }

  bindEvents() {
    const penGuard = createPenGuard();
    this.canvas.addEventListener('pointerdown', (e) => {
      if (penGuard.shouldIgnore(e)) return;
      this.isDragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (penGuard.shouldIgnore(e)) return;
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.targetRotY += dx * 0.008;
      this.targetRotX = Math.max(-1.3, Math.min(1.3, this.targetRotX + dy * 0.008));
      this.dirty = true;
    });
    const up = () => {
      this.isDragging = false;
    };
    this.canvas.addEventListener('pointerup', up);
    this.canvas.addEventListener('pointercancel', up);
    onStableResize(() => this.resize());
  }

  resize() {
    if (!this.gl) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    const dpr = getWebGLDpr(1.5, 1.3);
    this.canvas.width = Math.floor(rect.width * dpr);
    this.canvas.height = Math.floor(rect.height * dpr);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.dirty = true;
  }

  render(dt) {
    const gl = this.gl;
    if (!gl || !this.prog) return;
    if (this.canvas.width < 10) {
      this.resize();
      if (this.canvas.width < 10) return;
    }

    const alpha = 1 - Math.exp(-9 * dt);
    for (let i = 0; i < 9; i++) {
      this.currM[i] += (this.targetM[i] - this.currM[i]) * alpha;
    }

    // Gentle idle orbital drift so 3D depth is immediately legible
    if (!this.isDragging) {
      this.targetRotY += dt * 0.22;
    }
    this.rotX += (this.targetRotX - this.rotX) * alpha;
    this.rotY += (this.targetRotY - this.rotY) * alpha;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const proj = perspective((38 * Math.PI) / 180, aspect, 0.1, 40);
    const view = translate(0, 0, -5.1);
    const model = mulMat4(rotX(this.rotX), rotY(this.rotY));
    const mvp = mulMat4(proj, mulMat4(view, model));

    gl.useProgram(this.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.enableVertexAttribArray(this.aPos);
    gl.vertexAttribPointer(this.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.colBuf);
    gl.enableVertexAttribArray(this.aColor);
    gl.vertexAttribPointer(this.aColor, 4, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(this.uMVP, false, mvp);
    gl.uniformMatrix3fv(this.uTransform, false, new Float32Array(this.currM));
    gl.drawArrays(gl.LINES, 0, this.count);
  }
}
