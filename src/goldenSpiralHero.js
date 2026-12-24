import { getWebGLDpr, isCompactViewport, onStableResize } from './viewportUtils.js';

/**
 * Golden-Ratio Logarithmic Spiral & Optical Astrolabe (WebGL)
 * Preserved in MATH // GALLERY for future Number Theory / Proportion pavilions.
 * Sculpted obsidian-glass Fibonacci ribbon with International Klein Blue (#002FA7)
 * Fresnel optics, engraved golden-ratio proportion grid, precision graduated
 * astrolabe arcs, inner compass dial, and signature single Crimson (#C42847) meridian.
 */

function createShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('GoldenSpiralHero shader error:', gl.getShaderInfoLog(shader));
    return null;
  }
  return shader;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = createShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = createShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error('GoldenSpiralHero link error:', gl.getProgramInfoLog(prog));
    return null;
  }
  return prog;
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

// 3D Sculpted Golden Logarithmic Spiral centerline
function spiralPoint(u) {
  // u in [0, 1] -> theta in [0.15, 4.35 * PI]
  const theta = 0.15 + u * Math.PI * 4.25;
  const r = 0.13 * Math.exp(0.184 * theta); // grows cleanly to ~1.46
  const x = r * Math.cos(theta);
  const y = r * Math.sin(theta);
  // Graceful sculptural 3D ribbon wave along Z so coils interweave elegantly
  const z = 0.34 * Math.sin(theta * 0.52 - 0.5) * Math.pow(u, 0.72);
  return [x, y, z];
}

// Extrude a beveled architectural glass ribbon along the 3D Golden Spiral
function buildGoldenSpiralRibbon(uSegs = 160) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  // Beveled rectangular ribbon cross-section (8 vertices around closed loop)
  // local coords: (w = ribbon width along binormal, h = glass thickness along normal)
  const profile = [
    [-1.0,  0.65], [-0.82,  1.0], [ 0.82,  1.0], [ 1.0,  0.65],
    [ 1.0, -0.65], [ 0.82, -1.0], [-0.82, -1.0], [-1.0, -0.65],
  ];
  const pCount = profile.length;
  const eps = 0.002;

  for (let i = 0; i <= uSegs; i++) {
    const u = i / uSegs;
    const c = spiralPoint(u);
    const cPrev = spiralPoint(Math.max(0, u - eps));
    const cNext = spiralPoint(Math.min(1, u + eps));
    const T = norm3([cNext[0] - cPrev[0], cNext[1] - cPrev[1], cNext[2] - cPrev[2]]);

    // Sculptural twist along the spiral so the obsidian ribbon catches key light dynamically
    const twist = 0.55 + u * 1.45;
    const ref = [Math.sin(twist) * 0.45, Math.cos(twist) * 0.25, 1.0];
    const B = norm3(cross3(T, ref));
    const N = norm3(cross3(B, T));

    // Taper width smoothly from inner eye to bold outer sweep
    const taper = Math.sin(Math.min(1, u * 6.5) * Math.PI * 0.5) * (1 - 0.14 * Math.pow(u, 4));
    const halfW = (0.045 + 0.175 * Math.pow(u, 0.85)) * taper;
    const halfH = (0.014 + 0.028 * Math.pow(u, 0.7)) * taper;

    for (let j = 0; j <= pCount; j++) {
      const idx = j % pCount;
      const [pw, ph] = profile[idx];
      const vx = c[0] + B[0] * (pw * halfW) + N[0] * (ph * halfH);
      const vy = c[1] + B[1] * (pw * halfW) + N[1] * (ph * halfH);
      const vz = c[2] + B[2] * (pw * halfW) + N[2] * (ph * halfH);

      const nrm = norm3([
        B[0] * (pw / Math.max(0.01, halfW)) + N[0] * (ph / Math.max(0.01, halfH)),
        B[1] * (pw / Math.max(0.01, halfW)) + N[1] * (ph / Math.max(0.01, halfH)),
        B[2] * (pw / Math.max(0.01, halfW)) + N[2] * (ph / Math.max(0.01, halfH)),
      ]);

      positions.push(vx, vy, vz);
      normals.push(nrm[0], nrm[1], nrm[2]);
      uvs.push(u, j / pCount);
    }
  }

  const stride = pCount + 1;
  for (let i = 0; i < uSegs; i++) {
    for (let j = 0; j < pCount; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + j + 1;
      const d = i * stride + j + 1;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  };
}

// Precision Optical Astrolabe Calibration Arcs, Compass Dial & Crimson Meridian
function buildAstrolabeFrame() {
  const verts = [];
  const colors = [];
  const pushLine = (a, b, col) => {
    verts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    colors.push(col[0], col[1], col[2], col[3], col[0], col[1], col[2], col[3]);
  };

  const colInk = [0.08, 0.11, 0.16, 0.36];
  const colInkSoft = [0.08, 0.11, 0.16, 0.2];
  const colKlein = [0.0, 0.184, 0.655, 0.52];
  const colCrimson = [0.77, 0.16, 0.28, 0.85];

  const addArcXY = (R, a0, a1, segs, z, col, tickEvery = 0, tickLen = 0.06) => {
    for (let i = 0; i < segs; i++) {
      const t0 = a0 + (i / segs) * (a1 - a0);
      const t1 = a0 + ((i + 1) / segs) * (a1 - a0);
      pushLine([Math.cos(t0) * R, Math.sin(t0) * R, z], [Math.cos(t1) * R, Math.sin(t1) * R, z], col);
      if (tickEvery > 0 && i % tickEvery === 0) {
        const len = i % (tickEvery * 3) === 0 ? tickLen * 1.7 : tickLen;
        pushLine(
          [Math.cos(t0) * (R - len), Math.sin(t0) * (R - len), z],
          [Math.cos(t0) * R, Math.sin(t0) * R, z],
          col
        );
      }
    }
  };

  // Main outer optical ring + subtle twin depth ring
  addArcXY(1.62, 0, Math.PI * 2, 120, 0.0, colInk, 4, 0.055);
  addArcXY(1.66, 0, Math.PI * 2, 120, -0.04, colInkSoft, 0);

  // Outer vernier calibration arcs (asymmetric Swiss instrument brackets)
  addArcXY(1.86, 0.18, 1.32, 42, 0.02, colKlein, 6, 0.08);
  addArcXY(1.86, Math.PI + 0.18, Math.PI + 1.32, 42, -0.02, colInk, 6, 0.08);

  // Inner fine compass dial ring with dense micro-ticks
  addArcXY(0.64, 0, Math.PI * 2, 72, 0.06, colInk, 2, 0.045);
  addArcXY(0.56, 0, Math.PI * 2, 64, 0.06, colInkSoft, 0);

  // Radial optical crosshairs & 45-degree diagonals
  pushLine([-1.96, 0, 0], [1.96, 0, 0], colInk);
  const d = 1.62 * 0.7071;
  pushLine([-d, -d, 0], [d, d, 0], colInkSoft);
  pushLine([-d, d, 0], [d, -d, 0], colInkSoft);

  // Signature single razor-sharp Architectural Crimson vertical meridian axis
  pushLine([0, -1.98, 0.02], [0, 1.98, 0.02], colCrimson);

  return {
    positions: new Float32Array(verts),
    colors: new Float32Array(colors),
    count: verts.length / 3,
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

function rotZ(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

function translate(x, y, z) {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
}

export class GoldenSpiralHero {
  constructor(canvas) {
    this.canvas = canvas;
    if (!canvas) return;
    this.gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!this.gl) return;

    this.time = 0;
    this.targetRotX = 0.16;
    this.targetRotY = -0.22;
    this.rotX = 0.16;
    this.rotY = -0.22;
    this.scrollTilt = 0;

    this.initPrograms();
    this.initBuffers();
    this.resize();

    this._unsubResize = onStableResize(() => this.resize());
    this._onPointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      this.targetRotY = -0.22 + nx * 0.58;
      this.targetRotX = 0.16 + ny * 0.42;
    };
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
  }

  destroy() {
    this._unsubResize?.();
    if (this._onPointerMove) {
      window.removeEventListener('pointermove', this._onPointerMove);
    }
  }

  initPrograms() {
    const gl = this.gl;

    const ribbonVS = `
      precision highp float;
      attribute vec3 aPos;
      attribute vec3 aNorm;
      attribute vec2 aUv;
      uniform mat4 uMVP;
      uniform mat4 uModel;
      uniform float uTime;

      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        float wave = 1.0 + 0.018 * sin(aUv.x * 12.566 - uTime * 1.1);
        vec3 p = aPos * wave;
        vec4 world = uModel * vec4(p, 1.0);
        vWorldPos = world.xyz;
        vNormal = normalize((uModel * vec4(aNorm, 0.0)).xyz);
        vUv = aUv;
        gl_Position = uMVP * vec4(p, 1.0);
      }
    `;

    const ribbonFS = `
      precision highp float;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      uniform float uTime;

      void main() {
        vec3 N = normalize(gl_FrontFacing ? vNormal : -vNormal);
        vec3 V = normalize(vec3(0.0, 0.0, 5.1) - vWorldPos);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.25);

        // Smoked Obsidian Glass + International Klein Blue rim + Ice-Silver reflections
        vec3 obsidian = vec3(0.045, 0.062, 0.115);
        vec3 deepSlate = vec3(0.11, 0.15, 0.24);
        vec3 kleinBlue = vec3(0.0, 0.184, 0.655);
        vec3 cobalt = vec3(0.145, 0.345, 1.0);
        vec3 icePrism = vec3(0.88, 0.95, 1.0);

        // Engraved golden-ratio proportion cross-lines along the ribbon
        float uGrid = 1.0 - smoothstep(0.0, 0.055, abs(fract(vUv.x * 26.0) - 0.5));
        float vEdge = 1.0 - smoothstep(0.0, 0.09, abs(fract(vUv.y * 4.0) - 0.5));
        float engraving = max(uGrid * 0.45, vEdge * 0.68);

        // Studio architectural key lights
        vec3 L1 = normalize(vec3(1.6, 2.1, 2.5));
        vec3 L2 = normalize(vec3(-1.8, -1.2, 1.8));
        vec3 H1 = normalize(L1 + V);
        vec3 H2 = normalize(L2 + V);
        float diff1 = max(dot(N, L1), 0.0);
        float spec1 = pow(max(dot(N, H1), 0.0), 68.0);
        float spec2 = pow(max(dot(N, H2), 0.0), 32.0);

        vec3 col = mix(obsidian, deepSlate, diff1 * 0.72);
        col = mix(col, kleinBlue, smoothstep(0.18, 0.85, 1.0 - ndotv) * 0.82);
        col += cobalt * fresnel * 0.85;
        col += icePrism * (spec1 * 0.85 + spec2 * 0.32 + pow(fresnel, 3.6) * 0.55);
        col += vec3(0.58, 0.8, 1.0) * engraving * (0.14 + 0.24 * fresnel);

        float alpha = clamp(0.88 + fresnel * 0.12, 0.0, 0.99);
        gl_FragColor = vec4(col, alpha);
      }
    `;

    const lineVS = `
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

    const lineFS = `
      precision highp float;
      varying vec4 vColor;
      void main() {
        gl_FragColor = vColor;
      }
    `;

    this.ribbonProg = createProgram(gl, ribbonVS, ribbonFS);
    this.lineProg = createProgram(gl, lineVS, lineFS);
  }

  initBuffers() {
    const gl = this.gl;
    const ribbon = buildGoldenSpiralRibbon(isCompactViewport() ? 110 : 168);
    this.ribbonCount = ribbon.indices.length;

    this.posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, ribbon.positions, gl.STATIC_DRAW);

    this.normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, ribbon.normals, gl.STATIC_DRAW);

    this.uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, ribbon.uvs, gl.STATIC_DRAW);

    this.idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ribbon.indices, gl.STATIC_DRAW);

    const frame = buildAstrolabeFrame();
    this.lineCount = frame.count;

    this.linePosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.linePosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, frame.positions, gl.STATIC_DRAW);

    this.lineColBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, frame.colors, gl.STATIC_DRAW);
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
    this.rotX += (this.targetRotX + this.scrollTilt * 0.35 - this.rotX) * alpha;
    this.rotY += (this.targetRotY - this.rotY) * alpha;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const proj = perspective((38 * Math.PI) / 180, aspect, 0.1, 40);
    const view = translate(0, 0, -5.15);

    // 1. Draw Sculpted 3D Golden Spiral Ribbon (gentle slow optical rotation)
    const spiralModel = mulMat4(
      rotX(this.rotX + Math.sin(this.time * 0.35) * 0.08),
      mulMat4(rotY(this.rotY + Math.cos(this.time * 0.28) * 0.18), rotZ(-this.time * 0.14))
    );
    const spiralMVP = mulMat4(proj, mulMat4(view, spiralModel));

    gl.useProgram(this.ribbonProg);
    const posLoc = gl.getAttribLocation(this.ribbonProg, 'aPos');
    const normLoc = gl.getAttribLocation(this.ribbonProg, 'aNorm');
    const uvLoc = gl.getAttribLocation(this.ribbonProg, 'aUv');

    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.normBuf);
    gl.enableVertexAttribArray(normLoc);
    gl.vertexAttribPointer(normLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuf);
    gl.enableVertexAttribArray(uvLoc);
    gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.ribbonProg, 'uMVP'), false, spiralMVP);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.ribbonProg, 'uModel'), false, spiralModel);
    gl.uniform1f(gl.getUniformLocation(this.ribbonProg, 'uTime'), this.time);
    gl.drawElements(gl.TRIANGLES, this.ribbonCount, gl.UNSIGNED_SHORT, 0);

    // 2. Draw Precision Astrolabe Dial & Crimson Meridian (counter-drift)
    const frameModel = mulMat4(rotX(this.rotX * 0.82), rotY(this.rotY * 0.85));
    const frameMVP = mulMat4(proj, mulMat4(view, frameModel));

    gl.useProgram(this.lineProg);
    const lPosLoc = gl.getAttribLocation(this.lineProg, 'aPos');
    const lColLoc = gl.getAttribLocation(this.lineProg, 'aColor');

    gl.bindBuffer(gl.ARRAY_BUFFER, this.linePosBuf);
    gl.enableVertexAttribArray(lPosLoc);
    gl.vertexAttribPointer(lPosLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineColBuf);
    gl.enableVertexAttribArray(lColLoc);
    gl.vertexAttribPointer(lColLoc, 4, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uMVP'), false, frameMVP);
    gl.drawArrays(gl.LINES, 0, this.lineCount);
  }
}
