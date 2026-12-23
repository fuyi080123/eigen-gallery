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

  // Precision Magnetic Hardware Latch (filtered micro-transient + tight metallic cavity resonance)
  playResonance() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    // 1. Ultra-clean 10ms filtered pneumatic/mechanical latch click (noise burst)
    const bufLen = Math.floor(ctx.sampleRate * 0.014);
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      const env = Math.pow(1 - i / bufLen, 2.2);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;

    const clickFilter = ctx.createBiquadFilter();
    clickFilter.type = 'bandpass';
    clickFilter.frequency.setValueAtTime(1850, t);
    clickFilter.Q.setValueAtTime(1.8, t);

    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.065, t);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.015);

    noise.connect(clickFilter);
    clickFilter.connect(clickGain);
    clickGain.connect(ctx.destination);
    noise.start(t);

    // 2. Tight, dry damped metallic-magnetic body lock (0.26s clean decay)
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.setValueAtTime(1200, t);
    bodyFilter.connect(ctx.destination);

    [
      { freq: 220, peak: 0.032, dur: 0.24 },
      { freq: 587.33, peak: 0.010, dur: 0.16 },
    ].forEach(({ freq, peak, dur }) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      osc.connect(g);
      g.connect(bodyFilter);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    });
  }
}
