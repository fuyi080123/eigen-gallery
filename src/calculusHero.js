import { getWebGLDpr, isCompactViewport, onStableResize } from './viewportUtils.js';

/**
 * Solemn WebGL Holographic 3D Calculus Manifold Sculpture (VOL. 03 Hero Centerpiece)
 * Renders a living differential surface z = f(x, y, t) with Obsidian Core,
 * International Klein Blue (#002FA7) Fresnel iridescence, engraved iso-elevation
 * contour lines, a floating live tangent plane at a moving sample point,
 * and precision orthogonal 3D coordinate axes.
 */

function createShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('CalculusHero shader error:', gl.getShaderInfoLog(shader));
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
    console.error('CalculusHero link error:', gl.getProgramInfoLog(prog));
    return null;
  }
  return prog;
}

// Build circular disk parametric UV grid (radius 1.38) for an architectural manifold sheet
function buildManifoldMesh(radSegs = 46, angSegs = 72) {
  const positions = [];
  const indices = [];
  const R = 1.38;

  // Center vertex
  positions.push(0, 0, 0);
  for (let r = 1; r <= radSegs; r++) {
    const rho = (r / radSegs) * R;
    for (let a = 0; a <= angSegs; a++) {
      const phi = (a / angSegs) * Math.PI * 2;
      positions.push(Math.cos(phi) * rho, 0, Math.sin(phi) * rho);
    }
  }

  // Center fan
  for (let a = 0; a < angSegs; a++) {
    indices.push(0, 1 + a, 1 + a + 1);
  }

  // Concentric rings
  const ringStride = angSegs + 1;
  for (let r = 1; r < radSegs; r++) {
    const row0 = 1 + (r - 1) * ringStride;
    const row1 = 1 + r * ringStride;
    for (let a = 0; a < angSegs; a++) {
      const i0 = row0 + a;
      const i1 = row0 + a + 1;
      const i2 = row1 + a;
      const i3 = row1 + a + 1;
      indices.push(i0, i2, i1);
      indices.push(i1, i2, i3);
    }
  }

  return {
    positions: new Float32Array(positions),
    indices: new Uint16Array(indices),
  };
}

// Static orbital architectural frame & 3D basis axes
function buildArchitectureLines() {
  const verts = [];
  const colors = [];

  const pushLine = (a, b, col) => {
    verts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    colors.push(col[0], col[1], col[2], col[3], col[0], col[1], col[2], col[3]);
  };

  // Equatorial calibration ring & vertical meridian
  const R = 1.62;
  const segs = 96;
  const colKlein = [0.0, 0.184, 0.655, 0.48];
  const colInk = [0.04, 0.06, 0.1, 0.2];
  const colBright = [0.145, 0.345, 1.0, 0.35];

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const c0 = Math.cos(a0) * R, s0 = Math.sin(a0) * R;
    const c1 = Math.cos(a1) * R, s1 = Math.sin(a1) * R;
    pushLine([c0, 0, s0], [c1, 0, s1], colKlein);
    pushLine([c0 * 0.96, s0 * 0.96, 0], [c1 * 0.96, s1 * 0.96, 0], colInk);
    pushLine([0, c0 * 0.88, s0 * 0.88], [0, c1 * 0.88, s1 * 0.88], colBright);
  }

  // Orthogonal axes: x (Klein Blue), y/elevation (Crimson), z (Ink)
  const L = 1.88;
  pushLine([-L, 0, 0], [L, 0, 0], [0.0, 0.184, 0.655, 0.8]);
  pushLine([0, -1.25, 0], [0, 1.35, 0], [0.77, 0.16, 0.28, 0.68]);
  pushLine([0, 0, -L], [0, 0, L], [0.08, 0.1, 0.16, 0.42]);

  // Subtle architectural base grid on y = -0.68
  const gStep = 0.46;
  const gMax = 1.38;
  for (let i = -3; i <= 3; i++) {
    const v = i * gStep;
    pushLine([-gMax, -0.68, v], [gMax, -0.68, v], [0.0, 0.184, 0.655, 0.12]);
    pushLine([v, -0.68, -gMax], [v, -0.68, gMax], [0.0, 0.184, 0.655, 0.12]);
  }

  return {
    positions: new Float32Array(verts),
    colors: new Float32Array(colors),
    count: verts.length / 3,
  };
}

// Analytical surface height & partial derivatives (must mirror vertex shader!)
function surfaceHeight(x, z, t) {
  const r2 = x * x + z * z;
  const env = Math.exp(-0.24 * r2);
  const wave = 0.44 * Math.sin(1.95 * x + t * 0.9) * Math.cos(1.95 * z - t * 0.65);
  const saddle = 0.22 * (x * x - z * z) * env;
  return wave * (0.65 + 0.35 * env) + saddle;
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

export class CalculusHero {
  constructor(canvas) {
    this.canvas = canvas;
    if (!canvas) return;
    this.gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!this.gl) return;

    this.time = 0;
    this.targetRotX = 0.56;
    this.targetRotY = 0.42;
    this.rotX = 0.56;
    this.rotY = 0.42;
    this.scrollTilt = 0;

    // Reusable dynamic tangent-plane line buffers (no per-frame GC allocation)
    this.dynPos = new Float32Array(12 * 2 * 3);
    this.dynCol = new Float32Array(12 * 2 * 4);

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
        this.targetRotY = 0.42 + nx * 0.65;
        this.targetRotX = 0.54 + ny * 0.34;
      },
      { passive: true }
    );
  }

  initPrograms() {
    const gl = this.gl;

    const surfaceVS = `
      precision highp float;
      attribute vec3 aPos;
      uniform mat4 uMVP;
      uniform mat4 uModel;
      uniform float uTime;

      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vElev;
      varying vec2 vXZ;

      float evalH(float x, float z, float t) {
        float r2 = x * x + z * z;
        float env = exp(-0.24 * r2);
        float wave = 0.44 * sin(1.95 * x + t * 0.9) * cos(1.95 * z - t * 0.65);
        float saddle = 0.22 * (x * x - z * z) * env;
        return wave * (0.65 + 0.35 * env) + saddle;
      }

      void main() {
        float x = aPos.x;
        float z = aPos.z;
        float y = evalH(x, z, uTime);
        vec3 p = vec3(x, y, z);

        float eps = 0.015;
        float hx = (evalH(x + eps, z, uTime) - evalH(x - eps, z, uTime)) / (2.0 * eps);
        float hz = (evalH(x, z + eps, uTime) - evalH(x, z - eps, uTime)) / (2.0 * eps);
        vec3 n = normalize(vec3(-hx, 1.0, -hz));

        vNormal = normalize((uModel * vec4(n, 0.0)).xyz);
        vWorldPos = (uModel * vec4(p, 1.0)).xyz;
        vElev = y;
        vXZ = vec2(x, z);
        gl_Position = uMVP * vec4(p, 1.0);
      }
    `;

    const surfaceFS = `
      precision highp float;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vElev;
      varying vec2 vXZ;
      uniform float uTime;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vec3(0.0, 0.0, 4.65) - vWorldPos);
        if (dot(N, V) < 0.0) N = -N;
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.35);

        // Disciplined museum-grade palette: Deep Obsidian Core + Klein Blue (#002FA7) + Ice Rim
        vec3 coreColor = vec3(0.032, 0.048, 0.115);
        vec3 kleinBlue = vec3(0.0, 0.184, 0.655);
        vec3 cobaltRim = vec3(0.11, 0.32, 0.92);
        vec3 icePrism = vec3(0.82, 0.91, 1.0);

        // Engraved elevation iso-contours (topographic calculus aesthetic)
        float iso = abs(fract(vElev * 7.5 + 0.5) - 0.5);
        float isoLine = 1.0 - smoothstep(0.0, 0.045, iso);

        // Precision coordinate mesh lines
        float gx = abs(fract(vXZ.x * 2.4 + 0.5) - 0.5);
        float gz = abs(fract(vXZ.y * 2.4 + 0.5) - 0.5);
        float gridLine = max(1.0 - smoothstep(0.0, 0.025, gx), 1.0 - smoothstep(0.0, 0.025, gz));

        // Specular architectural key light
        vec3 L = normalize(vec3(1.1, 2.1, 2.4));
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 56.0);

        // Crisp rim line near disk boundary
        float r = length(vXZ);
        float rimLine = smoothstep(1.32, 1.375, r);

        vec3 col = mix(coreColor, kleinBlue, smoothstep(0.12, 0.85, 1.0 - ndotv));
        col += cobaltRim * fresnel * 0.68;
        col += icePrism * pow(fresnel, 4.2) * 0.55;
        col += icePrism * spec * 0.52;
        col += vec3(0.32, 0.62, 1.0) * isoLine * (0.22 + 0.24 * fresnel);
        col += vec3(0.14, 0.36, 0.88) * gridLine * 0.14;
        col += icePrism * rimLine * 0.38;

        float alpha = clamp(0.84 + fresnel * 0.14 + isoLine * 0.08, 0.0, 0.97);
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

    this.surfaceProg = createProgram(gl, surfaceVS, surfaceFS);
    this.lineProg = createProgram(gl, lineVS, lineFS);
  }

  initBuffers() {
    const gl = this.gl;
    const compact = isCompactViewport();
    const mesh = buildManifoldMesh(compact ? 30 : 42, compact ? 48 : 68);
    this.meshCount = mesh.indices.length;

    this.meshPosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.meshPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);

    this.meshIdxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.meshIdxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);

    const lines = buildArchitectureLines();
    this.lineCount = lines.count;

    this.linePosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.linePosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, lines.positions, gl.STATIC_DRAW);

    this.lineColBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, lines.colors, gl.STATIC_DRAW);

    this.dynPosBuf = gl.createBuffer();
    this.dynColBuf = gl.createBuffer();
  }

  updateTangentFrame() {
    const t = this.time;
    const px = 0.56 * Math.cos(t * 0.42);
    const pz = 0.56 * Math.sin(t * 0.34);
    const py = surfaceHeight(px, pz, t);

    const eps = 0.015;
    const fx = (surfaceHeight(px + eps, pz, t) - surfaceHeight(px - eps, pz, t)) / (2 * eps);
    const fz = (surfaceHeight(px, pz + eps, t) - surfaceHeight(px, pz - eps, t)) / (2 * eps);

    const s = 0.36;
    const pt = (dx, dz) => [px + dx, py + fx * dx + fz * dz + 0.012, pz + dz];
    const c0 = pt(-s, -s);
    const c1 = pt(s, -s);
    const c2 = pt(s, s);
    const c3 = pt(-s, s);
    const center = pt(0, 0);

    // Normal vector
    const nLen = Math.hypot(-fx, 1, -fz);
    const normEnd = [
      center[0] + (-fx / nLen) * 0.55,
      center[1] + (1 / nLen) * 0.55,
      center[2] + (-fz / nLen) * 0.55,
    ];
    // Partial derivative vectors
    const txEnd = pt(0.55, 0);
    const tzEnd = pt(0, 0.55);
    // Drop vertical stem to base grid
    const dropEnd = [px, -0.68, pz];

    let vp = 0;
    let cp = 0;
    const addSeg = (a, b, col) => {
      this.dynPos[vp++] = a[0]; this.dynPos[vp++] = a[1]; this.dynPos[vp++] = a[2];
      this.dynPos[vp++] = b[0]; this.dynPos[vp++] = b[1]; this.dynPos[vp++] = b[2];
      for (let k = 0; k < 2; k++) {
        this.dynCol[cp++] = col[0]; this.dynCol[cp++] = col[1];
        this.dynCol[cp++] = col[2]; this.dynCol[cp++] = col[3];
      }
    };

    const colPlane = [0.15, 0.36, 1.0, 0.92];
    const colCrimson = [0.77, 0.16, 0.28, 0.95];
    const colIce = [0.92, 0.96, 1.0, 0.9];
    const colStem = [0.0, 0.184, 0.655, 0.45];

    // Tangent plane frame + crosshair
    addSeg(c0, c1, colPlane);
    addSeg(c1, c2, colPlane);
    addSeg(c2, c3, colPlane);
    addSeg(c3, c0, colPlane);
    addSeg(pt(-s, 0), pt(s, 0), [0.15, 0.36, 1.0, 0.42]);
    addSeg(pt(0, -s), pt(0, s), [0.15, 0.36, 1.0, 0.42]);

    // Partial derivatives & normal vector
    addSeg(center, txEnd, colPlane);
    addSeg(center, tzEnd, colCrimson);
    addSeg(center, normEnd, colIce);
    addSeg(center, dropEnd, colStem);

    return vp / 3;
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
    this.scrollTilt = Math.min(1.2, scrollY / Math.max(1, window.innerHeight));
  }

  render(dt) {
    const gl = this.gl;
    if (!gl || !this.surfaceProg || !this.lineProg) return;

    this.time += dt;
    const alpha = 1 - Math.exp(-5.5 * dt);
    this.rotX += (this.targetRotX + this.scrollTilt * 0.32 - this.rotX) * alpha;
    this.rotY += (this.targetRotY - this.rotY) * alpha;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const proj = perspective((38 * Math.PI) / 180, aspect, 0.1, 40);
    const view = translate(0, -0.05, -4.65);

    const model = mulMat4(rotX(this.rotX), rotY(this.time * 0.16 + this.rotY));
    const mvp = mulMat4(proj, mulMat4(view, model));

    // 1. Draw Differential Surface Manifold
    gl.useProgram(this.surfaceProg);
    const posLoc = gl.getAttribLocation(this.surfaceProg, 'aPos');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.meshPosBuf);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.meshIdxBuf);

    gl.uniformMatrix4fv(gl.getUniformLocation(this.surfaceProg, 'uMVP'), false, mvp);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.surfaceProg, 'uModel'), false, model);
    gl.uniform1f(gl.getUniformLocation(this.surfaceProg, 'uTime'), this.time);

    gl.drawElements(gl.TRIANGLES, this.meshCount, gl.UNSIGNED_SHORT, 0);

    // 2. Draw Live Tangent Plane & Normal Vector on the same model transform
    const dynCount = this.updateTangentFrame();
    gl.useProgram(this.lineProg);
    const lPosLoc = gl.getAttribLocation(this.lineProg, 'aPos');
    const lColLoc = gl.getAttribLocation(this.lineProg, 'aColor');

    gl.bindBuffer(gl.ARRAY_BUFFER, this.dynPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.dynPos, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(lPosLoc);
    gl.vertexAttribPointer(lPosLoc, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.dynColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.dynCol, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(lColLoc);
    gl.vertexAttribPointer(lColLoc, 4, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uMVP'), false, mvp);
    gl.drawArrays(gl.LINES, 0, dynCount);

    // 3. Draw Outer Orbital Architecture & 3D Axes
    gl.bindBuffer(gl.ARRAY_BUFFER, this.linePosBuf);
    gl.vertexAttribPointer(lPosLoc, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineColBuf);
    gl.vertexAttribPointer(lColLoc, 4, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uMVP'), false, mvp);
    gl.drawArrays(gl.LINES, 0, this.lineCount);
  }
}
