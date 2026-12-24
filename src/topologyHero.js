import { getWebGLDpr, isCompactViewport, onStableResize } from './viewportUtils.js';

/**
 * Solemn WebGL 3D Mathematical Astrolabe & (2, 3) Trefoil Torus Knot Sculpture
 * Exclusive centerpiece for the MATH // GALLERY Curatorial Lobby.
 * Visually distinct from VOL. 01 (Harmonic Polyhedron) and VOL. 03 (Differential Manifold):
 * weaves topology (trefoil knot), geometry (armillary gimbal rings), and calculus (parametric curvature)
 * in disciplined Obsidian + International Klein Blue (#002FA7) + Ice-Silver Prism optics.
 */

function createShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('HubHero shader error:', gl.getShaderInfoLog(shader));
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
    console.error('HubHero link error:', gl.getProgramInfoLog(prog));
    return null;
  }
  return prog;
}

// Parametric (p=2, q=3) Trefoil Torus Knot center point
function knotPoint(t) {
  const p = 2;
  const q = 3;
  const R = 0.86;
  const r = 0.34;
  const cosQt = Math.cos(q * t);
  const sinQt = Math.sin(q * t);
  const cosPt = Math.cos(p * t);
  const sinPt = Math.sin(p * t);
  const rad = R + r * cosQt;
  return [rad * cosPt, r * sinQt * 1.18, rad * sinPt];
}

function normalize3(v) {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

// Build smooth closed tubular mesh around the (2, 3) Trefoil Torus Knot
function buildTorusKnotMesh(uSegs = 128, vSegs = 24, tubeR = 0.21) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const eps = 0.0015;
  for (let i = 0; i <= uSegs; i++) {
    const u = i / uSegs;
    const t = u * Math.PI * 2;
    const c = knotPoint(t);
    const cPrev = knotPoint(t - eps);
    const cNext = knotPoint(t + eps);
    const T = normalize3([cNext[0] - cPrev[0], cNext[1] - cPrev[1], cNext[2] - cPrev[2]]);

    // Radial outward reference for seamless closed framing
    const radRef = normalize3([c[0], c[1] * 0.35, c[2]]);
    const B = normalize3(cross3(T, radRef));
    const N = normalize3(cross3(B, T));

    // Subtle harmonic ribbon sculpting along the knot
    const localR = tubeR * (0.94 + 0.1 * Math.cos(6 * t));

    for (let j = 0; j <= vSegs; j++) {
      const v = j / vSegs;
      const phi = v * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);

      const nx = N[0] * cosP + B[0] * sinP;
      const ny = N[1] * cosP + B[1] * sinP;
      const nz = N[2] * cosP + B[2] * sinP;

      positions.push(c[0] + nx * localR, c[1] + ny * localR, c[2] + nz * localR);
      normals.push(nx, ny, nz);
      uvs.push(u, v);
    }
  }

  const stride = vSegs + 1;
  for (let i = 0; i < uSegs; i++) {
    for (let j = 0; j < vSegs; j++) {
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

// Precision Armillary Astrolabe Rings, Degree Ticks & Orthogonal Axes
function buildAstrolabeLines() {
  const verts = [];
  const colors = [];

  const pushLine = (a, b, col) => {
    verts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    colors.push(col[0], col[1], col[2], col[3], col[0], col[1], col[2], col[3]);
  };

  const colKlein = [0.0, 0.184, 0.655, 0.56];
  const colKleinSoft = [0.0, 0.184, 0.655, 0.24];
  const colInk = [0.04, 0.06, 0.1, 0.2];
  const colCrimson = [0.77, 0.16, 0.28, 0.52];

  const addRing = (R, segs, tiltX, tiltZ, col, tickEvery = 0) => {
    const cx = Math.cos(tiltX), sx = Math.sin(tiltX);
    const cz = Math.cos(tiltZ), sz = Math.sin(tiltZ);
    const xform = (x, y, z) => {
      // Rotate X then Z
      const y1 = y * cx - z * sx;
      const z1 = y * sx + z * cx;
      return [x * cz - y1 * sz, x * sz + y1 * cz, z1];
    };
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      pushLine(
        xform(Math.cos(a0) * R, 0, Math.sin(a0) * R),
        xform(Math.cos(a1) * R, 0, Math.sin(a1) * R),
        col
      );
      if (tickEvery > 0 && i % tickEvery === 0) {
        const inner = i % (tickEvery * 3) === 0 ? R - 0.11 : R - 0.055;
        pushLine(
          xform(Math.cos(a0) * inner, 0, Math.sin(a0) * inner),
          xform(Math.cos(a0) * R, 0, Math.sin(a0) * R),
          col
        );
      }
    }
  };

  // Three nested astrolabe gimbal rings
  addRing(1.66, 108, 0.0, 0.0, colKlein, 3);
  addRing(1.52, 96, Math.PI * 0.42, 0.28, colInk, 6);
  addRing(1.38, 84, -Math.PI * 0.34, -0.46, colKleinSoft, 0);

  // Subtle orthogonal 3D reference axes
  const axis = 1.92;
  pushLine([-axis, 0, 0], [axis, 0, 0], colKlein);
  pushLine([0, -axis * 0.85, 0], [0, axis * 0.85, 0], colCrimson);
  pushLine([0, 0, -axis], [0, 0, axis], colInk);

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

export class TopologyHero {
  constructor(canvas) {
    this.canvas = canvas;
    if (!canvas) return;
    this.gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!this.gl) return;

    this.time = 0;
    this.targetRotX = 0.34;
    this.targetRotY = 0.3;
    this.rotX = 0.34;
    this.rotY = 0.3;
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
        this.targetRotY = 0.3 + nx * 0.72;
        this.targetRotX = 0.34 + ny * 0.44;
      },
      { passive: true }
    );
  }

  initPrograms() {
    const gl = this.gl;

    const knotVS = `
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
        float breath = 1.0 + 0.032 * sin(aUv.x * 18.8495 - uTime * 1.35);
        vec3 displaced = aPos + aNorm * (0.014 * sin(aUv.x * 25.1327 + uTime * 1.1));
        vec4 world = uModel * vec4(displaced * breath, 1.0);
        vWorldPos = world.xyz;
        vNormal = normalize((uModel * vec4(aNorm, 0.0)).xyz);
        vUv = aUv;
        gl_Position = uMVP * vec4(displaced * breath, 1.0);
      }
    `;

    const knotFS = `
      precision highp float;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      uniform float uTime;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vec3(0.0, 0.0, 4.7) - vWorldPos);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.2);

        // Disciplined MATH // GALLERY optical palette
        vec3 coreObsidian = vec3(0.032, 0.048, 0.11);
        vec3 kleinBlue = vec3(0.0, 0.184, 0.655);
        vec3 electricCobalt = vec3(0.145, 0.345, 1.0);
        vec3 icePrism = vec3(0.86, 0.94, 1.0);

        // Engraved parametric meridian & longitudinal architectural lines
        float uLine = 1.0 - smoothstep(0.0, 0.075, abs(fract(vUv.x * 36.0 - uTime * 0.08) - 0.5));
        float vLine = 1.0 - smoothstep(0.0, 0.08, abs(fract(vUv.y * 6.0) - 0.5));
        float lattice = max(uLine * 0.72, vLine * 0.55);

        // Architectural key & rim lights
        vec3 L1 = normalize(vec3(1.4, 2.0, 2.5));
        vec3 H1 = normalize(L1 + V);
        float spec = pow(max(dot(N, H1), 0.0), 54.0);
        float diff = max(dot(N, L1), 0.0);

        vec3 col = mix(coreObsidian, kleinBlue, smoothstep(0.08, 0.82, 1.0 - ndotv));
        col += kleinBlue * diff * 0.28;
        col += electricCobalt * fresnel * 0.88;
        col += icePrism * pow(fresnel, 3.8) * 0.78;
        col += icePrism * spec * 0.68;
        col += vec3(0.48, 0.76, 1.0) * lattice * (0.16 + 0.28 * fresnel);

        float alpha = clamp(0.95 + fresnel * 0.05, 0.0, 1.0);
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

    this.knotProg = createProgram(gl, knotVS, knotFS);
    this.lineProg = createProgram(gl, lineVS, lineFS);
  }

  initBuffers() {
    const gl = this.gl;
    const compact = isCompactViewport();
    const knot = buildTorusKnotMesh(compact ? 88 : 132, compact ? 16 : 24, 0.205);
    this.knotCount = knot.indices.length;

    this.posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, knot.positions, gl.STATIC_DRAW);

    this.normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, knot.normals, gl.STATIC_DRAW);

    this.uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, knot.uvs, gl.STATIC_DRAW);

    this.idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, knot.indices, gl.STATIC_DRAW);

    const lines = buildAstrolabeLines();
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
    if (!gl || !this.knotProg || !this.lineProg) return;

    this.time += dt;
    const alpha = 1 - Math.exp(-5.5 * dt);
    this.rotX += (this.targetRotX + this.scrollTilt * 0.42 - this.rotX) * alpha;
    this.rotY += (this.targetRotY - this.rotY) * alpha;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const proj = perspective((38 * Math.PI) / 180, aspect, 0.1, 40);
    const view = translate(0, 0, -4.75);

    // 1. Draw Sculptural (2, 3) Trefoil Torus Knot
    const knotModel = mulMat4(rotX(this.rotX), mulMat4(rotY(this.time * 0.22 + this.rotY), rotZ(0.28)));
    const knotMVP = mulMat4(proj, mulMat4(view, knotModel));

    gl.useProgram(this.knotProg);
    const posLoc = gl.getAttribLocation(this.knotProg, 'aPos');
    const normLoc = gl.getAttribLocation(this.knotProg, 'aNorm');
    const uvLoc = gl.getAttribLocation(this.knotProg, 'aUv');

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
    gl.uniformMatrix4fv(gl.getUniformLocation(this.knotProg, 'uMVP'), false, knotMVP);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.knotProg, 'uModel'), false, knotModel);
    gl.uniform1f(gl.getUniformLocation(this.knotProg, 'uTime'), this.time);

    gl.drawElements(gl.TRIANGLES, this.knotCount, gl.UNSIGNED_SHORT, 0);

    // 2. Draw Counter-Rotating Precision Armillary Astrolabe Rings
    const ringModel = mulMat4(rotX(this.rotX * 0.8), rotY(-this.time * 0.12 + this.rotY * 0.72));
    const ringMVP = mulMat4(proj, mulMat4(view, ringModel));

    gl.useProgram(this.lineProg);
    const lPosLoc = gl.getAttribLocation(this.lineProg, 'aPos');
    const lColLoc = gl.getAttribLocation(this.lineProg, 'aColor');

    gl.bindBuffer(gl.ARRAY_BUFFER, this.linePosBuf);
    gl.enableVertexAttribArray(lPosLoc);
    gl.vertexAttribPointer(lPosLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineColBuf);
    gl.enableVertexAttribArray(lColLoc);
    gl.vertexAttribPointer(lColLoc, 4, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uMVP'), false, ringMVP);
    gl.drawArrays(gl.LINES, 0, this.lineCount);
  }
}
