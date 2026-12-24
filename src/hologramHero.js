import { getWebGLDpr, isCompactViewport, onStableResize } from './viewportUtils.js';

/**
 * Solemn WebGL Holographic 3D Mathematical Sculpture (Hero Centerpiece)
 * Renders an Eigen-Harmonic Geodesic Polyhedron with disciplined Fresnel iridescence
 * (Obsidian Core + International Klein Blue #002FA7 + Ice-Silver Prism Dispersion),
 * surrounded by a precision wireframe lattice, orbital calibration rings, and 3D basis axes.
 */

function createShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('Shader compile error:', gl.getShaderInfoLog(shader));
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
    console.error('Program link error:', gl.getProgramInfoLog(prog));
    return null;
  }
  return prog;
}

// Build high-density sphere mesh for harmonic eigen-sculpture
function buildSphereMesh(latBands = 64, lonBands = 64) {
  const positions = [];
  const indices = [];

  for (let lat = 0; lat <= latBands; lat++) {
    const theta = (lat * Math.PI) / latBands;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    for (let lon = 0; lon <= lonBands; lon++) {
      const phi = (lon * 2 * Math.PI) / lonBands;
      const x = Math.cos(phi) * sinT;
      const y = cosT;
      const z = Math.sin(phi) * sinT;
      positions.push(x, y, z);
    }
  }

  for (let lat = 0; lat < latBands; lat++) {
    for (let lon = 0; lon < lonBands; lon++) {
      const first = lat * (lonBands + 1) + lon;
      const second = first + lonBands + 1;
      indices.push(first, second, first + 1);
      indices.push(second, second + 1, first + 1);
    }
  }

  return {
    positions: new Float32Array(positions),
    indices: new Uint16Array(indices),
  };
}

// Build precision geodesic wireframe + 3D basis axes + calibration rings
function buildArchitectureLines() {
  const verts = [];
  const colors = [];

  const pushLine = (a, b, col) => {
    verts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    colors.push(col[0], col[1], col[2], col[3], col[0], col[1], col[2], col[3]);
  };

  // 1. Outer octahedron / icosahedral mathematical cage (radius 1.48)
  const R = 1.52;
  const ringSegs = 96;
  const ringColors = [
    [0.0, 0.184, 0.655, 0.55], // Klein Blue
    [0.04, 0.06, 0.1, 0.25],   // Obsidian hairline
    [0.145, 0.345, 1.0, 0.42], // Luminous Sapphire
  ];

  // Three orthogonal orbital rings
  for (let i = 0; i < ringSegs; i++) {
    const a0 = (i / ringSegs) * Math.PI * 2;
    const a1 = ((i + 1) / ringSegs) * Math.PI * 2;
    const c0 = Math.cos(a0) * R, s0 = Math.sin(a0) * R;
    const c1 = Math.cos(a1) * R, s1 = Math.sin(a1) * R;

    // XY ring
    pushLine([c0, s0, 0], [c1, s1, 0], ringColors[0]);
    // XZ tilted ring
    pushLine([c0 * 0.96, s0 * 0.25, s0 * 0.93], [c1 * 0.96, s1 * 0.25, s1 * 0.93], ringColors[1]);
    // YZ ring
    pushLine([0, c0 * 1.12, s0 * 1.12], [0, c1 * 1.12, s1 * 1.12], ringColors[2]);
  }

  // 2. Rigorous 3D Basis Axes (e1, e2, e3) extending through sculpture
  const L = 1.85;
  pushLine([-L, 0, 0], [L, 0, 0], [0.0, 0.184, 0.655, 0.85]); // e1 Klein Blue
  pushLine([0, -L, 0], [0, L, 0], [0.77, 0.16, 0.28, 0.65]);  // e2 Crimson
  pushLine([0, 0, -L], [0, 0, L], [0.08, 0.1, 0.16, 0.45]);   // e3 Ink

  // 3. Nested wireframe cube / hypercube projection lattice
  const s = 1.08;
  const corners = [
    [-s, -s, -s], [s, -s, -s], [s, s, -s], [-s, s, -s],
    [-s, -s, s],  [s, -s, s],  [s, s, s],  [-s, s, s],
  ];
  const edges = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const cubeCol = [0.0, 0.184, 0.655, 0.26];
  for (const [i, j] of edges) {
    pushLine(corners[i], corners[j], cubeCol);
  }

  return {
    positions: new Float32Array(verts),
    colors: new Float32Array(colors),
    count: verts.length / 3,
  };
}

// Minimal 4x4 matrix math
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

export class HologramHero {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!this.gl) return;

    this.time = 0;
    this.targetRotX = 0.28;
    this.targetRotY = 0.4;
    this.rotX = 0.28;
    this.rotY = 0.4;
    this.scrollTilt = 0;

    this.initPrograms();
    this.initBuffers();
    this.resize();

    onStableResize(() => this.resize());
    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'touch') return;
        const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
        this.targetRotY = nx * 0.72;
        this.targetRotX = 0.24 + ny * 0.48;
      },
      { passive: true }
    );
  }

  initPrograms() {
    const gl = this.gl;

    // Holographic Eigen-Harmonic Sculpture Shaders
    const holoVS = `
      precision highp float;
      attribute vec3 aPos;
      uniform mat4 uMVP;
      uniform mat4 uModel;
      uniform float uTime;

      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vHarmonic;

      // Smooth spherical harmonic displacement for rigorous mathematical waves
      float harmonicDisp(vec3 p, float t) {
        float h1 = sin(3.0 * p.x + t * 1.1) * cos(3.0 * p.y - t * 0.75) * sin(3.0 * p.z + t * 0.55);
        float h2 = cos(5.0 * p.y + t * 0.9) * sin(4.0 * p.x - t * 0.65) * 0.38;
        return 1.0 + 0.18 * h1 + 0.08 * h2;
      }

      void main() {
        vec3 nDir = normalize(aPos);
        float r = harmonicDisp(nDir, uTime);
        vec3 displaced = nDir * r;

        // Finite-difference normal on tangent frame for crisp Fresnel reflections
        vec3 up = abs(nDir.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 t1 = normalize(cross(up, nDir));
        vec3 t2 = cross(nDir, t1);
        float eps = 0.015;
        vec3 p1 = normalize(nDir + t1 * eps);
        vec3 p2 = normalize(nDir + t2 * eps);
        vec3 d1 = p1 * harmonicDisp(p1, uTime) - displaced;
        vec3 d2 = p2 * harmonicDisp(p2, uTime) - displaced;
        vec3 calcN = normalize(cross(d1, d2));
        if (dot(calcN, nDir) < 0.0) calcN = -calcN;

        vNormal = normalize((uModel * vec4(calcN, 0.0)).xyz);
        vWorldPos = (uModel * vec4(displaced, 1.0)).xyz;
        vHarmonic = r;

        gl_Position = uMVP * vec4(displaced, 1.0);
      }
    `;

    const holoFS = `
      precision highp float;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vHarmonic;
      uniform float uTime;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vec3(0.0, 0.0, 4.4) - vWorldPos);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.35);

        // Disciplined museum-grade holographic palette:
        // Deep Obsidian-Sapphire Core + International Klein Blue + Icy Spectral Edge
        vec3 coreColor = vec3(0.035, 0.055, 0.125);
        vec3 kleinBlue = vec3(0.0, 0.184, 0.655);
        vec3 electricCobalt = vec3(0.16, 0.42, 1.0);
        vec3 icePrism = vec3(0.84, 0.93, 1.0);
        vec3 spectralCyan = vec3(0.32, 0.86, 0.98);

        // Thin-film interference phase strictly driven by viewing angle & harmonic elevation
        float phase = (1.0 - ndotv) * 4.8 + vHarmonic * 5.2 - uTime * 0.45;
        float iridWave = 0.5 + 0.5 * sin(phase);
        vec3 iridTint = mix(electricCobalt, spectralCyan, iridWave * 0.65);

        // Subtle engraved mathematical latitude contours on the holographic surface
        float contour = abs(fract(vWorldPos.y * 9.0 + vHarmonic * 2.5) - 0.5);
        float contourLine = 1.0 - smoothstep(0.0, 0.065, contour);

        // Specular architectural key light
        vec3 L = normalize(vec3(1.2, 1.8, 2.4));
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 48.0);

        vec3 col = mix(coreColor, kleinBlue, smoothstep(0.05, 0.72, 1.0 - ndotv));
        col += iridTint * fresnel * 0.95;
        col += icePrism * pow(fresnel, 3.6) * 0.85;
        col += icePrism * spec * 0.62;
        col += vec3(0.45, 0.74, 1.0) * contourLine * (0.14 + 0.28 * fresnel);

        // Translucent solemn glass-hologram alpha
        float alpha = clamp(0.76 + fresnel * 0.24 + contourLine * 0.12, 0.0, 0.98);
        gl_FragColor = vec4(col, alpha);
      }
    `;

    this.holoProg = createProgram(gl, holoVS, holoFS);

    // Crisp Line Architecture Shaders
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

    this.lineProg = createProgram(gl, lineVS, lineFS);
  }

  initBuffers() {
    const gl = this.gl;
    const segs = isCompactViewport() ? 32 : 44;
    const sphere = buildSphereMesh(segs, segs);
    this.sphereCount = sphere.indices.length;

    this.spherePosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.spherePosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, sphere.positions, gl.STATIC_DRAW);

    this.sphereIdxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.sphereIdxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sphere.indices, gl.STATIC_DRAW);

    const lines = buildArchitectureLines();
    this.lineCount = lines.count;

    this.linePosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.linePosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, lines.positions, gl.STATIC_DRAW);

    this.lineColBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, lines.colors, gl.STATIC_DRAW);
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
    if (!gl || !this.holoProg || !this.lineProg) return;

    this.time += dt;
    const alpha = 1 - Math.exp(-5.5 * dt);
    this.rotX += (this.targetRotX + this.scrollTilt * 0.45 - this.rotX) * alpha;
    this.rotY += (this.targetRotY - this.rotY) * alpha;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const proj = perspective((38 * Math.PI) / 180, aspect, 0.1, 40);
    const view = translate(0, 0, -4.55);

    const spinY = rotY(this.time * 0.24 + this.rotY);
    const spinX = rotX(this.rotX);
    const model = mulMat4(spinX, spinY);
    const mvp = mulMat4(proj, mulMat4(view, model));

    // 1. Draw Holographic Sculpture
    gl.useProgram(this.holoProg);
    const posLoc = gl.getAttribLocation(this.holoProg, 'aPos');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.spherePosBuf);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.sphereIdxBuf);

    gl.uniformMatrix4fv(gl.getUniformLocation(this.holoProg, 'uMVP'), false, mvp);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.holoProg, 'uModel'), false, model);
    gl.uniform1f(gl.getUniformLocation(this.holoProg, 'uTime'), this.time);

    gl.drawElements(gl.TRIANGLES, this.sphereCount, gl.UNSIGNED_SHORT, 0);

    // 2. Draw Outer Precision Geometric Architecture (slower counter-drift)
    const cageModel = mulMat4(rotX(this.rotX * 0.85), rotY(-this.time * 0.11 + this.rotY * 0.8));
    const cageMVP = mulMat4(proj, mulMat4(view, cageModel));

    gl.useProgram(this.lineProg);
    const lPosLoc = gl.getAttribLocation(this.lineProg, 'aPos');
    const lColLoc = gl.getAttribLocation(this.lineProg, 'aColor');

    gl.bindBuffer(gl.ARRAY_BUFFER, this.linePosBuf);
    gl.enableVertexAttribArray(lPosLoc);
    gl.vertexAttribPointer(lPosLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineColBuf);
    gl.enableVertexAttribArray(lColLoc);
    gl.vertexAttribPointer(lColLoc, 4, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uMVP'), false, cageMVP);
    gl.drawArrays(gl.LINES, 0, this.lineCount);
  }
}
