/**
 * Balanced Acoustic Precision & Solemn Cello Chamber Engine (Web Audio API)
 *  - Master Bus: perceptual volume curve (localStorage persisted) -> DynamicsCompressorNode Limiter
 *  - Button UI clicks: silent
 *  - Grid detent: clean, soft tactile click (360Hz -> 150Hz pure sine) [LOCKED]
 *  - Calibration resonance: 1.1s transparent crystal bloom at 60% gain [LOCKED]
 *  - Ambient Cello Score: airy, breathing D-major9 chamber cello phrases with hall reverb
 */

const CELLO_PHRASES = [
  [146.83, 220.0, 329.63],   // D3 + A3 + E4 (open fifth + airy ninth)
  [110.0,  220.0, 293.66],   // A2 + A3 + D4 (calm suspension)
  [123.47, 185.0, 293.66],   // B2 + F#3 + D4 (warm luminous lift)
  [98.0,   146.83, 220.0],   // G2 + D3 + A3 (spacious open horizon)
];

const VOL_STORAGE_KEY = 'eigen_gallery_audio_vol';

export class SoundEngine {
  constructor() {
    this.enabled = false;
    this.ctx = null;
    this.lastTickTime = 0;

    // Load saved user volume preference (0..1, default 0.60)
    let saved = 0.6;
    try {
      const raw = localStorage.getItem(VOL_STORAGE_KEY);
      if (raw !== null) {
        const parsed = parseFloat(raw);
        if (!Number.isNaN(parsed)) saved = Math.max(0, Math.min(1, parsed));
      }
    } catch {}
    this.volume = saved;

    // Master & Cello buses
    this.masterGain = null;
    this.limiter = null;
    this.celloMaster = null;
    this.celloReverb = null;
    this.celloTimer = null;
    this.chordIndex = 0;

    // Auto-resume suspended Web Audio on iOS/iPadOS when returning from background
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.enabled && this.ctx?.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    });
  }

  // Perceptual loudness curve: 0.60 maps cleanly to ~1.0x reference gain,
  // 1.00 gives generous boost for quiet 50% OS systems, 0.25 tames 90% OS systems.
  computeMasterGainValue(v) {
    if (v <= 0.001) return 0.0001;
    return Math.pow(v / 0.6, 1.75);
  }

  getVolume() {
    return this.volume;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    try {
      localStorage.setItem(VOL_STORAGE_KEY, this.volume.toFixed(2));
    } catch {}
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(this.computeMasterGainValue(this.volume), now, 0.04);
    }
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    if (this.ctx && !this.masterGain) {
      this.initMasterBus();
    }
    return this.ctx;
  }

  // Master Bus: Master Gain -> Soft DynamicsCompressorNode Limiter -> Speakers
  initMasterBus() {
    const ctx = this.ctx;
    this.masterGain = ctx.createGain();
    const initVal = this.computeMasterGainValue(this.volume);
    this.masterGain.gain.value = initVal;
    this.masterGain.gain.setValueAtTime(initVal, ctx.currentTime);

    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.setValueAtTime(-14, ctx.currentTime);
    this.limiter.knee.setValueAtTime(18, ctx.currentTime);
    this.limiter.ratio.setValueAtTime(4, ctx.currentTime);
    this.limiter.attack.setValueAtTime(0.015, ctx.currentTime);
    this.limiter.release.setValueAtTime(0.25, ctx.currentTime);

    this.masterGain.connect(this.limiter);
    this.limiter.connect(ctx.destination);
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.ensureContext();
      this.startCelloAmbience();
    } else {
      this.stopCelloAmbience();
    }
    return this.enabled;
  }

  // =========================================================================
  // Airy, Breathing Ambient Cello Ensemble (with 1.4s phrase breath)
  // =========================================================================
  initCelloBus() {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || this.celloMaster) return;

    this.celloMaster = ctx.createGain();
    this.celloMaster.gain.value = 0.0001;
    this.celloMaster.gain.setValueAtTime(0.0001, ctx.currentTime);

    const masterLP = ctx.createBiquadFilter();
    masterLP.type = 'lowpass';
    masterLP.frequency.setValueAtTime(1250, ctx.currentTime);
    masterLP.Q.setValueAtTime(0.5, ctx.currentTime);

    // Procedural 3.0s Stereo Ethereal Hall Impulse Response
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * 3.0);
    const impulse = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const decay = Math.pow(1 - i / len, 2.4);
        const white = (Math.random() * 2 - 1) * decay;
        prev = prev * 0.72 + white * 0.28;
        data[i] = prev;
      }
    }

    this.celloReverb = ctx.createConvolver();
    this.celloReverb.buffer = impulse;

    const dryGain = ctx.createGain();
    dryGain.gain.setValueAtTime(0.24, ctx.currentTime);
    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.92, ctx.currentTime);

    this.celloMaster.connect(masterLP);
    masterLP.connect(dryGain);
    masterLP.connect(this.celloReverb);
    this.celloReverb.connect(wetGain);

    dryGain.connect(this.masterGain);
    wetGain.connect(this.masterGain);
  }

  startCelloAmbience() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.initCelloBus();

    const now = ctx.currentTime;
    this.celloMaster.gain.cancelScheduledValues(now);
    this.celloMaster.gain.value = 0.0001;
    this.celloMaster.gain.setValueAtTime(0.0001, now);
    this.celloMaster.gain.linearRampToValueAtTime(0.018, now + 2.0);

    this.chordIndex = 0;
    this.scheduleCelloChord();
    if (this.celloTimer) clearInterval(this.celloTimer);
    this.celloTimer = setInterval(() => {
      if (this.enabled) this.scheduleCelloChord();
    }, 5800);
  }

  stopCelloAmbience() {
    if (this.celloTimer) {
      clearInterval(this.celloTimer);
      this.celloTimer = null;
    }
    if (!this.ctx || !this.celloMaster) return;
    const now = this.ctx.currentTime;
    this.celloMaster.gain.cancelScheduledValues(now);
    this.celloMaster.gain.setValueAtTime(Math.max(0.0001, this.celloMaster.gain.value), now);
    this.celloMaster.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
  }

  scheduleCelloChord() {
    const ctx = this.ctx;
    if (!ctx || !this.celloMaster) return;

    const chord = CELLO_PHRASES[this.chordIndex % CELLO_PHRASES.length];
    this.chordIndex++;
    const now = ctx.currentTime;
    const dur = 4.35;

    chord.forEach((freq, idx) => {
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = 'triangle';
      oscB.type = 'sine';
      oscA.frequency.setValueAtTime(freq, now);
      oscB.frequency.setValueAtTime(freq * (idx === 2 ? 2 : 1), now);
      oscA.detune.setValueAtTime(-3.0, now);
      oscB.detune.setValueAtTime(+3.0, now);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(4.2 + idx * 0.2, now);
      lfoGain.gain.setValueAtTime(freq * 0.0018, now);
      lfo.connect(lfoGain);
      lfoGain.connect(oscA.frequency);

      const voiceFilter = ctx.createBiquadFilter();
      voiceFilter.type = 'lowpass';
      voiceFilter.frequency.setValueAtTime(idx === 0 ? 480 : 980, now);
      voiceFilter.Q.setValueAtTime(0.8, now);

      const start = now + idx * 0.14;
      const voiceGain = ctx.createGain();
      const peak = idx === 0 ? 0.20 : idx === 1 ? 0.15 : 0.09;
      voiceGain.gain.setValueAtTime(0.0001, start);
      voiceGain.gain.linearRampToValueAtTime(peak, start + 1.15);
      voiceGain.gain.exponentialRampToValueAtTime(peak * 0.55, start + 2.7);
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      oscA.connect(voiceFilter);
      oscB.connect(voiceFilter);
      voiceFilter.connect(voiceGain);
      voiceGain.connect(this.celloMaster);

      oscA.start(start);
      oscB.start(start);
      lfo.start(start);

      oscA.stop(start + dur + 0.08);
      oscB.stop(start + dur + 0.08);
      lfo.stop(start + dur + 0.08);
    });
  }

  // =========================================================================
  // Tactile Interaction Acoustics (Routed Through Master Bus & Limiter)
  // =========================================================================

  playDetent() {
    if (!this.enabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastTickTime < 65) return;
    this.lastTickTime = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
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
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.038);
  }

  playUIClick() {}

  playResonance() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3200, t);
    filter.connect(this.masterGain);

    const voices = [
      { freq: 293.66, peak: 0.0096, delay: 0.0,   attack: 0.029, hold: 0.39, release: 1.06 },
      { freq: 440.0,  peak: 0.0120, delay: 0.033, attack: 0.024, hold: 0.42, release: 1.10 },
      { freq: 659.25, peak: 0.0084, delay: 0.066, attack: 0.021, hold: 0.44, release: 1.14 },
      { freq: 880.0,  peak: 0.0036, delay: 0.097, attack: 0.019, hold: 0.33, release: 0.96 },
    ];

    voices.forEach(({ freq, peak, delay, attack, hold, release }) => {
      const start = t + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(peak, start + attack);
      gain.gain.exponentialRampToValueAtTime(peak * 0.42, start + hold);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + release);

      osc.connect(gain);
      gain.connect(filter);
      osc.start(start);
      osc.stop(start + release + 0.04);
    });
  }
}
