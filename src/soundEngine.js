/**
 * Subdued Acoustic Precision Engine (Web Audio API)
 * Deep, pure, ultra-restrained low-frequency acoustics:
 *  - Button UI clicks: completely silent (disabled by design)
 *  - Grid detent: barely-audible deep muffled magnetic thump (145Hz -> 52Hz pure sine)
 *  - Calibration resonance: slow-breathing deep pure-sine hall fifth (110Hz + 164.8Hz)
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

  // Deep, muffled, barely-there magnetic pulse when a vector snaps to grid
  playDetent() {
    if (!this.enabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastTickTime < 75) return;
    this.lastTickTime = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.036);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, t);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.022, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.048);
  }

  // Button click audio intentionally muted to keep interface serene
  playUIClick() {}

  // Deep, pure, slow-breathing architectural hall resonance (A2 110Hz + E3 164.81Hz)
  playResonance() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, t);
    filter.connect(ctx.destination);

    const voices = [
      { freq: 110.0, peak: 0.034, dur: 2.3 },   // Deep A2 foundation
      { freq: 164.81, peak: 0.018, dur: 2.6 },  // Pure fifth E3 subtle warmth
    ];

    voices.forEach(({ freq, peak, dur }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      // Slow 320ms breath-in so it never startles, followed by silky exponential fade
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(peak, t + 0.32);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      osc.connect(gain);
      gain.connect(filter);
      osc.start(t);
      osc.stop(t + dur + 0.08);
    });
  }
}
