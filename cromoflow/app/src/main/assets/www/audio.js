/* ==========================================================
   ChronoFlow — Web Audio API Synthesized Sound Engine
   Zero external audio files needed — works 100% offline.
   ========================================================== */

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.loopTimer = null;
    this.isLooping = false;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(tone = 'chime', volume = 0.75) {
    const ctx = this.ensureContext();
    if (!ctx || volume <= 0) return;

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(Math.min(Math.max(volume, 0), 1) * 0.45, now);
    masterGain.connect(ctx.destination);

    switch (tone) {
      case 'chime':
        this._playNote(ctx, masterGain, 523.25, now, 0.45, 'sine', 0.9);
        this._playNote(ctx, masterGain, 659.25, now + 0.16, 0.5, 'sine', 0.85);
        this._playNote(ctx, masterGain, 783.99, now + 0.32, 0.75, 'sine', 0.9);
        this._playNote(ctx, masterGain, 1046.5, now + 0.48, 0.95, 'triangle', 0.45);
        break;

      case 'sunrise':
        [392.0, 493.88, 587.33, 783.99, 987.77].forEach((freq, i) => {
          this._playNote(ctx, masterGain, freq, now + i * 0.14, 0.9, 'sine', 0.55);
        });
        break;

      case 'beep':
        [0, 0.16, 0.5, 0.66].forEach((offset) => {
          this._playNote(ctx, masterGain, 880, now + offset, 0.11, 'square', 0.38);
        });
        break;

      case 'zen':
        this._playNote(ctx, masterGain, 261.63, now, 1.8, 'sine', 0.95);
        this._playNote(ctx, masterGain, 523.25, now, 1.35, 'sine', 0.45);
        this._playNote(ctx, masterGain, 783.99, now, 0.9, 'sine', 0.2);
        break;

      case 'radar':
        for (let i = 0; i < 4; i++) {
          this._playNote(ctx, masterGain, i % 2 === 0 ? 960 : 1240, now + i * 0.2, 0.16, 'sawtooth', 0.35);
        }
        break;

      default:
        this._playNote(ctx, masterGain, 659.25, now, 0.5, 'sine', 0.8);
        break;
    }
  }

  _playNote(ctx, destination, freq, startTime, duration, type = 'sine', peak = 0.8) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peak, startTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.04);
  }

  startAlarmLoop(tone = 'chime', volume = 0.75) {
    this.stopAlarmLoop();
    this.isLooping = true;
    const intervalMs = tone === 'zen' ? 2100 : tone === 'radar' ? 1200 : tone === 'beep' ? 1300 : 1750;

    this.playTone(tone, volume);
    this.loopTimer = setInterval(() => {
      if (!this.isLooping) return;
      this.playTone(tone, volume);
    }, intervalMs);
  }

  stopAlarmLoop() {
    this.isLooping = false;
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }

  playFocusComplete(tone = 'zen', volume = 0.75) {
    this.playTone(tone, volume);
  }

  playDistractionAlert(volume = 0.65) {
    const ctx = this.ensureContext();
    if (!ctx || volume <= 0) return;
    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(Math.min(Math.max(volume, 0), 1) * 0.3, now);
    masterGain.connect(ctx.destination);
    this._playNote(ctx, masterGain, 440, now, 0.18, 'triangle', 0.8);
    this._playNote(ctx, masterGain, 330, now + 0.2, 0.28, 'triangle', 0.8);
  }
}

window.soundEngine = new SoundEngine();
