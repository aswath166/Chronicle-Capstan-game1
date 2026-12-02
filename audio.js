(function (root) {
  "use strict";

  const NS = (root.ChronicleCapstan = root.ChronicleCapstan || {});

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = root.AudioContext || root.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    playTone(freq, duration, type = "triangle", gainPeak = 0.12, endFreq = null) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playRatchetTick(pitchBoost = 0) {
      const base = 260 + pitchBoost * 24;
      this.playTone(base, 0.045, "square", 0.07, base * 0.55);
      this.playTone(base * 2.1, 0.03, "triangle", 0.045, base * 1.3);
    }

    playSealLock() {
      this.playTone(523.25, 0.16, "triangle", 0.13, 523.25);
      setTimeout(() => this.playTone(659.25, 0.22, "sine", 0.12, 659.25), 55);
      setTimeout(() => this.playTone(783.99, 0.28, "sine", 0.11, 783.99), 115);
    }

    playRingAlign() {
      this.playTone(440, 0.14, "sine", 0.1);
      setTimeout(() => this.playTone(660, 0.22, "triangle", 0.11), 65);
      setTimeout(() => this.playTone(880, 0.3, "sine", 0.1), 130);
    }

    playUnlatch() {
      this.playTone(210, 0.09, "sawtooth", 0.06, 120);
    }

    playJump() {
      this.playTone(240, 0.14, "sine", 0.08, 490);
    }

    playLand() {
      this.playTone(135, 0.08, "triangle", 0.07, 65);
    }

    playDockBell() {
      this.playTone(587.33, 0.35, "sine", 0.14);
      setTimeout(() => this.playTone(880, 0.45, "triangle", 0.12), 110);
    }

    playInkHit() {
      this.playTone(170, 0.22, "sawtooth", 0.13, 62);
      this.playTone(115, 0.26, "square", 0.08, 48);
    }

    playSurgeCue() {
      this.playTone(145, 0.28, "sine", 0.08, 195);
    }

    playVictory() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        setTimeout(() => this.playTone(n, 0.34, "triangle", 0.13), idx * 95);
      });
    }

    playDefeat() {
      const notes = [329.63, 277.18, 220.0, 164.81];
      notes.forEach((n, idx) => {
        setTimeout(() => this.playTone(n, 0.35, "sawtooth", 0.09), idx * 115);
      });
    }
  }

  NS.SoundEngine = SoundEngine;
})(window);
