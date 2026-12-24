import { getWebGLDpr, onStableResize } from './viewportUtils.js';

/**
 * 4D Tesseract (Hypercube) Real-Time Stereographic Projection (WebGL)
 * Exclusive centerpiece for the MATH // GALLERY Curatorial Lobby.
 * Performs true 4D rotations in XW and ZW planes, projecting all 16 vertices,
 * translucent smoked-obsidian / Klein-Blue square cells, and 32 razor-sharp
 * cobalt & obsidian 4D projection beams into 3D gallery space.
 */

function createShader(gl, type, source) {
  const s = gl.createShader(type);
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.error('HubHero Tesseract shader error:', gl.getShaderInfoLog(s));
    return null;
  }
  return s;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = createShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = createShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const p = gl.createProgram();
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  return p;
}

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

// 16 vertices of the 4D hypercube [-1, 1]^4
const VERTS_4D = [];
for (let i = 0; i < 16; i++) {
  VERTS_4D.push([
    i & 1 ? 1 : -1,
    i & 2 ? 1 : -1,
    i & 4 ? 1 : -1,
    i & 8 ? 1 : -1,
  ]);
}

// 32 edges (vertices differing in exactly 1 bit)
const EDGES_4D = [];
for (let i = 0; i < 16; i++) {
  for (let bit = 0; bit < 4; bit++) {
    const j = i ^ (1 << bit);
    if (i < j) EDGES_4D.push([i, j, bit]);
  }
}

// 12 primary cube faces (6 on w=-1 inner cell + 6 on w=+1 outer cell)
const CELL_FACES = [];
for (const wBit of [0, 8]) {
  const quad = (a, b, c, d) => CELL_FACES.push([wBit | a, wBit | b, wBit | c, wBit | d, wBit === 0 ? 1 : 0]);
  quad(0, 1, 3, 2);
  quad(4, 5, 7, 6);
  quad(0, 1, 5, 4);
  quad(2, 3, 7, 6);
  quad(0, 2, 6, 4);
  quad(1, 3, 7, 5);
}

export class HubHero {
  constructor(canvas) {
    this.canvas = canvas;
    if (!canvas) return;
    this.gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!this.gl) return;

    this.time = 0;
    this.targetRotX = 0.34;
    this.targetRotY = 0.56;
    this.rotX = 0.34;
    this.rotY = 0.56;
    this.scrollTilt = 0;

    this.initPrograms();
    this.initBuffers();
    this.resize();

    this._unsubResize = onStableResize(() => this.resize());
    this._onPointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      this.targetRotY = 0.56 + nx * 0.65;
      this.targetRotX = 0.34 + ny * 0.45;
    };
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
  }

  destroy() {
    this._unsubResize?.();
    window.removeEventListener('pointermove', this._onPointerMove);
  }

  initPrograms() {
    const gl = this.gl;
    const vs = `
      precision highp float;
      attribute vec3 aPos;
      attribute vec4 aColor;
      uniform mat4 uMVP;
      varying vec4 vColor;
      void main() {
        vColor = aColor;
        gl_Position = uMVP * vec4(aPos, 1.0);
      }
    `;
    const fs = `
      precision highp float;
      varying vec4 vColor;
      void main() {
        gl_FragColor = vColor;
      }
    `;
    this.prog = createProgram(gl, vs, fs);
  }

  initBuffers() {
    const gl = this.gl;
    this.triPos = new Float32Array(CELL_FACES.length * 6 * 3);
    this.triCol = new Float32Array(CELL_FACES.length * 6 * 4);
    this.linePos = new Float32Array((EDGES_4D.length + 3) * 2 * 3);
    this.lineCol = new Float32Array((EDGES_4D.length + 3) * 2 * 4);

    this.triPosBuf = gl.createBuffer();
    this.triColBuf = gl.createBuffer();
    this.linePosBuf = gl.createBuffer();
    this.lineColBuf = gl.createBuffer();
  }

  resize() {
    if (!this.gl) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = getWebGLDpr(1.5, 1.3);
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  setScrollProgress(scrollY) {
    this.scrollTilt = Math.min(1.4, scrollY / Math.max(1, window.innerHeight));
  }

  project4D() {
    // True 4D rotation in XW and ZW planes (gentle hypnotic breathing)
    const aXW = this.time * 0.42;
    const aZW = Math.sin(this.time * 0.31) * 0.48;
    const cXW = Math.cos(aXW), sXW = Math.sin(aXW);
    const cZW = Math.cos(aZW), sZW = Math.sin(aZW);

    const pts3 = new Array(16);
    const ws = new Array(16);
    for (let i = 0; i < 16; i++) {
      let [x, y, z, w] = VERTS_4D[i];
      // Rotate XW
      const x1 = x * cXW - w * sXW;
      const w1 = x * sXW + w * cXW;
      // Rotate ZW
      const z2 = z * cZW - w1 * sZW;
      const w2 = z * sZW + w1 * cZW;

      const dist4 = 3.05;
      const scale = 1.68 / (dist4 - w2);
      pts3[i] = [x1 * scale, y * scale, z2 * scale];
      ws[i] = w2;
    }
    return { pts3, ws };
  }

  render(dt) {
    const gl = this.gl;
    if (!gl || !this.prog) return;

    this.time += dt;
    const alpha = 1 - Math.exp(-5.5 * dt);
    this.rotX += (this.targetRotX + this.scrollTilt * 0.38 - this.rotX) * alpha;
    this.rotY += (this.targetRotY - this.rotY) * alpha;

    const { pts3, ws } = this.project4D();

    // Populate translucent obsidian & Klein Blue cell faces
    let tp = 0, tc = 0;
    const pushTri = (a, b, c, col) => {
      this.triPos[tp++] = a[0]; this.triPos[tp++] = a[1]; this.triPos[tp++] = a[2];
      this.triPos[tp++] = b[0]; this.triPos[tp++] = b[1]; this.triPos[tp++] = b[2];
      this.triPos[tp++] = c[0]; this.triPos[tp++] = c[1]; this.triPos[tp++] = c[2];
      for (let k = 0; k < 3; k++) {
        this.triCol[tc++] = col[0]; this.triCol[tc++] = col[1];
        this.triCol[tc++] = col[2]; this.triCol[tc++] = col[3];
      }
    };

    for (const [i0, i1, i2, i3] of CELL_FACES) {
      const avgW = (ws[i0] + ws[i1] + ws[i2] + ws[i3]) * 0.25;
      // Deeper w-depth = luminous International Klein Blue core; outer w = smoked obsidian glass
      const innerMix = Math.max(0, Math.min(1, (0.6 - avgW) * 0.72));
      const col = [
        0.045 * (1 - innerMix) + 0.02 * innerMix,
        0.065 * (1 - innerMix) + 0.22 * innerMix,
        0.115 * (1 - innerMix) + 0.76 * innerMix,
        0.22 + innerMix * 0.34,
      ];
      pushTri(pts3[i0], pts3[i1], pts3[i2], col);
      pushTri(pts3[i0], pts3[i2], pts3[i3], col);
    }

    // Populate 32 4D edges + 3 subtle coordinate axes
    let lp = 0, lc = 0;
    const pushLine = (a, b, col) => {
      this.linePos[lp++] = a[0]; this.linePos[lp++] = a[1]; this.linePos[lp++] = a[2];
      this.linePos[lp++] = b[0]; this.linePos[lp++] = b[1]; this.linePos[lp++] = b[2];
      for (let k = 0; k < 2; k++) {
        this.lineCol[lc++] = col[0]; this.lineCol[lc++] = col[1];
        this.lineCol[lc++] = col[2]; this.lineCol[lc++] = col[3];
      }
    };

    for (const [i, j, bit] of EDGES_4D) {
      const avgW = (ws[i] + ws[j]) * 0.5;
      const is4DStrut = bit === 3;
      const col = is4DStrut
        ? [0.06, 0.28, 0.92, 0.88]
        : avgW < 0
          ? [0.14, 0.38, 1.0, 0.92]
          : [0.06, 0.09, 0.14, 0.85];
      pushLine(pts3[i], pts3[j], col);
    }

    const ax = 1.95;
    pushLine([-ax, 0, 0], [ax, 0, 0], [0.0, 0.184, 0.655, 0.22]);
    pushLine([0, -ax, 0], [0, ax, 0], [0.06, 0.08, 0.12, 0.16]);
    pushLine([0, 0, -ax], [0, 0, ax], [0.06, 0.08, 0.12, 0.14]);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const proj = perspective((38 * Math.PI) / 180, aspect, 0.1, 40);
    const view = translate(0, 0, -5.0);
    const model = mulMat4(rotX(this.rotX), rotY(this.time * 0.18 + this.rotY));
    const mvp = mulMat4(proj, mulMat4(view, model));

    gl.useProgram(this.prog);
    const posLoc = gl.getAttribLocation(this.prog, 'aPos');
    const colLoc = gl.getAttribLocation(this.prog, 'aColor');
    gl.uniformMatrix4fv(gl.getUniformLocation(this.prog, 'uMVP'), false, mvp);

    // 1. Draw translucent 4D cell planes (depthMask false so inner Klein cube shines cleanly through)
    gl.depthMask(false);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.triPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.triPos, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.triColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.triCol, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(colLoc);
    gl.vertexAttribPointer(colLoc, 4, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, tp / 3);

    // 2. Draw razor-sharp 4D struts & edges
    gl.depthMask(true);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.linePosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.linePos, gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.lineCol, gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(colLoc, 4, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.LINES, 0, lp / 3);
  }
}
