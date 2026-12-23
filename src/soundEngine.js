/**
 * Balanced Acoustic Precision Engine (Web Audio API)
 * Warm, pure, museum-grade middle-register acoustics (felt-piano / glass warmth):
 *  - Button UI clicks: silent
 *  - Grid detent: clean, soft tactile click (360Hz -> 150Hz pure sine)
 *  - Calibration resonance: warm pure-sine fifth (C4 261.63Hz + G4 392.00Hz)
 */
export class SoundEngine {
  constructor() {
    this.enabled = false;
    this.ctx = null;
    this.lastTickTime = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.ensureContext();
    }
    return this.enabled;
  }

  // Clean, soft felt/wood tactile detent when a vector snaps to grid
  playDetent() {
    if (!this.enabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastTickTime < 65) return;
    this.lastTickTime = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, t);
    osc.frequency.exponentialRampToValueAtTime(150, t + 0.026);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(750, t);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.024, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.038);
  }

  // Button click audio intentionally muted
  playUIClick() {}

  // Dense, zero-tolerance neodymium/titanium magnetic snap ("pa-da", < 40ms, bone-dry)
  playResonance() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const triggerMicroSnap = (offset, bodyF0, bodyF1, edgeFreq, bodyGain, edgeGain) => {
      const start = t + offset;

      // Dense solid-mass impact impulse (8-12ms, zero tonal tail)
      const osc = ctx.createOscillator();
      const gBody = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(bodyF0, start);
      osc.frequency.exponentialRampToValueAtTime(bodyF1, start + 0.011);

      gBody.gain.setValueAtTime(0.0001, start);
      gBody.gain.linearRampToValueAtTime(bodyGain, start + 0.0012);
      gBody.gain.exponentialRampToValueAtTime(0.0001, start + 0.014);

      osc.connect(gBody);
      gBody.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.018);

      // Razor-tight metallic/ceramic zero-tolerance contact click (5ms filtered impulse)
      const bufLen = Math.floor(ctx.sampleRate * 0.006);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufLen, 3.0);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(edgeFreq, start);
      bp.Q.setValueAtTime(2.6, start);

      const gEdge = ctx.createGain();
      gEdge.gain.setValueAtTime(edgeGain, start);
      gEdge.gain.exponentialRampToValueAtTime(0.0001, start + 0.0065);

      src.connect(bp);
      bp.connect(gEdge);
      gEdge.connect(ctx.destination);
      src.start(start);
    };

    // Double-contact zero-tolerance magnetic latch: "pa" (0ms) -> "da" (16ms)
    triggerMicroSnap(0.0,   190, 68,  3200, 0.055, 0.055);
    triggerMicroSnap(0.016, 280, 95,  2550, 0.075, 0.075);
  }
}
