// Procedural sound effects (Web Audio). No audio files needed for the prototype.
// Every sound can be positioned in 3D; real recorded sounds can replace these later.

export class Sfx {
  constructor(cfg) {
    this.cfg = cfg.audio;
    this.ctx = null;
    this.siren = null;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.cfg.masterVolume;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp);
    comp.connect(ctx.destination);
    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this._ambience();
  }

  get ready() { return !!this.ctx; }

  setListener(camera) {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    const p = camera.position;
    const f = camera.getWorldDirection(this._fwd || (this._fwd = camera.position.clone()));
    if (l.positionX) {
      l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
      l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z;
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else {
      l.setPosition(p.x, p.y, p.z);
      l.setOrientation(f.x, f.y, f.z, 0, 1, 0);
    }
  }

  _dest(pos) {
    if (!pos) return this.master;
    const p = this.ctx.createPanner();
    p.panningModel = 'equalpower';
    p.distanceModel = 'inverse';
    p.refDistance = 1.5;
    p.rolloffFactor = 1.1;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; }
    else p.setPosition(pos.x, pos.y, pos.z);
    p.connect(this.master);
    return p;
  }

  _tone({ freq, freq2, dur, type = 'sine', gain = 0.3, attack = 0.004, dest, delay = 0 }) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freq2) o.frequency.exponentialRampToValueAtTime(Math.max(1, freq2), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  _noise({ dur, freq = 1000, freq2, q = 1, type = 'bandpass', gain = 0.3, attack = 0.003, dest, delay = 0 }) {
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter();
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (freq2) f.frequency.exponentialRampToValueAtTime(freq2, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.master);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }

  impact(surface, speed, pos) {
    if (!this.ctx) return;
    const k = Math.min(1, speed / 7);
    const v = 0.05 + k * 0.4;
    const dest = this._dest(pos);
    const r = 0.9 + Math.random() * 0.2;
    switch (surface) {
      case 'glass':
        this._tone({ freq: 2600 * r, dur: 0.18, type: 'triangle', gain: v * 0.5, dest });
        this._tone({ freq: 4100 * r, dur: 0.1, gain: v * 0.25, dest });
        this._noise({ dur: 0.04, freq: 5000, q: 2, gain: v * 0.4, dest });
        break;
      case 'ceramic':
        this._tone({ freq: 1500 * r, dur: 0.12, type: 'triangle', gain: v * 0.5, dest });
        this._noise({ dur: 0.05, freq: 2500, q: 1.5, gain: v * 0.5, dest });
        break;
      case 'metal':
        this._tone({ freq: 620 * r, dur: 0.35, type: 'triangle', gain: v * 0.35, dest });
        this._tone({ freq: 1530 * r, dur: 0.25, gain: v * 0.2, dest });
        this._noise({ dur: 0.06, freq: 1800, q: 1, gain: v * 0.5, dest });
        break;
      case 'cardboard':
        this._noise({ dur: 0.12, freq: 500, type: 'lowpass', gain: v * 0.9, dest });
        this._tone({ freq: 110 * r, freq2: 70, dur: 0.1, gain: v * 0.5, dest });
        break;
      case 'rubber':
        this._tone({ freq: 160 * r, freq2: 90, dur: 0.12, gain: v * 0.7, dest });
        this._noise({ dur: 0.05, freq: 800, gain: v * 0.2, dest });
        break;
      case 'squeak':
        this._tone({ freq: 900 * r, freq2: 1400 * r, dur: 0.18, type: 'square', gain: v * 0.18, attack: 0.02, dest });
        break;
      case 'plastic':
      default:
        this._noise({ dur: 0.07, freq: 1500, q: 1.2, gain: v * 0.7, dest });
        this._tone({ freq: 420 * r, freq2: 300, dur: 0.07, type: 'triangle', gain: v * 0.3, dest });
    }
  }

  glassWall(speed, pos) {
    if (!this.ctx) return;
    const k = Math.min(1, speed / 8), dest = this._dest(pos);
    this._tone({ freq: 95, freq2: 70, dur: 0.35, gain: 0.25 + k * 0.4, dest });
    this._noise({ dur: 0.12, freq: 380, q: 1.5, gain: 0.2 + k * 0.4, dest });
    this._tone({ freq: 870, dur: 0.9, type: 'sine', gain: 0.02 + k * 0.06, attack: 0.01, dest });
  }

  shatter(pos, surface) {
    if (!this.ctx) return;
    const dest = this._dest(pos);
    this._noise({ dur: 0.35, freq: 4500, freq2: 2500, type: 'highpass', gain: 0.5, dest });
    for (let i = 0; i < 7; i++) {
      this._tone({
        freq: (surface === 'ceramic' ? 1400 : 2400) + Math.random() * 3000,
        dur: 0.08 + Math.random() * 0.15, type: 'triangle', gain: 0.12, dest, delay: Math.random() * 0.18,
      });
    }
  }

  splash(pos) {
    if (!this.ctx) return;
    const dest = this._dest(pos);
    this._noise({ dur: 0.4, freq: 1400, freq2: 350, q: 2, gain: 0.35, dest, delay: 0.04 });
    this._tone({ freq: 300, freq2: 900, dur: 0.12, gain: 0.08, dest, delay: 0.05 });
  }

  pickup() { if (this.ctx) this._tone({ freq: 480, freq2: 720, dur: 0.08, type: 'triangle', gain: 0.08 }); }
  drop() { if (this.ctx) this._tone({ freq: 520, freq2: 340, dur: 0.08, type: 'triangle', gain: 0.07 }); }
  throw(power) {
    if (!this.ctx) return;
    this._noise({ dur: 0.25, freq: 300, freq2: 1600 + power * 1500, q: 1.2, gain: 0.12 + power * 0.2 });
  }
  button() { if (this.ctx) { this._tone({ freq: 1800, dur: 0.03, type: 'square', gain: 0.06 }); this._noise({ dur: 0.03, freq: 3000, gain: 0.1 }); } }
  denied() { if (this.ctx) { this._tone({ freq: 220, dur: 0.12, type: 'square', gain: 0.07 }); this._tone({ freq: 160, dur: 0.18, type: 'square', gain: 0.07, delay: 0.13 }); } }
  footstep(slippery) {
    if (!this.ctx) return;
    this._noise({ dur: 0.08, freq: slippery ? 900 : 260, type: slippery ? 'bandpass' : 'lowpass', gain: slippery ? 0.12 : 0.18 });
    if (slippery) this._tone({ freq: 700, freq2: 1100, dur: 0.1, type: 'sine', gain: 0.03 });
  }
  jump() { if (this.ctx) this._noise({ dur: 0.1, freq: 400, type: 'lowpass', gain: 0.12 }); }
  land(k) { if (this.ctx) { this._noise({ dur: 0.12, freq: 220, type: 'lowpass', gain: 0.15 + k * 0.25 }); } }

  alarm(on) {
    if (!this.ctx) return;
    const c = this.ctx;
    if (on && !this.siren) {
      const o = c.createOscillator(), lfo = c.createOscillator(), lfoGain = c.createGain(), g = c.createGain();
      const f = c.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = 640;
      lfo.frequency.value = 0.8; lfoGain.gain.value = 260;
      lfo.connect(lfoGain); lfoGain.connect(o.frequency);
      f.type = 'lowpass'; f.frequency.value = 2200;
      g.gain.value = 0.0001;
      g.gain.exponentialRampToValueAtTime(0.08, c.currentTime + 0.2);
      o.connect(f); f.connect(g); g.connect(this.master);
      o.start(); lfo.start();
      this.siren = { o, lfo, g };
    } else if (!on && this.siren) {
      const { o, lfo, g } = this.siren;
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.3);
      o.stop(c.currentTime + 0.35); lfo.stop(c.currentTime + 0.35);
      this.siren = null;
    }
  }

  _ambience() {
    const c = this.ctx, v = this.cfg.ambienceVolume;
    const hum = c.createGain(); hum.gain.value = v;
    hum.connect(this.master);
    for (const [f, a] of [[60, 0.5], [120, 0.3], [180, 0.08]]) {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = f; g.gain.value = a;
      o.connect(g); g.connect(hum); o.start();
    }
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
    const g = c.createGain(); g.gain.value = v * 2.2;
    s.connect(f); f.connect(g); g.connect(this.master); s.start();
  }
}
