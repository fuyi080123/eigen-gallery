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

  // Single, whisper-quiet architectural crystal tap (zero arpeggio, zero fanfare)
  playResonance() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, t);
    filter.connect(ctx.destination);

    // One poised fundamental (G4 392Hz) + barest whisper of octave sheen (G5 784Hz)
    const voices = [
      { freq: 392.0, peak: 0.014, dur: 0.95 },
      { freq: 784.0, peak: 0.0028, dur: 0.45 },
    ];

    voices.forEach(({ freq, peak, dur }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(peak, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      osc.connect(gain);
      gain.connect(filter);
      osc.start(t);
      osc.stop(t + dur + 0.04);
    });
  }
}
