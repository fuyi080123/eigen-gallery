import { getWebGLDpr, onStableResize } from './viewportUtils.js';

/**
 * MATH // GALLERY — Curatorial Lobby Centerpiece
 * Architectural 4D Tesseract (Hypercube) Real-Time Stereographic Projection (WebGL)
 *
 * Performs continuous 4D rotations in the XW, ZW, and subtle YW planes, projecting:
 *   - All 24 square faces (6 inner core, 6 outer shell, 12 4D-bridging cells)
 *     rendered as back-to-front sorted smoked-obsidian & International Klein Blue
 *     etched optical glass prisms with Fresnel glow and specular highlights.
 *   - All 32 hypercube edges rendered as true lit 3D volumetric architectural struts
 *     (never fragile 1px lines), with subtle 4th-dimension light pulses on W-struts.
 *   - All 16 projected 4D vertices rendered as machined 3D octahedral optical joints,
 *     plus a suspended Klein Blue 4D origin core and counter-rotating astrolabe rings.
 *
 * Zero external dependencies · Pre-allocated typed buffers · 120fps lock.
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
  if (!vs || !fs) return null;
  const p = gl.createProgram();
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    console.error('HubHero Tesseract link error:', gl.getProgramInfoLog(p));
    return null;
  }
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

function rotZ(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

function translate(x, y, z) {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
}

// ---------------------------------------------------------------------------
// Exact Combinatorial Topology of the 4D Hypercube [-1, 1]^4
// ---------------------------------------------------------------------------

// 16 vertices
const VERTS_4D = [];
for (let i = 0; i < 16; i++) {
  VERTS_4D.push([
    i & 1 ? 1 : -1,
    i & 2 ? 1 : -1,
    i & 4 ? 1 : -1,
    i & 8 ? 1 : -1,
  ]);
}

// 32 edges (pairs differing in exactly 1 coordinate bit)
const EDGES_4D = [];
for (let i = 0; i < 16; i++) {
  for (let bit = 0; bit < 4; bit++) {
    const j = i ^ (1 << bit);
    if (i < j) EDGES_4D.push([i, j, bit]);
  }
}

// All 24 square 2-faces of the 4D hypercube:
// Choose 2 varying bits (b1, b2) and 4 assignments for the 2 fixed bits.
// isBridge = 1 if one of the varying bits is the 4th dimension (bit 3).
const FACES_4D = [];
for (let b1 = 0; b1 < 4; b1++) {
  for (let b2 = b1 + 1; b2 < 4; b2++) {
    const fixedBits = [];
    for (let b = 0; b < 4; b++) {
      if (b !== b1 && b !== b2) fixedBits.push(b);
    }
    const isBridge = b2 === 3 ? 1 : 0;
    for (let f0 = 0; f0 < 2; f0++) {
      for (let f1 = 0; f1 < 2; f1++) {
        const base = (f0 << fixedBits[0]) | (f1 << fixedBits[1]);
        const i0 = base;
        const i1 = base | (1 << b1);
        const i2 = base | (1 << b1) | (1 << b2);
        const i3 = base | (1 << b2);
        FACES_4D.push([i0, i1, i2, i3, isBridge]);
      }
    }
  }
}

// Unit octahedron faces (8 triangles) for sculptural 3D vertex nodes & origin core
const OCTA_VERTS = [
  [1, 0, 0], [-1, 0, 0],
  [0, 1, 0], [0, -1, 0],
  [0, 0, 1], [0, 0, -1],
];
const OCTA_TRIS = [
  [0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0],
  [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5],
];

// Precision counter-rotating astrolabe enclosure & orthogonal gallery axes
function buildCalibrationEnclosure() {
  const verts = [];
  const colors = [];
  const pushLine = (a, b, col) => {
    verts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    colors.push(col[0], col[1], col[2], col[3], col[0], col[1], col[2], col[3]);
  };

  const colKlein = [0.0, 0.184, 0.655, 0.52];
  const colKleinTick = [0.0, 0.184, 0.655, 0.78];
  const colInk = [0.05, 0.07, 0.12, 0.28];
  const colCrimson = [0.769, 0.157, 0.278, 0.64];

  const addRing = (R, segs, tiltX, tiltZ, col, tickEvery = 0, tickCol = col) => {
    const cx = Math.cos(tiltX), sx = Math.sin(tiltX);
    const cz = Math.cos(tiltZ), sz = Math.sin(tiltZ);
    const xf = (x, y, z) => {
      const y1 = y * cx - z * sx;
      const z1 = y * sx + z * cx;
      return [x * cz - y1 * sz, x * sz + y1 * cz, z1];
    };
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      pushLine(
        xf(Math.cos(a0) * R, 0, Math.sin(a0) * R),
        xf(Math.cos(a1) * R, 0, Math.sin(a1) * R),
        col
      );
      if (tickEvery > 0 && i % tickEvery === 0) {
        const major = i % (tickEvery * 3) === 0;
        const inner = major ? R - 0.11 : R - 0.055;
        pushLine(
          xf(Math.cos(a0) * inner, 0, Math.sin(a0) * inner),
          xf(Math.cos(a0) * R, 0, Math.sin(a0) * R),
          major ? tickCol : col
        );
      }
    }
  };

  // Graduated equatorial calibration ring (Klein Blue)
  addRing(1.62, 120, 0.16, 0.0, colKlein, 4, colKleinTick);
  // Inclined secondary meridian (Obsidian ink)
  addRing(1.52, 96, Math.PI * 0.44, 0.34, colInk, 6, colInk);

  // Restrained orthogonal axes with crisp terminal crossbars
  const ax = 1.76;
  pushLine([-ax, 0, 0], [ax, 0, 0], [0.0, 0.184, 0.655, 0.34]);
  pushLine([0, -ax * 0.86, 0], [0, ax * 0.86, 0], colCrimson);
  pushLine([0, 0, -ax], [0, 0, ax], [0.05, 0.07, 0.12, 0.2]);

  // Tiny terminal bracket ticks on Y-axis (W-reference needle)
  const cap = 0.06;
  const ay = ax * 0.86;
  pushLine([-cap, ay, 0], [cap, ay, 0], colCrimson);
  pushLine([-cap, -ay, 0], [cap, -ay, 0], colCrimson);

  return {
    positions: new Float32Array(verts),
    colors: new Float32Array(colors),
    count: verts.length / 3,
  };
}

export class HubHero {
  constructor(canvas) {
    this.canvas = canvas;
    if (!canvas) return;
    this.gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
    });
    if (!this.gl) return;

    this.time = 0;
    this.targetRotX = 0.34;
    this.targetRotY = 0.56;
    this.rotX = 0.34;
    this.rotY = 0.56;
    this.scrollTilt = 0;

    // Pre-allocated working arrays for zero-GC 120fps render loop
    this.pts3 = Array.from({ length: 16 }, () => [0, 0, 0]);
    this.ws = new Float32Array(16);
    this.sortedFaces = FACES_4D.map((f, idx) => ({ f, idx, z: 0 }));

    this.initPrograms();
    this.initBuffers();
    this.resize();

    this._unsubResize = onStableResize(() => this.resize());
    this._onPointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      this.targetRotY = 0.56 + nx * 0.72;
      this.targetRotX = 0.34 + ny * 0.46;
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

    // 1. Optical Etched Glass Shader for the 24 4D Hypercube Cell Faces
    const faceVS = `
      precision highp float;
      attribute vec3 aPos;
      attribute vec3 aNorm;
      attribute vec2 aUV;
      attribute vec2 aMeta; // x = avgW [-1.6..1.6], y = isBridge (0 or 1)
      uniform mat4 uMVP;
      uniform mat4 uModel;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec2 vUV;
      varying vec2 vMeta;
      void main() {
        vec4 wp = uModel * vec4(aPos, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize((uModel * vec4(aNorm, 0.0)).xyz);
        vUV = aUV;
        vMeta = aMeta;
        gl_Position = uMVP * vec4(aPos, 1.0);
      }
    `;

    const faceFS = `
      precision highp float;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec2 vUV;
      varying vec2 vMeta;
      uniform float uTime;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vec3(0.0, 0.0, 4.95) - vWorldPos);
        // Double-sided optical glass normal
        if (dot(N, V) < 0.0) N = -N;

        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.05);

        vec3 L1 = normalize(vec3(1.5, 2.3, 2.8));
        vec3 L2 = normalize(vec3(-2.1, -1.1, 1.6));
        float diff1 = max(dot(N, L1), 0.0);
        float diff2 = max(dot(N, L2), 0.0);
        vec3 H1 = normalize(L1 + V);
        float spec = pow(max(dot(N, H1), 0.0), 56.0);

        // Architectural optical frame & inset hairline etching per quad
        float dEdge = min(min(vUV.x, 1.0 - vUV.x), min(vUV.y, 1.0 - vUV.y));
        float borderGlow = 1.0 - smoothstep(0.012, 0.048, dEdge);
        float insetFrame = 1.0 - smoothstep(0.0, 0.014, abs(dEdge - 0.145));

        // Subtle optical crosshair & diagonal structural tension lines inside core cells
        float crossH = 1.0 - smoothstep(0.0, 0.008, abs(vUV.y - 0.5));
        float crossV = 1.0 - smoothstep(0.0, 0.008, abs(vUV.x - 0.5));
        float diag1 = 1.0 - smoothstep(0.0, 0.009, abs(vUV.x - vUV.y));
        float diag2 = 1.0 - smoothstep(0.0, 0.009, abs(vUV.x + vUV.y - 1.0));
        float innerMask = smoothstep(0.15, 0.21, dEdge);
        float reticle = max(crossH, crossV) * innerMask;
        float diagLines = max(diag1, diag2) * innerMask;

        float wDepth = vMeta.x;
        float isBridge = vMeta.y;
        // Inner 4D cells (w < 0) glow deep saturated International Klein Blue; outer cells are smoked obsidian crystal
        float innerMix = clamp((0.42 - wDepth) * 0.78, 0.0, 1.0);

        vec3 obsidian = vec3(0.032, 0.046, 0.088);
        vec3 klein = vec3(0.0, 0.184, 0.655);
        vec3 cobalt = vec3(0.125, 0.325, 0.98);
        vec3 icePrism = vec3(0.86, 0.93, 1.0);

        vec3 baseCol = mix(obsidian, klein, 0.14 + 0.82 * innerMix);
        vec3 col = baseCol * (0.58 + 0.46 * diff1);
        col += cobalt * (diff2 * 0.26 + fresnel * (0.42 + 0.42 * innerMix));
        col += icePrism * spec * 0.72;

        // Luminous architectural bevel + inset precision frame + subtle core diagonals
        vec3 etchCol = mix(cobalt, icePrism, 0.36 + 0.32 * innerMix);
        col += etchCol * borderGlow * (0.56 + 0.36 * innerMix);
        col += mix(klein, icePrism, 0.38) * insetFrame * 0.48;
        col += icePrism * reticle * (0.16 + 0.16 * innerMix) * (1.0 - isBridge * 0.55);
        col += cobalt * diagLines * (0.18 * innerMix) * (1.0 - isBridge * 0.7);

        // Subtle breathing optical sheen
        float sheen = 0.5 + 0.5 * sin(uTime * 0.85 + vWorldPos.y * 2.4 + wDepth * 1.8);
        col += cobalt * fresnel * sheen * 0.15;

        // Alpha choreography: unmistakable inner Klein-Blue heart + crisp smoked obsidian outer glass
        float baseAlpha = isBridge > 0.5
          ? (0.13 + innerMix * 0.17)
          : (0.20 + innerMix * 0.42);
        float alpha = clamp(
          baseAlpha + fresnel * 0.26 + borderGlow * 0.34 + insetFrame * 0.18 + spec * 0.24,
          0.0,
          0.93
        );

        gl_FragColor = vec4(col, alpha);
      }
    `;

    // 2. Sculptural Volumetric Struts & Faceted Vertex Nodes Shader (Lit 3D Solids)
    const solidVS = `
      precision highp float;
      attribute vec3 aPos;
      attribute vec3 aNorm;
      attribute vec4 aColor;
      attribute float aPulse; // > 0 on 4D W-dimension struts
      uniform mat4 uMVP;
      uniform mat4 uModel;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec4 vColor;
      varying float vPulse;
      void main() {
        vec4 wp = uModel * vec4(aPos, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize((uModel * vec4(aNorm, 0.0)).xyz);
        vColor = aColor;
        vPulse = aPulse;
        gl_Position = uMVP * vec4(aPos, 1.0);
      }
    `;

    const solidFS = `
      precision highp float;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec4 vColor;
      varying float vPulse;
      uniform float uTime;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vec3(0.0, 0.0, 4.95) - vWorldPos);
        vec3 L1 = normalize(vec3(1.6, 2.4, 2.8));
        vec3 L2 = normalize(vec3(-2.0, -0.8, 1.5));

        float diff1 = max(dot(N, L1), 0.0);
        float diff2 = max(dot(N, L2), 0.0);
        vec3 H1 = normalize(L1 + V);
        float spec = pow(max(dot(N, H1), 0.0), 42.0);
        float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.2);

        vec3 col = vColor.rgb * (0.58 + 0.56 * diff1) + vec3(0.145, 0.345, 1.0) * (diff2 * 0.22 + fresnel * 0.36);
        col += vec3(0.88, 0.94, 1.0) * spec * 0.65;

        // Subtle traveling light pulse along 4th-dimension W-struts
        if (vPulse > 0.001) {
          float wave = pow(0.5 + 0.5 * sin(uTime * 2.1 - vPulse * 6.28318), 6.0);
          col += vec3(0.42, 0.68, 1.0) * wave * 0.58;
        }

        gl_FragColor = vec4(col, vColor.a);
      }
    `;

    // 3. Precision Astrolabe & Reference Axis Shader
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

    this.faceProg = createProgram(gl, faceVS, faceFS);
    this.solidProg = createProgram(gl, solidVS, solidFS);
    this.lineProg = createProgram(gl, lineVS, lineFS);

    // Cache attribute & uniform locations once (zero lookups inside render loop)
    if (this.faceProg) {
      this.faceLoc = {
        aPos: gl.getAttribLocation(this.faceProg, 'aPos'),
        aNorm: gl.getAttribLocation(this.faceProg, 'aNorm'),
        aUV: gl.getAttribLocation(this.faceProg, 'aUV'),
        aMeta: gl.getAttribLocation(this.faceProg, 'aMeta'),
        uMVP: gl.getUniformLocation(this.faceProg, 'uMVP'),
        uModel: gl.getUniformLocation(this.faceProg, 'uModel'),
        uTime: gl.getUniformLocation(this.faceProg, 'uTime'),
      };
    }
    if (this.solidProg) {
      this.solidLoc = {
        aPos: gl.getAttribLocation(this.solidProg, 'aPos'),
        aNorm: gl.getAttribLocation(this.solidProg, 'aNorm'),
        aColor: gl.getAttribLocation(this.solidProg, 'aColor'),
        aPulse: gl.getAttribLocation(this.solidProg, 'aPulse'),
        uMVP: gl.getUniformLocation(this.solidProg, 'uMVP'),
        uModel: gl.getUniformLocation(this.solidProg, 'uModel'),
        uTime: gl.getUniformLocation(this.solidProg, 'uTime'),
      };
    }
    if (this.lineProg) {
      this.lineLoc = {
        aPos: gl.getAttribLocation(this.lineProg, 'aPos'),
        aColor: gl.getAttribLocation(this.lineProg, 'aColor'),
        uMVP: gl.getUniformLocation(this.lineProg, 'uMVP'),
      };
    }
  }

  initBuffers() {
    const gl = this.gl;

    // 24 quads × 6 verts = 144 vertices
    const faceVertCount = FACES_4D.length * 6;
    this.facePos = new Float32Array(faceVertCount * 3);
    this.faceNorm = new Float32Array(faceVertCount * 3);
    this.faceUV = new Float32Array(faceVertCount * 2);
    this.faceMeta = new Float32Array(faceVertCount * 2);

    this.facePosBuf = gl.createBuffer();
    this.faceNormBuf = gl.createBuffer();
    this.faceUVBuf = gl.createBuffer();
    this.faceMetaBuf = gl.createBuffer();

    // Solid volumetric geometry:
    // 32 struts × 4 sides × 6 verts = 768 verts
    // 16 vertex octahedra × 8 tris × 3 verts = 384 verts
    // 1 central 4D origin octahedron × 8 tris × 3 verts = 24 verts
    // Total = 1176 verts
    const solidVertCount = 32 * 24 + 16 * 24 + 24;
    this.solidPos = new Float32Array(solidVertCount * 3);
    this.solidNorm = new Float32Array(solidVertCount * 3);
    this.solidCol = new Float32Array(solidVertCount * 4);
    this.solidPulse = new Float32Array(solidVertCount);

    this.solidPosBuf = gl.createBuffer();
    this.solidNormBuf = gl.createBuffer();
    this.solidColBuf = gl.createBuffer();
    this.solidPulseBuf = gl.createBuffer();

    // Static precision astrolabe enclosure
    const rings = buildCalibrationEnclosure();
    this.ringCount = rings.count;
    this.ringPosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ringPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, rings.positions, gl.STATIC_DRAW);

    this.ringColBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ringColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, rings.colors, gl.STATIC_DRAW);
  }

  resize() {
    if (!this.gl) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = getWebGLDpr(1.6, 1.3);
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  setScrollProgress(scrollY) {
    this.scrollTilt = Math.min(1.4, scrollY / Math.max(1, window.innerHeight));
  }

  project4D() {
    // True continuous 4D rotation: XW steady turn + ZW gentle breathing + subtle YW tilt
    const aXW = this.time * 0.36;
    const aZW = Math.sin(this.time * 0.27) * 0.44 + 0.18;
    const aYW = Math.cos(this.time * 0.21) * 0.18;

    const cXW = Math.cos(aXW), sXW = Math.sin(aXW);
    const cZW = Math.cos(aZW), sZW = Math.sin(aZW);
    const cYW = Math.cos(aYW), sYW = Math.sin(aYW);

    const dist4 = 3.22;
    const scale4 = 1.82;

    for (let i = 0; i < 16; i++) {
      const v = VERTS_4D[i];
      const x = v[0], y = v[1], z = v[2], w = v[3];

      // Rotate XW
      const x1 = x * cXW - w * sXW;
      const w1 = x * sXW + w * cXW;
      // Rotate ZW
      const z2 = z * cZW - w1 * sZW;
      const w2 = z * sZW + w1 * cZW;
      // Subtle YW tilt
      const y3 = y * cYW - w2 * sYW;
      const w3 = y * sYW + w2 * cYW;

      const s = scale4 / (dist4 - w3);
      const out = this.pts3[i];
      out[0] = x1 * s;
      out[1] = y3 * s;
      out[2] = z2 * s;
      this.ws[i] = w3;
    }
  }

  buildDynamicGeometry(model) {
    const pts3 = this.pts3;
    const ws = this.ws;

    // -----------------------------------------------------------------------
    // 1. Sort all 24 4D square faces back-to-front in camera space
    // -----------------------------------------------------------------------
    const m2 = model[2], m6 = model[6], m10 = model[10];
    for (let i = 0; i < this.sortedFaces.length; i++) {
      const item = this.sortedFaces[i];
      const [i0, i1, i2, i3] = item.f;
      const cx = (pts3[i0][0] + pts3[i1][0] + pts3[i2][0] + pts3[i3][0]) * 0.25;
      const cy = (pts3[i0][1] + pts3[i1][1] + pts3[i2][1] + pts3[i3][1]) * 0.25;
      const cz = (pts3[i0][2] + pts3[i1][2] + pts3[i2][2] + pts3[i3][2]) * 0.25;
      item.z = m2 * cx + m6 * cy + m10 * cz;
    }
    this.sortedFaces.sort((a, b) => a.z - b.z);

    let fp = 0, fn = 0, fu = 0, fm = 0;
    const pushFaceVert = (p, n, u, v, avgW, isBridge) => {
      this.facePos[fp++] = p[0]; this.facePos[fp++] = p[1]; this.facePos[fp++] = p[2];
      this.faceNorm[fn++] = n[0]; this.faceNorm[fn++] = n[1]; this.faceNorm[fn++] = n[2];
      this.faceUV[fu++] = u; this.faceUV[fu++] = v;
      this.faceMeta[fm++] = avgW; this.faceMeta[fm++] = isBridge;
    };

    for (let s = 0; s < this.sortedFaces.length; s++) {
      const [i0, i1, i2, i3, isBridge] = this.sortedFaces[s].f;
      const p0 = pts3[i0], p1 = pts3[i1], p2 = pts3[i2], p3 = pts3[i3];
      const avgW = (ws[i0] + ws[i1] + ws[i2] + ws[i3]) * 0.25;

      // Compute planar face normal
      const e1x = p1[0] - p0[0], e1y = p1[1] - p0[1], e1z = p1[2] - p0[2];
      const e2x = p2[0] - p0[0], e2y = p2[1] - p0[1], e2z = p2[2] - p0[2];
      let nx = e1y * e2z - e1z * e2y;
      let ny = e1z * e2x - e1x * e2z;
      let nz = e1x * e2y - e1y * e2x;
      const nl = Math.hypot(nx, ny, nz) || 1;
      const n = [nx / nl, ny / nl, nz / nl];

      // Quad -> 2 triangles with exact [0, 1]^2 UVs for architectural etching
      pushFaceVert(p0, n, 0, 0, avgW, isBridge);
      pushFaceVert(p1, n, 1, 0, avgW, isBridge);
      pushFaceVert(p2, n, 1, 1, avgW, isBridge);

      pushFaceVert(p0, n, 0, 0, avgW, isBridge);
      pushFaceVert(p2, n, 1, 1, avgW, isBridge);
      pushFaceVert(p3, n, 0, 1, avgW, isBridge);
    }
    this.faceVertCount = fp / 3;

    // -----------------------------------------------------------------------
    // 2. Build 32 Volumetric 3D Struts + 16 Vertex Octahedra + Origin Prism
    // -----------------------------------------------------------------------
    let sp = 0, sn = 0, sc = 0, spu = 0;
    const pushSolidTri = (a, b, c, n, col, pA, pB, pC) => {
      this.solidPos[sp++] = a[0]; this.solidPos[sp++] = a[1]; this.solidPos[sp++] = a[2];
      this.solidPos[sp++] = b[0]; this.solidPos[sp++] = b[1]; this.solidPos[sp++] = b[2];
      this.solidPos[sp++] = c[0]; this.solidPos[sp++] = c[1]; this.solidPos[sp++] = c[2];

      for (let k = 0; k < 3; k++) {
        this.solidNorm[sn++] = n[0]; this.solidNorm[sn++] = n[1]; this.solidNorm[sn++] = n[2];
        this.solidCol[sc++] = col[0]; this.solidCol[sc++] = col[1];
        this.solidCol[sc++] = col[2]; this.solidCol[sc++] = col[3];
      }
      this.solidPulse[spu++] = pA;
      this.solidPulse[spu++] = pB;
      this.solidPulse[spu++] = pC;
    };

    // 32 sculptural 4-sided volumetric struts
    for (let e = 0; e < EDGES_4D.length; e++) {
      const [i, j, bit] = EDGES_4D[e];
      const a = pts3[i];
      const b = pts3[j];
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const len = Math.hypot(dx, dy, dz);
      if (len < 1e-4) continue;
      const invL = 1 / len;
      const dirX = dx * invL, dirY = dy * invL, dirZ = dz * invL;

      // Robust orthonormal frame (u, v) perpendicular to strut axis
      const refX = Math.abs(dirY) < 0.85 ? 0 : 1;
      const refY = Math.abs(dirY) < 0.85 ? 1 : 0;
      const refZ = 0;
      let ux = dirY * refZ - dirZ * refY;
      let uy = dirZ * refX - dirX * refZ;
      let uz = dirX * refY - dirY * refX;
      const ul = Math.hypot(ux, uy, uz) || 1;
      ux /= ul; uy /= ul; uz /= ul;

      const vx = dirY * uz - dirZ * uy;
      const vy = dirZ * ux - dirX * uz;
      const vz = dirX * uy - dirY * ux;

      const avgW = (ws[i] + ws[j]) * 0.5;
      const isWStrut = bit === 3;
      const depthScale = 0.78 + 0.32 * ((avgW + 1.5) / 3.0);
      const rA = (isWStrut ? 0.015 : 0.0195) * depthScale;
      const rB = rA;

      const col = isWStrut
        ? [0.08, 0.30, 0.94, 0.98]
        : avgW < -0.15
          ? [0.02, 0.24, 0.86, 0.98]
          : [0.055, 0.082, 0.145, 0.98];

      const pStart = isWStrut ? 0.05 : 0.0;
      const pEnd = isWStrut ? 1.05 : 0.0;

      // 4 corners around endpoint A and endpoint B
      const offsets = [
        [ux, uy, uz],
        [vx, vy, vz],
        [-ux, -uy, -uz],
        [-vx, -vy, -vz],
      ];

      for (let side = 0; side < 4; side++) {
        const o0 = offsets[side];
        const o1 = offsets[(side + 1) & 3];
        const a0 = [a[0] + o0[0] * rA, a[1] + o0[1] * rA, a[2] + o0[2] * rA];
        const a1 = [a[0] + o1[0] * rA, a[1] + o1[1] * rA, a[2] + o1[2] * rA];
        const b1 = [b[0] + o1[0] * rB, b[1] + o1[1] * rB, b[2] + o1[2] * rB];
        const b0 = [b[0] + o0[0] * rB, b[1] + o0[1] * rB, b[2] + o0[2] * rB];

        let nx = o0[0] + o1[0], ny = o0[1] + o1[1], nz = o0[2] + o1[2];
        const nl = Math.hypot(nx, ny, nz) || 1;
        const norm = [nx / nl, ny / nl, nz / nl];

        pushSolidTri(a0, a1, b1, norm, col, pStart, pStart, pEnd);
        pushSolidTri(a0, b1, b0, norm, col, pStart, pEnd, pEnd);
      }
    }

    // Helper to append a faceted 3D octahedron node
    const pushOctahedron = (center, radius, col, rotAngle = 0) => {
      const ca = Math.cos(rotAngle), sa = Math.sin(rotAngle);
      for (let t = 0; t < OCTA_TRIS.length; t++) {
        const [k0, k1, k2] = OCTA_TRIS[t];
        const xform = (v) => {
          const rx = v[0] * ca - v[2] * sa;
          const rz = v[0] * sa + v[2] * ca;
          return [
            center[0] + rx * radius,
            center[1] + v[1] * radius,
            center[2] + rz * radius,
          ];
        };
        const p0 = xform(OCTA_VERTS[k0]);
        const p1 = xform(OCTA_VERTS[k1]);
        const p2 = xform(OCTA_VERTS[k2]);

        const e1x = p1[0] - p0[0], e1y = p1[1] - p0[1], e1z = p1[2] - p0[2];
        const e2x = p2[0] - p0[0], e2y = p2[1] - p0[1], e2z = p2[2] - p0[2];
        let nx = e1y * e2z - e1z * e2y;
        let ny = e1z * e2x - e1x * e2z;
        let nz = e1x * e2y - e1y * e2x;
        const nl = Math.hypot(nx, ny, nz) || 1;
        pushSolidTri(p0, p1, p2, [nx / nl, ny / nl, nz / nl], col, 0, 0, 0);
      }
    };

    // 16 sculptural 4D vertex joints (razor-machined octahedral nodes)
    for (let i = 0; i < 16; i++) {
      const w = ws[i];
      const innerMix = Math.max(0, Math.min(1, (0.45 - w) * 0.76));
      const radius = 0.036 + (w + 1.5) * 0.0065;
      const col = [
        0.042 * (1 - innerMix) + 0.14 * innerMix,
        0.064 * (1 - innerMix) + 0.36 * innerMix,
        0.13 * (1 - innerMix) + 1.0 * innerMix,
        1.0,
      ];
      pushOctahedron(pts3[i], radius, col, this.time * 0.4);
    }

    // Suspended Klein Blue 4D origin prism at (0, 0, 0) for architectural gravity
    const corePulse = 0.125 + 0.012 * Math.sin(this.time * 1.6);
    pushOctahedron([0, 0, 0], corePulse, [0.0, 0.22, 0.84, 0.96], -this.time * 0.55);

    this.solidVertCount = sp / 3;
  }

  render(dt) {
    const gl = this.gl;
    if (!gl || !this.faceProg || !this.solidProg || !this.lineProg) return;

    this.time += dt;
    const alpha = 1 - Math.exp(-5.5 * dt);
    this.rotX += (this.targetRotX + this.scrollTilt * 0.4 - this.rotX) * alpha;
    this.rotY += (this.targetRotY - this.rotY) * alpha;

    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const proj = perspective((38 * Math.PI) / 180, aspect, 0.1, 40);
    const view = translate(0, 0, -5.2);
    const model = mulMat4(rotX(this.rotX), mulMat4(rotY(this.time * 0.16 + this.rotY), rotZ(0.12)));
    const mvp = mulMat4(proj, mulMat4(view, model));

    this.project4D();
    this.buildDynamicGeometry(model);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // -----------------------------------------------------------------------
    // Pass 1: Outer Counter-Rotating Precision Astrolabe Rings & Axes
    // -----------------------------------------------------------------------
    const ringModel = mulMat4(rotX(this.rotX * 0.72), rotY(-this.time * 0.09 + this.rotY * 0.65));
    const ringMVP = mulMat4(proj, mulMat4(view, ringModel));

    gl.depthMask(false);
    gl.useProgram(this.lineProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ringPosBuf);
    gl.enableVertexAttribArray(this.lineLoc.aPos);
    gl.vertexAttribPointer(this.lineLoc.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.ringColBuf);
    gl.enableVertexAttribArray(this.lineLoc.aColor);
    gl.vertexAttribPointer(this.lineLoc.aColor, 4, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(this.lineLoc.uMVP, false, ringMVP);
    gl.drawArrays(gl.LINES, 0, this.ringCount);

    // -----------------------------------------------------------------------
    // Pass 2: Opaque Sculptural 3D Volumetric Struts, 16 Vertex Nodes & Core
    // -----------------------------------------------------------------------
    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.solidProg);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.solidPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.solidPos, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.solidLoc.aPos);
    gl.vertexAttribPointer(this.solidLoc.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.solidNormBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.solidNorm, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.solidLoc.aNorm);
    gl.vertexAttribPointer(this.solidLoc.aNorm, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.solidColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.solidCol, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.solidLoc.aColor);
    gl.vertexAttribPointer(this.solidLoc.aColor, 4, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.solidPulseBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.solidPulse, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.solidLoc.aPulse);
    gl.vertexAttribPointer(this.solidLoc.aPulse, 1, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(this.solidLoc.uMVP, false, mvp);
    gl.uniformMatrix4fv(this.solidLoc.uModel, false, model);
    gl.uniform1f(this.solidLoc.uTime, this.time);
    gl.drawArrays(gl.TRIANGLES, 0, this.solidVertCount);

    // -----------------------------------------------------------------------
    // Pass 3: All 24 Depth-Sorted Translucent Etched Optical Glass Cell Faces
    // -----------------------------------------------------------------------
    gl.depthMask(false);
    gl.useProgram(this.faceProg);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.facePosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.facePos, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.faceLoc.aPos);
    gl.vertexAttribPointer(this.faceLoc.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.faceNormBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.faceNorm, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.faceLoc.aNorm);
    gl.vertexAttribPointer(this.faceLoc.aNorm, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.faceUVBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.faceUV, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.faceLoc.aUV);
    gl.vertexAttribPointer(this.faceLoc.aUV, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.faceMetaBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.faceMeta, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.faceLoc.aMeta);
    gl.vertexAttribPointer(this.faceLoc.aMeta, 2, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(this.faceLoc.uMVP, false, mvp);
    gl.uniformMatrix4fv(this.faceLoc.uModel, false, model);
    gl.uniform1f(this.faceLoc.uTime, this.time);
    gl.drawArrays(gl.TRIANGLES, 0, this.faceVertCount);

    gl.depthMask(true);
  }
}
