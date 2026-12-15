// The chamber radio: two small original loops played through the chamber speaker.
// Notes are semitones from A (220 Hz); null = rest. One entry per 8th note.
const TRACKS = {
  calm: {
    label: 'Calm lullaby', bpm: 66,
    lead: [12, null, 7, null, 8, null, 3, null, 5, null, null, 7, 3, null, null, null, 10, null, 7, null, 5, null, 3, null, 0, null, 2, null, 3, null, null, null],
    bass: [-12, null, null, null, -16, null, null, null, -19, null, null, null, -14, null, null, null],
    type: 'sine', drums: false,
  },
  funky: {
    label: 'Lab funk', bpm: 112,
    lead: [null, null, 12, null, 15, null, null, 12, null, 10, null, null, 7, 10, null, null, null, null, 12, null, 15, 17, null, 19, null, 15, null, 12, null, null, 10, null],
    bass: [-12, null, -12, 0, null, -12, null, -5, -2, null, -2, null, -5, null, -7, -5],
    type: 'triangle', drums: true,
  },
};
const ORDER = [null, 'calm', 'funky'];

export class Music {
  constructor(sfx, speakerPos) {
    this.sfx = sfx;
    this.pos = speakerPos;
    this.track = null;
    this.step = 0;
    this.next = 0;
  }

  get bpm() { return this.track ? TRACKS[this.track].bpm : 100; }
  get label() { return this.track ? TRACKS[this.track].label : 'Off'; }

  cycle() {
    this.track = ORDER[(ORDER.indexOf(this.track) + 1) % ORDER.length];
    this.step = 0;
    this.next = this.sfx.ctx ? this.sfx.ctx.currentTime + 0.05 : 0;
    return this.track;
  }

  update() {
    const c = this.sfx.ctx;
    if (!c || !this.track) return;
    const t = TRACKS[this.track], len = 30 / t.bpm;
    if (this.next < c.currentTime - 0.5) this.next = c.currentTime; // tab was asleep
    if (!this.dest) this.dest = this.sfx.muffled(this.pos, 2600);
    const hz = (n) => 220 * Math.pow(2, n / 12);
    while (this.next < c.currentTime + 0.15) {
      const delay = Math.max(0, this.next - c.currentTime), i = this.step++;
      const l = t.lead[i % t.lead.length], b = t.bass[i % t.bass.length];
      if (l !== null) this.sfx._tone({ freq: hz(l), dur: len * (t.drums ? 1.1 : 3), type: t.type, gain: 0.16, attack: 0.02, dest: this.dest, delay });
      if (b !== null) this.sfx._tone({ freq: hz(b), dur: len * (t.drums ? 0.9 : 4), type: 'triangle', gain: 0.22, attack: 0.01, dest: this.dest, delay });
      if (t.drums) {
        if (i % 4 === 0) this.sfx._tone({ freq: 130, freq2: 45, dur: 0.14, gain: 0.4, dest: this.dest, delay });
        if (i % 4 === 2) this.sfx._noise({ dur: 0.1, freq: 1800, q: 0.7, gain: 0.22, dest: this.dest, delay });
        this.sfx._noise({ dur: 0.03, freq: 6000, type: 'highpass', gain: 0.08, dest: this.dest, delay });
      }
      this.next += len;
    }
  }
}
