((root) => {
  'use strict';

  /**
   * Synthesizes original frozen-ambient background music and crystalline SFX via Web Audio API.
   * Respects browser autoplay policies and separate Music / SFX volume levels.
   */
  class CryoAudio {
    constructor() {
      this.enabled = true;
      this.musicVolume = 0.35;
      this.sfxVolume = 0.7;
      this.ctx = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.musicTimer = null;
      this.musicStep = 0;
      this.musicStarted = false;
      this._pendingTimers = new Set();
    }

    _ensureContext() {
      if (!this.enabled || typeof window === 'undefined') {
        return null;
      }
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          this.musicGain = this.ctx.createGain();
          this.sfxGain = this.ctx.createGain();
          this.musicGain.gain.value = this.musicVolume * 0.25;
          this.sfxGain.gain.value = this.sfxVolume;
          this.musicGain.connect(this.ctx.destination);
          this.sfxGain.connect(this.ctx.destination);
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.ctx && !this.musicStarted && this.musicVolume > 0) {
        this.startMusic();
      }
      return this.ctx;
    }

    _scheduleTimeout(fn, delayMs) {
      if (typeof window === 'undefined') {
        return;
      }
      const id = window.setTimeout(() => {
        this._pendingTimers.delete(id);
        fn();
      }, delayMs);
      this._pendingTimers.add(id);
    }

    stopPendingEffects() {
      if (typeof window === 'undefined') {
        return;
      }
      for (const id of this._pendingTimers) {
        window.clearTimeout(id);
      }
      this._pendingTimers.clear();
    }

    setMusicVolume(vol) {
      const numeric = Number(vol);
      this.musicVolume = Number.isFinite(numeric) ? Math.max(0, Math.min(1, numeric)) : 0.35;
      if (this.musicGain && this.ctx) {
        this.musicGain.gain.setTargetAtTime(
          this.enabled ? this.musicVolume * 0.25 : 0,
          this.ctx.currentTime,
          0.05
        );
      }
      if (this.musicVolume > 0 && this.enabled && this.ctx && !this.musicStarted) {
        this.startMusic();
      }
    }

    setSfxVolume(vol) {
      const numeric = Number(vol);
      this.sfxVolume = Number.isFinite(numeric) ? Math.max(0, Math.min(1, numeric)) : 0.7;
      if (this.sfxGain && this.ctx) {
        this.sfxGain.gain.setTargetAtTime(
          this.enabled ? this.sfxVolume : 0,
          this.ctx.currentTime,
          0.05
        );
      }
    }

    setEnabled(flag) {
      this.enabled = Boolean(flag);
      if (!this.enabled) {
        this.stopPendingEffects();
      }
      if (this.musicGain && this.ctx) {
        this.musicGain.gain.setTargetAtTime(
          this.enabled ? this.musicVolume * 0.25 : 0,
          this.ctx.currentTime,
          0.05
        );
      }
      if (this.sfxGain && this.ctx) {
        this.sfxGain.gain.setTargetAtTime(
          this.enabled ? this.sfxVolume : 0,
          this.ctx.currentTime,
          0.05
        );
      }
    }

    startMusic() {
      if (this.musicStarted || typeof window === 'undefined') {
        return;
      }
      this.musicStarted = true;
      const scale = [293.66, 349.23, 440.0, 523.25, 440.0, 392.0, 349.23, 329.63];

      this.musicTimer = window.setInterval(() => {
        if (!this.enabled || this.musicVolume <= 0 || !this.ctx || !this.musicGain) {
          return;
        }
        if (typeof document !== 'undefined' && document.hidden) {
          return;
        }
        if (this.ctx.state !== 'running') {
          return;
        }
        const now = this.ctx.currentTime;
        const freq = scale[this.musicStep % scale.length];
        this.musicStep += 1;

        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        env.gain.setValueAtTime(0.0001, now);
        env.gain.exponentialRampToValueAtTime(0.18, now + 0.18);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);

        osc.connect(env);
        env.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 1.0);
      }, 850);
    }

    stopMusic() {
      this.stopPendingEffects();
      if (this.musicTimer !== null && typeof window !== 'undefined') {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      this.musicStarted = false;
    }

    playChime(frequency = 660, duration = 0.08, gainPeak = 0.05, type = 'sine') {
      const ctx = this._ensureContext();
      if (!ctx || !this.sfxGain || this.sfxVolume <= 0) {
        return;
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(80, frequency * 1.15), now + duration);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playBeadLaunch() {
      this.playChime(740, 0.09, 0.06, 'sine');
    }

    playBeadEject() {
      this.playChime(480, 0.08, 0.05, 'triangle');
    }

    playBeadCycle(value = 1) {
      this.playChime(560 + value * 45, 0.05, 0.03, 'sine');
    }

    playHintPing(active = true) {
      this.playChime(active ? 820 : 540, 0.07, 0.03, 'sine');
    }

    playStarEarned(starIndex = 1) {
      this.playChime(660 + starIndex * 110, 0.14, 0.05, 'sine');
    }

    playBumperHit(combo = 1) {
      this.playChime(540 + Math.min(6, combo) * 85, 0.07, 0.055, 'sine');
    }

    playHazardWarning() {
      this.playChime(380, 0.09, 0.035, 'triangle');
    }

    playFractureHit() {
      this.playChime(190, 0.18, 0.07, 'sawtooth');
    }

    playColumnBalanced() {
      this.playChime(659.25, 0.12, 0.06, 'sine');
      this._scheduleTimeout(() => this.playChime(880, 0.16, 0.06, 'sine'), 75);
    }

    playLevelComplete() {
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((f, idx) => {
        this._scheduleTimeout(() => this.playChime(f, 0.18, 0.065, 'sine'), idx * 95);
      });
    }

    playFailure() {
      const notes = [329.63, 261.63, 196.0];
      notes.forEach((f, idx) => {
        this._scheduleTimeout(() => this.playChime(f, 0.22, 0.06, 'triangle'), idx * 120);
      });
    }

    playVictoryFanfare() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        this._scheduleTimeout(() => {
          this.playChime(freq, 0.24, 0.07, 'sine');
        }, idx * 110);
      });
    }
  }

  /**
   * Asset registry prepared for images, sprites, and sounds in assets/.
   */
  class AssetManager {
    constructor(paths) {
      this.paths = paths;
      this.images = new Map();
      this.sounds = new Map();
    }

    loadImage(key, filename) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          this.images.set(key, img);
          resolve(img);
        };
        img.onerror = () => reject(new Error(`Failed to load image: ${filename}`));
        img.src = `${this.paths.images}${filename}`;
      });
    }

    loadSprite(key, filename) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          this.images.set(key, img);
          resolve(img);
        };
        img.onerror = () => reject(new Error(`Failed to load sprite: ${filename}`));
        img.src = `${this.paths.sprites}${filename}`;
      });
    }

    loadSound(key, filename) {
      const audio = new Audio(`${this.paths.sounds}${filename}`);
      this.sounds.set(key, audio);
      return audio;
    }

    getImage(key) {
      return this.images.get(key) || null;
    }

    getSound(key) {
      return this.sounds.get(key) || null;
    }
  }

  const exported = Object.freeze({
    CryoAudio,
    AssetManager
  });

  root.CryoModules = root.CryoModules || {};
  root.CryoModules.Audio = exported;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
