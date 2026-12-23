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

  // Precision Optical Lock-In (high-tech interferometer phase-lock + subtle holographic beat)
  playResonance() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    // Clean bandpass shaper for surgical optical-instrument character
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(860, t);
    bp.Q.setValueAtTime(1.1, t);
    bp.connect(ctx.destination);

    // 1. Crisp two-step optical rangefinder phase-lock micro-pulses
    const pulses = [
      { delay: 0.0,   f0: 480, f1: 720, dur: 0.045, peak: 0.020 },
      { delay: 0.062, f0: 720, f1: 960, dur: 0.075, peak: 0.022 },
    ];

    pulses.forEach(({ delay, f0, f1, dur, peak }) => {
      const start = t + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, start);
      osc.frequency.exponentialRampToValueAtTime(f1, start + dur);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peak, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.02);

      osc.connect(gain);
      gain.connect(bp);
      osc.start(start);
      osc.stop(start + dur + 0.03);
    });

    // 2. Subtle holographic interference tail (320Hz + 322.8Hz beating phase shimmer)
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(680, t);
    lp.connect(ctx.destination);

    [320.0, 322.8].forEach((freq) => {
      const start = t + 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.011, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.62);

      osc.connect(gain);
      gain.connect(lp);
      osc.start(start);
      osc.stop(start + 0.66);
    });
  }
}
