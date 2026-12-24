import { getWebGLDpr, isCompactViewport, onStableResize } from './viewportUtils.js';

/**
 * Lorenz Strange Attractor (Chaos Theory Butterfly Ribbon, WebGL)
 * Preserved in MATH // GALLERY for future Dynamical Systems / Chaos pavilions.
 * Integrates the exact 3D Lorenz differential system via RK4 and extrudes the
 * chaotic orbit into a luminous Obsidian-to-Klein-Blue sculptural glass ribbon
 * with live glowing phase-space pulses orbiting between both butterfly lobes.
 */

function createShader(gl, type, source) {
  const s = gl.createShader(type);
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return null;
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

function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function buildLorenzRibbon(steps = 1600) {
  const sigma = 10, rho = 28, beta = 8 / 3;
  const deriv = (x, y, z) => [sigma * (y - x), x * (rho - z) - y, x * y - beta * z];

  let x = 0.1, y = 0, z = 0;
  const h = 0.0085;
  // Burn-in onto attractor manifold
  for (let i = 0; i < 400; i++) {
    const [k1x, k1y, k1z] = deriv(x, y, z);
    const [k2x, k2y, k2z] = deriv(x + 0.5 * h * k1x, y + 0.5 * h * k1y, z + 0.5 * h * k1z);
    const [k3x, k3y, k3z] = deriv(x + 0.5 * h * k2x, y + 0.5 * h * k2y, z + 0.5 * h * k2z);
    const [k4x, k4y, k4z] = deriv(x + h * k3x, y + h * k3y, z + h * k3z);
    x += (h / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
    y += (h / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
    z += (h / 6) * (k1z + 2 * k2z + 2 * k3z + k4z);
  }

  const pts = [];
  for (let i = 0; i <= steps; i++) {
    // Center around (0, 0, 0) and scale cleanly into [-1.5, 1.5]
    pts.push([x * 0.072, (z - 25.5) * 0.068, y * 0.068]);
    const [k1x, k1y, k1z] = deriv(x, y, z);
    const [k2x, k2y, k2z] = deriv(x + 0.5 * h * k1x, y + 0.5 * h * k1y, z + 0.5 * h * k1z);
    const [k3x, k3y, k3z] = deriv(x + 0.5 * h * k2x, y + 0.5 * h * k2y, z + 0.5 * h * k2z);
    const [k4x, k4y, k4z] = deriv(x + h * k3x, y + h * k3y, z + h * k3z);
    x += (h / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
    y += (h / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
    z += (h / 6) * (k1z + 2 * k2z + 2 * k3z + k4z);
  }

  // Extrude slender architectural ribbon strip along the trajectory
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const halfW = 0.026;

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(pts.length - 1, i + 1)];
    const T = norm3([pNext[0] - pPrev[0], pNext[1] - pPrev[1], pNext[2] - pPrev[2]]);
    const ref = Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const B = norm3(cross3(T, ref));
    const N = norm3(cross3(B, T));
    const u = i / (pts.length - 1);

    positions.push(
      p[0] - B[0] * halfW, p[1] - B[1] * halfW, p[2] - B[2] * halfW,
      p[0] + B[0] * halfW, p[1] + B[1] * halfW, p[2] + B[2] * halfW
    );
    normals.push(...N, ...N);
    uvs.push(u, 0, u, 1);
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2 + 1;
    const d = (i + 1) * 2;
    indices.push(a, b, d, b, c, d);
  }

  // Subtle 3D phase-space axes & equilibrium markers
  const axesPos = new Float32Array([
    -1.95, 0, 0,  1.95, 0, 0,
     0, -1.7, 0,  0,  1.7, 0,
     0, 0, -1.8,  0,  0, 1.8,
  ]);
  const axesCol = new Float32Array([
    0.0, 0.184, 0.655, 0.34,  0.0, 0.184, 0.655, 0.34,
    0.77, 0.16, 0.28, 0.38,   0.77, 0.16, 0.28, 0.38,
    0.06, 0.08, 0.12, 0.18,   0.06, 0.08, 0.12, 0.18,
  ]);

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
    axesPos,
    axesCol,
  };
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

export class LorenzHero {
  constructor(canvas) {
    this.canvas = canvas;
    if (!canvas) return;
    this.gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!this.gl) return;

    this.time = 0;
    this.targetRotX = 0.28;
    this.targetRotY = 0.35;
    this.rotX = 0.28;
    this.rotY = 0.35;
    this.scrollTilt = 0;

    this.initPrograms();
    this.initBuffers();
    this.resize();

    this._unsubResize = onStableResize(() => this.resize());
    this._onPointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      this.targetRotY = 0.35 + nx * 0.72;
      this.targetRotX = 0.28 + ny * 0.44;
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
      attribute vec3 aNorm;
      attribute vec2 aUv;
      uniform mat4 uMVP;
      uniform mat4 uModel;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vec4 w = uModel * vec4(aPos, 1.0);
        vWorldPos = w.xyz;
        vNormal = normalize((uModel * vec4(aNorm, 0.0)).xyz);
        vUv = aUv;
        gl_Position = uMVP * vec4(aPos, 1.0);
      }
    `;
    const fs = `
      precision highp float;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vec3 N = normalize(gl_FrontFacing ? vNormal : -vNormal);
        vec3 V = normalize(vec3(0.0, 0.0, 5.1) - vWorldPos);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);

        // Flowing luminous phase packets traveling endlessly along the Lorenz orbit
        float p1 = pow(max(0.0, 1.0 - abs(fract(vUv.x * 4.0 - uTime * 0.22) - 0.5) * 9.0), 2.2);
        float p2 = pow(max(0.0, 1.0 - abs(fract(vUv.x * 2.0 - uTime * 0.14 + 0.35) - 0.5) * 14.0), 2.4);
        float pulse = max(p1, p2);

        vec3 obsidian = vec3(0.04, 0.058, 0.11);
        vec3 kleinBlue = vec3(0.0, 0.184, 0.655);
        vec3 cobalt = vec3(0.16, 0.42, 1.0);
        vec3 iceWhite = vec3(0.92, 0.96, 1.0);

        // Edge highlight along ribbon border
        float edge = smoothstep(0.32, 0.5, abs(vUv.y - 0.5));
        float lobeTint = smoothstep(-1.1, 1.1, vWorldPos.x);

        vec3 col = mix(obsidian, kleinBlue, 0.35 + 0.55 * lobeTint);
        col += cobalt * (edge * 0.55 + (1.0 - ndotv) * 0.35);
        col += mix(cobalt, iceWhite, 0.72) * pulse * 1.15;

        float alpha = clamp(0.76 + edge * 0.16 + pulse * 0.22, 0.0, 0.98);
        gl_FragColor = vec4(col, alpha);
      }
    `;
    const lineVS = `
      precision highp float;
      attribute vec3 aPos;
      attribute vec4 aColor;
      uniform mat4 uMVP;
      varying vec4 vColor;
      void main() { vColor = aColor; gl_Position = uMVP * vec4(aPos, 1.0); }
    `;
    const lineFS = `
      precision highp float;
      varying vec4 vColor;
      void main() { gl_FragColor = vColor; }
    `;
    this.ribbonProg = createProgram(gl, vs, fs);
    this.lineProg = createProgram(gl, lineVS, lineFS);
  }

  initBuffers() {
    const gl = this.gl;
    const data = buildLorenzRibbon(isCompactViewport() ? 1150 : 1750);
    this.idxCount = data.indices.length;

    this.posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data.positions, gl.STATIC_DRAW);

    this.normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data.normals, gl.STATIC_DRAW);

    this.uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data.uvs, gl.STATIC_DRAW);

    this.idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.STATIC_DRAW);

    this.axPosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.axPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data.axesPos, gl.STATIC_DRAW);

    this.axColBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.axColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data.axesCol, gl.STATIC_DRAW);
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

  render(dt) {
    const gl = this.gl;
    if (!gl || !this.ribbonProg || !this.lineProg) return;

    this.time += dt;
    const alpha = 1 - Math.exp(-5.5 * dt);
    this.rotX += (this.targetRotX + this.scrollTilt * 0.36 - this.rotX) * alpha;
    this.rotY += (this.targetRotY - this.rotY) * alpha;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const proj = perspective((38 * Math.PI) / 180, aspect, 0.1, 40);
    const view = translate(0, 0, -5.1);
    const model = mulMat4(rotX(this.rotX), rotY(this.time * 0.2 + this.rotY));
    const mvp = mulMat4(proj, mulMat4(view, model));

    // 1. Axes
    gl.useProgram(this.lineProg);
    const lPos = gl.getAttribLocation(this.lineProg, 'aPos');
    const lCol = gl.getAttribLocation(this.lineProg, 'aColor');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.axPosBuf);
    gl.enableVertexAttribArray(lPos);
    gl.vertexAttribPointer(lPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.axColBuf);
    gl.enableVertexAttribArray(lCol);
    gl.vertexAttribPointer(lCol, 4, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uMVP'), false, mvp);
    gl.drawArrays(gl.LINES, 0, 6);

    // 2. Lorenz Attractor Ribbon
    gl.useProgram(this.ribbonProg);
    const pLoc = gl.getAttribLocation(this.ribbonProg, 'aPos');
    const nLoc = gl.getAttribLocation(this.ribbonProg, 'aNorm');
    const uLoc = gl.getAttribLocation(this.ribbonProg, 'aUv');

    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.enableVertexAttribArray(pLoc);
    gl.vertexAttribPointer(pLoc, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.normBuf);
    gl.enableVertexAttribArray(nLoc);
    gl.vertexAttribPointer(nLoc, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuf);
    gl.enableVertexAttribArray(uLoc);
    gl.vertexAttribPointer(uLoc, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf);

    gl.uniformMatrix4fv(gl.getUniformLocation(this.ribbonProg, 'uMVP'), false, mvp);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.ribbonProg, 'uModel'), false, model);
    gl.uniform1f(gl.getUniformLocation(this.ribbonProg, 'uTime'), this.time);
    gl.drawElements(gl.TRIANGLES, this.idxCount, gl.UNSIGNED_SHORT, 0);
  }
}
