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

  /** Destination for sounds heard through the glass. */
  muffled(pos, cutoff = 1500) {
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = cutoff;
    f.connect(this._dest(pos));
    return f;
  }

  /** Babble: one blip per syllable, pitched per character. */
  voice(v, text, pos) {
    if (!this.ctx) return;
    const dest = this.muffled(pos, 1700), shout = text === text.toUpperCase() ? 1.35 : 1;
    const n = Math.min(26, Math.max(2, Math.round(text.length / 3.2)));
    let t = 0;
    for (let i = 0; i < n; i++) {
      const end = i === n - 1 && text.endsWith('?') ? 1.3 : 1;
      const f = v.pitch * shout * end * (0.86 + Math.random() * 0.3), d = (0.07 + Math.random() * 0.06) / v.speed;
      this._tone({ freq: f, freq2: f * (0.9 + Math.random() * 0.2), dur: d * 1.3, type: 'sawtooth', gain: 0.16 * shout, attack: 0.015, dest, delay: t });
      this._tone({ freq: f * (4 + Math.random() * 4), dur: d, type: 'sine', gain: 0.05, attack: 0.015, dest, delay: t });
      t += d * (Math.random() < 0.18 ? 2.2 : 1.25);
    }
  }

  laugh(v, pos) {
    if (!this.ctx) return;
    const dest = this.muffled(pos, 1900);
    for (let i = 0; i < 6; i++) this._tone({ freq: v.pitch * (1.7 - i * 0.08), freq2: v.pitch * 1.1, dur: 0.12, type: 'sawtooth', gain: 0.2, attack: 0.02, dest, delay: i * 0.17 });
  }

  snore(v, pos) {
    if (!this.ctx) return;
    const dest = this.muffled(pos, 700);
    this._noise({ dur: 1.1, freq: 160, freq2: 320, q: 3, gain: 0.5, attack: 0.5, dest });
    this._tone({ freq: v.pitch * 0.5, freq2: v.pitch * 0.62, dur: 1, type: 'sawtooth', gain: 0.1, attack: 0.4, dest });
  }

  dock(pos) { if (this.ctx) { const dest = this._dest(pos); this._tone({ freq: 240, freq2: 120, dur: 0.09, type: 'square', gain: 0.14, dest }); this._tone({ freq: 900, dur: 0.06, type: 'triangle', gain: 0.12, dest, delay: 0.06 }); } }
  ding(pos) { if (this.ctx) { const dest = this._dest(pos); [880, 1320].forEach((f, i) => this._tone({ freq: f, dur: 0.9, gain: 0.22, dest, delay: i * 0.12 })); } }
  beep(pos) { if (this.ctx) this._tone({ freq: 1150, dur: 0.1, type: 'square', gain: 0.16, dest: this._dest(pos) }); }
  vent(pos) { if (this.ctx) this._noise({ dur: 1.6, freq: 5000, freq2: 700, q: 0.6, gain: 0.6, dest: this._dest(pos) }); }
  boom(pos) {
    if (!this.ctx) return;
    const dest = this._dest(pos);
    this._tone({ freq: 130, freq2: 28, dur: 0.9, gain: 0.9, dest });
    this._noise({ dur: 0.7, freq: 900, freq2: 120, type: 'lowpass', gain: 1, dest });
    for (let i = 0; i < 9; i++) this._noise({ dur: 0.12, freq: 500 + Math.random() * 600, q: 3, gain: 0.35, dest, delay: 0.25 + Math.random() * 0.9 }); // splats
  }
  fridge(open, pos) { if (this.ctx) { const dest = this._dest(pos); this._noise({ dur: 0.25, freq: open ? 700 : 300, type: 'lowpass', gain: 0.35, dest }); this._tone({ freq: open ? 180 : 110, freq2: open ? 240 : 70, dur: 0.15, gain: 0.25, dest }); } }
  scan(pos) { if (this.ctx) { const dest = this._dest(pos); for (let i = 0; i < 5; i++) this._tone({ freq: 500 + i * 130, freq2: 900 + i * 130, dur: 0.4, gain: 0.07, dest, delay: i * 0.5 }); } }
  reload(pos) { if (this.ctx) { const dest = this._dest(pos); this._noise({ dur: 0.05, freq: 2200, gain: 0.35, dest }); this._tone({ freq: 340, freq2: 620, dur: 0.12, type: 'square', gain: 0.1, dest, delay: 0.1 }); } }
  servo(pos) { if (this.ctx) this._tone({ freq: 190, freq2: 420, dur: 0.8, type: 'sawtooth', gain: 0.07, attack: 0.1, dest: this.muffled(pos, 1200) }); }
  dart(pos) { if (this.ctx) { const dest = this._dest(pos); this._noise({ dur: 0.16, freq: 1800, freq2: 500, gain: 0.6, dest }); this._tone({ freq: 700, freq2: 160, dur: 0.14, type: 'triangle', gain: 0.3, dest }); } }
  boing(pos) { if (this.ctx) this._tone({ freq: 160, freq2: 520, dur: 0.25, type: 'triangle', gain: 0.25, dest: this._dest(pos) }); }
  hiccup(v, pos) { if (this.ctx) this._tone({ freq: v.pitch * 2, freq2: v.pitch * 5, dur: 0.11, type: 'sawtooth', gain: 0.25, dest: this.muffled(pos, 2000) }); }

  /** Looping rumble of the Virus Machine; mixUpdate makes it rise with heat. */
  mixStart(pos) {
    if (!this.ctx) return;
    this.mixStop();
    const c = this.ctx, g = c.createGain(), o = c.createOscillator(), n = c.createBufferSource(), f = c.createBiquadFilter(), ng = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = 50;
    n.buffer = this.noiseBuf; n.loop = true; f.type = 'bandpass'; f.frequency.value = 400; f.Q.value = 2; ng.gain.value = 0.5;
    g.gain.value = 0.0001; g.gain.exponentialRampToValueAtTime(0.14, c.currentTime + 0.6);
    o.connect(g); n.connect(f); f.connect(ng); ng.connect(g); g.connect(this._dest(pos));
    o.start(); n.start();
    this.mixer = { o, n, g, f };
  }
  mixUpdate(heat, spin) {
    if (!this.mixer) return;
    this.mixer.o.frequency.value = 42 + heat * 80 + spin * 12;
    this.mixer.f.frequency.value = 350 + heat * 900 + 200 * Math.sin(this.ctx.currentTime * (4 + spin * 4));
  }
  mixStop() {
    if (!this.mixer) return;
    const { o, n, g } = this.mixer, t = this.ctx.currentTime;
    g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.0001, t, 0.08); o.stop(t + 0.5); n.stop(t + 0.5);
    this.mixer = null;
  }

  // --- Double Head
  stretch(pos, k) { if (this.ctx) { const dest = this.muffled(pos, 2600); this._tone({ freq: 240 + k * 120, freq2: 420 + k * 260, dur: 0.4, type: 'sawtooth', gain: 0.07, attack: 0.05, dest }); this._noise({ dur: 0.35, freq: 900 + k * 700, freq2: 1500 + k * 900, q: 9, gain: 0.5, attack: 0.05, dest }); } }
  pop(pos) { if (this.ctx) { const dest = this._dest(pos); this._noise({ dur: 0.09, freq: 1400, q: 0.5, gain: 1, dest }); this._tone({ freq: 520, freq2: 90, dur: 0.16, gain: 0.6, dest }); } }
  sniff(pos) { if (this.ctx) { const dest = this.muffled(pos, 3000); for (let i = 0; i < 3; i++) this._noise({ dur: 0.2, freq: 900 + i * 350, freq2: 1500 + i * 350, q: 2, gain: 0.3, attack: 0.08, dest, delay: i * 0.28 }); } }
  sneeze(pos, pitch = 1) { if (this.ctx) { const dest = this._dest(pos); this._noise({ dur: 0.45, freq: 3800, freq2: 900, q: 0.7, gain: 0.9, dest }); this._tone({ freq: 420 * pitch, freq2: 160 * pitch, dur: 0.25, type: 'sawtooth', gain: 0.3, dest }); } }
  scream(v, pos) { if (this.ctx) { const dest = this.muffled(pos, 2600); this._tone({ freq: v.pitch * 2.4, freq2: v.pitch * 3.3, dur: 1.3, type: 'sawtooth', gain: 0.22, attack: 0.05, dest }); this._tone({ freq: v.pitch * 2.5, freq2: v.pitch * 3.2, dur: 1.3, type: 'square', gain: 0.07, attack: 0.05, dest }); } }
  deflate(pos) { if (this.ctx) { const dest = this._dest(pos); this._tone({ freq: 330, freq2: 70, dur: 2, type: 'sawtooth', gain: 0.18, dest }); this._noise({ dur: 2, freq: 1800, freq2: 500, q: 1.5, gain: 0.4, dest }); } }
  thud(pos) { if (this.ctx) { const dest = this._dest(pos); this._tone({ freq: 95, freq2: 45, dur: 0.22, gain: 0.7, dest }); this._noise({ dur: 0.14, freq: 350, type: 'lowpass', gain: 0.6, dest }); } }

  // --- Glitch Spider
  glitch(pos, k = 1) { if (this.ctx) { const dest = this._dest(pos); for (let i = 0; i < 5; i++) this._tone({ freq: 120 + Math.floor(Math.random() * 14) * 140, dur: 0.035, type: 'square', gain: 0.13 * k, attack: 0.001, dest, delay: i * 0.042 }); } }
  modem(pos, k = 1) { if (this.ctx) { const dest = this._dest(pos); [1200, 2200, 1650, 2400, 1080, 1750].forEach((f, i) => this._tone({ freq: f, freq2: f * (i % 2 ? 0.8 : 1.15), dur: 0.11, type: 'square', gain: 0.07 * k, dest, delay: i * 0.09 })); this._noise({ dur: 0.5, freq: 2600, q: 5, gain: 0.25 * k, dest, delay: 0.2 }); } }
  screech(pos) { if (this.ctx) { const dest = this._dest(pos); this._tone({ freq: 2900, freq2: 700, dur: 1, type: 'sawtooth', gain: 0.2, dest }); this._tone({ freq: 3050, freq2: 620, dur: 1, type: 'square', gain: 0.1, dest }); for (let i = 0; i < 12; i++) this._noise({ dur: 0.04, freq: 800 + Math.random() * 4000, q: 4, gain: 0.5, dest, delay: i * 0.075 }); } }
  slam(pos) { if (this.ctx) { const dest = this._dest(pos); this._tone({ freq: 150, freq2: 38, dur: 0.3, gain: 0.85, dest }); this._noise({ dur: 0.1, freq: 2200, q: 0.8, gain: 0.5, dest }); this._tone({ freq: 1400, freq2: 500, dur: 0.06, type: 'square', gain: 0.12, dest }); } }
  legClick(pos) { if (this.ctx) this._noise({ dur: 0.025, freq: 2600 + Math.random() * 1200, q: 3, gain: 0.35, dest: this.muffled(pos, 3600) }); }
  web(pos) { if (this.ctx) { const dest = this._dest(pos); this._noise({ dur: 0.3, freq: 700, freq2: 3800, q: 2, gain: 0.6, dest }); this._tone({ freq: 300, freq2: 1500, dur: 0.14, type: 'square', gain: 0.08, dest }); } }

  // --- power
  powerDown() { if (this.ctx) { this._tone({ freq: 240, freq2: 24, dur: 1.4, type: 'sawtooth', gain: 0.2 }); this._noise({ dur: 0.2, freq: 300, type: 'lowpass', gain: 0.6 }); } }
  powerUp() { if (this.ctx) { this._noise({ dur: 0.12, freq: 1800, gain: 0.4 }); this._tone({ freq: 50, freq2: 130, dur: 0.9, type: 'sawtooth', gain: 0.16, attack: 0.1 }); this._tone({ freq: 880, dur: 0.3, gain: 0.08, delay: 0.5 }); } }

  munch(pos) {
    if (!this.ctx) return;
    const dest = this.muffled(pos, 2400);
    for (let i = 0; i < 3; i++) this._noise({ dur: 0.07, freq: 900 + Math.random() * 700, q: 1.5, gain: 0.35, dest, delay: i * 0.13 });
  }

  knock(pos) {
    if (!this.ctx) return;
    const dest = this._dest(pos);
    this._tone({ freq: 175, freq2: 120, dur: 0.14, gain: 0.45, dest });
    this._noise({ dur: 0.05, freq: 700, q: 1, gain: 0.3, dest });
  }

  glassTap(pos) {
    if (!this.ctx) return;
    const dest = this._dest(pos);
    for (let i = 0; i < 2; i++) {
      this._tone({ freq: 1250, freq2: 1050, dur: 0.07, type: 'triangle', gain: 0.22, dest, delay: i * 0.13 });
      this._noise({ dur: 0.03, freq: 2600, gain: 0.2, dest, delay: i * 0.13 });
    }
  }

  hatch(pos) {
    if (!this.ctx) return;
    const dest = this._dest(pos);
    this._noise({ dur: 0.35, freq: 500, freq2: 2400, q: 1, gain: 0.25, dest });
    this._tone({ freq: 190, freq2: 90, dur: 0.2, type: 'square', gain: 0.1, dest, delay: 0.3 });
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
