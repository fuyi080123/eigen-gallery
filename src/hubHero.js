import { getWebGLDpr, onStableResize } from './viewportUtils.js';

/**
 * Solemn WebGL 3D Golden-Ratio Dual Platonic Crystal (Icosahedron × Dual Dodecahedron)
 * Exclusive centerpiece for the MATH // GALLERY Curatorial Lobby.
 * Embodies Mathematics itself:
 *   - Number Theory & Proportion: every vertex is constructed from the Golden Ratio φ = (1 + √5)/2
 *   - Geometry & Symmetry: 20-faced Obsidian/Klein-Blue Icosahedron crystal + 12-pentagon Dual Dodecahedron cage
 *   - Linear Algebra & Analysis: orthogonal 3D axes + counter-rotating astrolabe calibration rings
 * Visually sharp & faceted — completely distinct from VOL. 01 (Spherical Harmonic),
 * VOL. 03 (Differential Manifold), and VOL. 04 (Trefoil Torus Knot Topology).
 */

const PHI = (1 + Math.sqrt(5)) / 2;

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

function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function sub3(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

// Construct exact Golden-Ratio Icosahedron (flat-faceted with barycentric coords)
// and its exact geometric Dual Dodecahedron wireframe + duality spokes
function buildPlatonicDual(icoRadius = 1.06, dualRadius = 1.54) {
  const rawVerts = [
    [-1,  PHI, 0], [ 1,  PHI, 0], [-1, -PHI, 0], [ 1, -PHI, 0],
    [ 0, -1,  PHI], [ 0,  1,  PHI], [ 0, -1, -PHI], [ 0,  1, -PHI],
    [ PHI, 0, -1], [ PHI, 0,  1], [-PHI, 0, -1], [-PHI, 0,  1],
  ].map((v) => {
    const n = norm3(v);
    return [n[0] * icoRadius, n[1] * icoRadius, n[2] * icoRadius];
  });

  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];

  const triPos = [];
  const triNorm = [];
  const triBary = [];
  const faceCentroids = [];

  for (let f = 0; f < faces.length; f++) {
    let [i0, i1, i2] = faces[f];
    let v0 = rawVerts[i0];
    let v1 = rawVerts[i1];
    let v2 = rawVerts[i2];

    const center = [(v0[0] + v1[0] + v2[0]) / 3, (v0[1] + v1[1] + v2[1]) / 3, (v0[2] + v1[2] + v2[2]) / 3];
    let n = norm3(cross3(sub3(v1, v0), sub3(v2, v0)));
    // Guarantee outward CCW winding
    if (dot3(n, center) < 0) {
      const tmp = v1;
      v1 = v2;
      v2 = tmp;
      n = [-n[0], -n[1], -n[2]];
    }

    triPos.push(...v0, ...v1, ...v2);
    triNorm.push(...n, ...n, ...n);
    triBary.push(1, 0, 0, 0, 1, 0, 0, 0, 1);

    const cn = norm3(center);
    faceCentroids.push([cn[0] * dualRadius, cn[1] * dualRadius, cn[2] * dualRadius]);
  }

  // Dual Dodecahedron edges: connect face centroids whose icosahedron faces share an edge
  const edgeToFaces = new Map();
  faces.forEach((tri, fi) => {
    for (let k = 0; k < 3; k++) {
      const a = tri[k];
      const b = tri[(k + 1) % 3];
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (!edgeToFaces.has(key)) edgeToFaces.set(key, []);
      edgeToFaces.get(key).push(fi);
    }
  });

  const dualVerts = [];
  const dualCols = [];
  const pushDualLine = (a, b, col) => {
    dualVerts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    dualCols.push(col[0], col[1], col[2], col[3], col[0], col[1], col[2], col[3]);
  };

  const colKlein = [0.0, 0.184, 0.655, 0.72];
  const colSpoke = [0.0, 0.184, 0.655, 0.18];
  const colCrimson = [0.77, 0.16, 0.28, 0.42];

  // 30 Dual Dodecahedron pentagon edges
  for (const pair of edgeToFaces.values()) {
    if (pair.length === 2) {
      pushDualLine(faceCentroids[pair[0]], faceCentroids[pair[1]], colKlein);
    }
  }

  // Subtle duality spokes connecting each icosahedron face center to its dual vertex
  for (let f = 0; f < faces.length; f++) {
    const dc = faceCentroids[f];
    const ic = [dc[0] * (icoRadius * 0.79 / dualRadius), dc[1] * (icoRadius * 0.79 / dualRadius), dc[2] * (icoRadius * 0.79 / dualRadius)];
    pushDualLine(ic, dc, colSpoke);
  }

  // Three orthogonal Golden-Ratio architectural rectangles etched inside the dual frame
  const gScale = 0.72;
  const gA = gScale;
  const gB = gScale * PHI;
  const addRect = (pts, col) => {
    for (let i = 0; i < 4; i++) {
      pushDualLine(pts[i], pts[(i + 1) % 4], col);
    }
  };
  addRect([[-gA, -gB, 0], [gA, -gB, 0], [gA, gB, 0], [-gA, gB, 0]], [0.04, 0.06, 0.1, 0.22]);
  addRect([[0, -gA, -gB], [0, gA, -gB], [0, gA, gB], [0, -gA, gB]], [0.0, 0.184, 0.655, 0.26]);
  addRect([[-gB, 0, -gA], [gB, 0, -gA], [gB, 0, gA], [-gB, 0, gA]], colCrimson);

  return {
    triPos: new Float32Array(triPos),
    triNorm: new Float32Array(triNorm),
    triBary: new Float32Array(triBary),
    triCount: faces.length * 3,
    dualPos: new Float32Array(dualVerts),
    dualCol: new Float32Array(dualCols),
    dualCount: dualVerts.length / 3,
  };
}

// Outer Counter-Rotating Precision Astrolabe Rings & Axes
function buildAstrolabeRings() {
  const verts = [];
  const colors = [];
  const pushLine = (a, b, col) => {
    verts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    colors.push(col[0], col[1], col[2], col[3], col[0], col[1], col[2], col[3]);
  };

  const colKlein = [0.0, 0.184, 0.655, 0.45];
  const colInk = [0.04, 0.06, 0.1, 0.18];
  const colCrimson = [0.77, 0.16, 0.28, 0.46];

  const addRing = (R, segs, tiltX, tiltZ, col, tickEvery = 0) => {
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
      pushLine(xf(Math.cos(a0) * R, 0, Math.sin(a0) * R), xf(Math.cos(a1) * R, 0, Math.sin(a1) * R), col);
      if (tickEvery > 0 && i % tickEvery === 0) {
        const inner = i % (tickEvery * 3) === 0 ? R - 0.1 : R - 0.05;
        pushLine(xf(Math.cos(a0) * inner, 0, Math.sin(a0) * inner), xf(Math.cos(a0) * R, 0, Math.sin(a0) * R), col);
      }
    }
  };

  addRing(1.76, 108, 0.14, 0.0, colKlein, 3);
  addRing(1.68, 96, Math.PI * 0.46, 0.32, colInk, 6);

  const ax = 1.98;
  pushLine([-ax, 0, 0], [ax, 0, 0], colKlein);
  pushLine([0, -ax * 0.88, 0], [0, ax * 0.88, 0], colCrimson);
  pushLine([0, 0, -ax], [0, 0, ax], colInk);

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

export class HubHero {
  constructor(canvas) {
    this.canvas = canvas;
    if (!canvas) return;
    this.gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!this.gl) return;

    this.time = 0;
    this.targetRotX = 0.36;
    this.targetRotY = 0.45;
    this.rotX = 0.36;
    this.rotY = 0.45;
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
        this.targetRotY = 0.45 + nx * 0.75;
        this.targetRotX = 0.36 + ny * 0.48;
      },
      { passive: true }
    );
  }

  initPrograms() {
    const gl = this.gl;

    const facetVS = `
      precision highp float;
      attribute vec3 aPos;
      attribute vec3 aNorm;
      attribute vec3 aBary;
      uniform mat4 uMVP;
      uniform mat4 uModel;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vBary;

      void main() {
        vec4 world = uModel * vec4(aPos, 1.0);
        vWorldPos = world.xyz;
        vNormal = normalize((uModel * vec4(aNorm, 0.0)).xyz);
        vBary = aBary;
        gl_Position = uMVP * vec4(aPos, 1.0);
      }
    `;

    const facetFS = `
      precision highp float;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vBary;
      uniform float uTime;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vec3(0.0, 0.0, 4.9) - vWorldPos);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.0);

        // Razor-sharp barycentric crystal facet edges & subtle inner golden triangle
        float edgeDist = min(vBary.x, min(vBary.y, vBary.z));
        float edgeLine = 1.0 - smoothstep(0.012, 0.036, edgeDist);
        float innerTri = 1.0 - smoothstep(0.0, 0.012, abs(edgeDist - 0.14));

        // Architectural key & cool rim lighting for crisp faceted plane contrast
        vec3 L1 = normalize(vec3(1.5, 2.2, 2.6));
        vec3 L2 = normalize(vec3(-2.0, -1.0, 1.4));
        float diff1 = max(dot(N, L1), 0.0);
        float diff2 = max(dot(N, L2), 0.0);
        vec3 H1 = normalize(L1 + V);
        float spec = pow(max(dot(N, H1), 0.0), 64.0);

        vec3 obsidian = vec3(0.032, 0.048, 0.105);
        vec3 kleinBlue = vec3(0.0, 0.184, 0.655);
        vec3 cobalt = vec3(0.145, 0.345, 1.0);
        vec3 icePrism = vec3(0.86, 0.94, 1.0);

        // Distinct planar tone per facet
        vec3 col = mix(obsidian, kleinBlue, 0.22 + 0.58 * diff1);
        col += cobalt * (diff2 * 0.26 + fresnel * 0.62);
        col += icePrism * spec * 0.78;
        col += mix(cobalt, icePrism, 0.58) * edgeLine * 0.92;
        col += vec3(0.45, 0.72, 1.0) * innerTri * 0.22;

        // Subtle breathing prism sheen
        float sheen = 0.5 + 0.5 * sin(uTime * 0.9 + vWorldPos.y * 3.0);
        col += cobalt * fresnel * sheen * 0.16;

        float alpha = clamp(0.88 + edgeLine * 0.12 + fresnel * 0.08, 0.0, 0.99);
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

    this.facetProg = createProgram(gl, facetVS, facetFS);
    this.lineProg = createProgram(gl, lineVS, lineFS);
  }

  initBuffers() {
    const gl = this.gl;
    const platonic = buildPlatonicDual(1.06, 1.54);
    this.triCount = platonic.triCount;
    this.dualCount = platonic.dualCount;

    this.triPosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.triPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, platonic.triPos, gl.STATIC_DRAW);

    this.triNormBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.triNormBuf);
    gl.bufferData(gl.ARRAY_BUFFER, platonic.triNorm, gl.STATIC_DRAW);

    this.triBaryBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.triBaryBuf);
    gl.bufferData(gl.ARRAY_BUFFER, platonic.triBary, gl.STATIC_DRAW);

    this.dualPosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dualPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, platonic.dualPos, gl.STATIC_DRAW);

    this.dualColBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dualColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, platonic.dualCol, gl.STATIC_DRAW);

    const rings = buildAstrolabeRings();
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
    if (!gl || !this.facetProg || !this.lineProg) return;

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
    const view = translate(0, 0, -4.9);

    // 1. Draw Inner Faceted Golden-Ratio Icosahedron Crystal
    const crystalModel = mulMat4(rotX(this.rotX), mulMat4(rotY(this.time * 0.22 + this.rotY), rotZ(0.18)));
    const crystalMVP = mulMat4(proj, mulMat4(view, crystalModel));

    gl.useProgram(this.facetProg);
    const posLoc = gl.getAttribLocation(this.facetProg, 'aPos');
    const normLoc = gl.getAttribLocation(this.facetProg, 'aNorm');
    const baryLoc = gl.getAttribLocation(this.facetProg, 'aBary');

    gl.bindBuffer(gl.ARRAY_BUFFER, this.triPosBuf);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.triNormBuf);
    gl.enableVertexAttribArray(normLoc);
    gl.vertexAttribPointer(normLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.triBaryBuf);
    gl.enableVertexAttribArray(baryLoc);
    gl.vertexAttribPointer(baryLoc, 3, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(gl.getUniformLocation(this.facetProg, 'uMVP'), false, crystalMVP);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.facetProg, 'uModel'), false, crystalModel);
    gl.uniform1f(gl.getUniformLocation(this.facetProg, 'uTime'), this.time);
    gl.drawArrays(gl.TRIANGLES, 0, this.triCount);

    // 2. Draw Co-Rotating Dual Dodecahedron Cage + Golden Rectangles (exact geometric duality!)
    gl.useProgram(this.lineProg);
    const lPosLoc = gl.getAttribLocation(this.lineProg, 'aPos');
    const lColLoc = gl.getAttribLocation(this.lineProg, 'aColor');

    gl.bindBuffer(gl.ARRAY_BUFFER, this.dualPosBuf);
    gl.enableVertexAttribArray(lPosLoc);
    gl.vertexAttribPointer(lPosLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.dualColBuf);
    gl.enableVertexAttribArray(lColLoc);
    gl.vertexAttribPointer(lColLoc, 4, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uMVP'), false, crystalMVP);
    gl.drawArrays(gl.LINES, 0, this.dualCount);

    // 3. Draw Outer Counter-Rotating Precision Astrolabe Rings & Axes
    const ringModel = mulMat4(rotX(this.rotX * 0.78), rotY(-this.time * 0.11 + this.rotY * 0.7));
    const ringMVP = mulMat4(proj, mulMat4(view, ringModel));

    gl.bindBuffer(gl.ARRAY_BUFFER, this.ringPosBuf);
    gl.vertexAttribPointer(lPosLoc, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ringColBuf);
    gl.vertexAttribPointer(lColLoc, 4, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uMVP'), false, ringMVP);
    gl.drawArrays(gl.LINES, 0, this.ringCount);
  }
}
