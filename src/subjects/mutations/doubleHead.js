// M01 DOUBLE HEAD: a second head with its own hair, mood and opinions.
// One head always tells the truth about the mix in the Virus Machine, the other always lies.
// Counter: each head gets its own snack -> truce.
import * as THREE from 'three';
import { Mutation } from './base.js';
import { RigHead } from '../rigHead.js';
import { EMOTIONS } from '../poses.js';
import { DOUBLE_HEAD } from '../../data/mutations.data.js';
import { mixHeat } from '../../lab/virology.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rnd = (a, b) => a + Math.random() * (b - a);
const sin = Math.sin, max = Math.max, min = Math.min;
const _v = new THREE.Vector3(), _q = new THREE.Quaternion();

export class DoubleHead extends Mutation {
  constructor(s, virus) {
    super(s, 'doubleHead', virus);
    const L = s.data.look, d = this.data = DOUBLE_HEAD[s.data.id];
    this.liar = Math.random() < 0.5 ? 'a' : 'b'; // players have to find out which
    this.k = 0; // how far the collar is stretched / the heads moved apart
    this.lumpK = 0; this.balloonK = 0; this.headK = 0; this.hairK = 0;
    this.pop = { v: 0, hair: 0 };
    this.eyesOpen = 0;
    this.headTilt = new THREE.Vector3();
    this.mood = d.second.mood; this.emotion = this.mood; this.emotionT = 0;
    this.talkT = 0;
    this.lookAt = null;
    this.fed = { a: 0, b: 0 };
    this.truce = 0;
    this.fight = 0;
    this.scripted = false;
    this.chimeT = 4;

    this.mount = new THREE.Group(); // neck base on the right shoulder
    this.mount.position.set(-L.shoulder * 0.7, L.torso + 0.005, 0);
    s.rig.j.spine.add(this.mount);
    const skin = s.rig.mats.skin;
    const mk = (mat) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 26, 18), mat); m.castShadow = true; m.raycast = () => {}; m.scale.setScalar(0.001); this.mount.add(m); return m; };
    this.lump = mk(s.rig.mats.suit);
    this.balloon = mk(skin);

    // what speech bubbles and shots need to know about the second head
    this.speaker = {
      data: { id: s.data.id, look: L }, name: d.second.name,
      headWorld: (out = new THREE.Vector3()) => (this.head ? this.head.skull : this.mount).getWorldPosition(out),
      get asleep() { return s.asleep; },
    };
  }

  get weights() { return this.truce > 0 ? { argue: 0.6 } : { argue: 9, disagree: this.fight > 1 ? 9 : 2.5 }; }
  // a fair question for both heads
  allows(name) { return name !== 'mirror' || Math.random() < 0.5; }

  _makeHead() {
    const L = this.s.data.look, d = this.data.second;
    const k = 0.94 * (0.85 + 0.15 * this.size);
    this.head = new RigHead(this.mount, { ...L, head: L.head.map((r) => r * k), neckR: L.neckR * 0.92, style: d.style, hair: d.hair, iris: d.iris }, this.s.rig.mats.skin, 0, 0.01);
  }

  // ------------------------------------------------------------ talking
  /** who: 'a' = original head, 'b' = new head */
  say(who, line, emotion) {
    const s = this.s;
    if (who === 'a') { if (emotion) s.setEmotion(emotion, 3.5); return s.say(line); }
    const text = Array.isArray(line) ? pick(line) : line, dur = 0.9 + text.length * 0.052;
    this.talkT = min(dur * 0.75, 4);
    if (emotion) { this.emotion = emotion; this.emotionT = 3.5; }
    this.w.speech.say(this.speaker, text, dur + 0.8, 'second');
    this.w.sfx.voice({ ...s.data.voice, pitch: s.data.voice.pitch * this.data.second.pitch }, text, this.speaker.headWorld());
    return dur;
  }

  * dialogue(lines, gap = 0.4) {
    const s = this.s;
    this.scripted = true;
    try {
      for (const [who, line, emo] of lines) {
        s.lookAt = who === 'b' ? () => this.speaker.headWorld() : null;
        this.lookAt = who === 'a' ? () => s.headWorld() : null;
        yield* s.wait(this.say(who, line, emo) + gap);
      }
    } finally { this.scripted = false; this.lookAt = null; s.lookAt = null; }
  }

  /** The other head likes to add something. */
  onSaid(dur) {
    if (!this.grown || this.scripted || this.chimeT > 0 || Math.random() > 0.5) return;
    this.chimeT = 9;
    this.w.after(dur + 0.2, () => { if (this.head && !this.scripted && !this.s.asleep) this.say('b', this.data.interject); });
  }

  onAte() {
    const who = this.fed.a <= this.fed.b ? 'a' : 'b', c = this.g.cfg.mutation.doubleHead;
    this.fed[who] = c.fedTime;
    if (this.fed.a > 0 && this.fed.b > 0) {
      this.truce = c.truceTime; this.fight = 0; this.fed.a = this.fed.b = 0;
      this.s.feel({ trust: 8, stress: -15, stability: 10 });
      this.g.events.emit('headTruce', { subject: this.s });
      this.g.hud.toast('Both heads have eaten. Truce!');
      this.w.after(1.6, () => this.s.run('truce'));
    } else this.w.after(2.4, () => { if (!this.scripted) this.say(who, this.data.oneFed[who]); });
  }

  // ------------------------------------------------------------ the five stages
  * grow() {
    const { s, w } = this, sfx = w.sfx, at = () => this.mount.getWorldPosition(_v);

    // 2 BUILDUP: the lump wanders to the shoulder and swells
    yield* s.face(() => w.playerPos());
    s.setEmotion('worried', 6);
    s.lookAt = () => this.mount.getWorldPosition(new THREE.Vector3());
    s.doGesture('shoulder');
    this.say('a', this.data.grow[0]);
    for (let t = 0, T = 5 / this.pace, squeak = 0.6; t < T; t += s.dt) {
      this.lumpK = 0.35 + 0.65 * t / T;
      squeak -= s.dt;
      if (squeak < 0) { squeak = 0.9 - 0.5 * t / T; sfx.stretch(at(), 0.5 + t / T); this.shake(0.05 + 0.08 * t / T); if (!s.gesture) s.doGesture('shoulder'); }
      yield;
    }

    // 3 EMERGENCE: balloon, pop, sneeze, eyes
    this.setStage(2);
    s.setEmotion('scared', 12);
    this.say('a', this.data.grow[1]);
    for (let puff = 1; puff <= 4; puff++) {
      sfx.stretch(at(), 1 + puff * 0.25);
      this.shake(0.08 * puff);
      const from = this.balloonK, to = puff / 4;
      for (let t = 0, T = 0.62 / this.pace; t < T; t += s.dt) {
        const e = min(1, t / T * 2.2);
        this.balloonK = from + (to - from) * (e + 0.25 * sin(e * Math.PI));
        this.lumpK = 1 - this.balloonK;
        this.k = this.balloonK;
        yield;
      }
    }
    yield* this.hold(0.45); // silence before the pop
    const p = at().clone().add(new THREE.Vector3(0, 0.15, 0));
    sfx.pop(p);
    this.shake(0.7);
    this.g.effects.burst(p, { colors: [s.data.look.skin, this.data.second.hair, 0xffffff], n: 34, speed: 3, size: 0.03 });
    this.balloonK = 0; this.lumpK = 0;
    this._makeHead();
    this.headK = 0.5; this.pop.v = 6;
    s.doGesture('startle');
    yield* this.hold(1.3);

    sfx.sniff(p);
    w.speech.say(this.speaker, 'Ah... aah...', 1.2, 'second');
    for (let t = 0; t < 0.9; t += s.dt) { this.headTilt.x = -0.55 * min(1, t / 0.7); yield; }
    sfx.sneeze(p, this.data.second.pitch);
    w.speech.say(this.speaker, 'CHOO!', 1, 'second');
    this.shake(0.45);
    this.talkT = 0.5;
    const nose = this.speaker.headWorld(); _q.copy(s.rig.root.quaternion);
    this.g.effects.steam(nose.add(new THREE.Vector3(0, -0.02, 0.2).applyQuaternion(_q)), 0xffffff, 12);
    this.g.effects.burst(nose, { colors: [this.data.second.hair], n: 10, speed: 1.6, size: 0.016 });
    this.headTilt.x = 0.75; this.pop.hair = 9; this.hairK = 0.25; // the hair shoots out with the sneeze
    yield* this.hold(1);

    // it opens its eyes, looks around, and they notice each other
    for (let t = 0; t < 0.8; t += s.dt) { this.eyesOpen = t / 0.8; yield; }
    this.eyesOpen = 1;
    const look = (dx) => { const h = this.speaker.headWorld(), f = new THREE.Vector3(sin(s.yaw + dx), 0, Math.cos(s.yaw + dx)); return h.add(f); };
    for (const dx of [-0.9, 0.5]) { const to = look(dx); this.lookAt = () => to; yield* this.hold(0.6); }
    this.lookAt = () => s.headWorld();
    s.lookAt = () => this.speaker.headWorld();
    yield* this.hold(1.1);
    this.scripted = true;
    this.say('a', 'AAAAAAH!', 'scared'); this.say('b', 'AAAAAAH!', 'scared');
    sfx.scream(s.data.voice, s.headWorld()); sfx.scream({ pitch: s.data.voice.pitch * this.data.second.pitch }, this.speaker.headWorld());
    this.shake(0.5);
    s.doGesture('startle');
    yield* this.hold(1.9);

    // 4 FINAL FORM: they try out the shared body
    this.setStage(3);
    s.setEmotion('surprised', 3); this.emotion = 'surprised'; this.emotionT = 2.5;
    this.lookAt = s.lookAt = () => s.rig.j.handR.getWorldPosition(new THREE.Vector3());
    yield* s.act('wave');
    this.lookAt = s.lookAt = null;

    // 5 PERSONALITY CHANGE
    this.setStage(4);
    yield* s.face(() => w.playerPos());
    yield* this.dialogue(this.data.intro);
  }

  * shrink() {
    const { s, w } = this;
    yield* this.dialogue(this.data.bye);
    this.eyesOpen = 0;
    yield* s.wait(0.5);
    const p = this.mount.getWorldPosition(new THREE.Vector3());
    w.sfx.deflate(p);
    if (this.head) { this.head.dispose(); this.head = null; }
    this.balloonK = 0.9;
    for (let t = 0, T = 2.1; t < T; t += s.dt) { // pffffft
      this.balloonK = 0.9 * (1 - t / T); this.k = 1 - t / T;
      this.mount.rotation.z = 0.5 * sin(t * 31) * (1 - t / T);
      if (Math.random() < 0.3) this.g.effects.steam(this.mount.getWorldPosition(_v), 0xffffff, 1);
      yield;
    }
  }

  end() {
    this.head?.dispose();
    this.mount.removeFromParent();
    this.lump.geometry.dispose(); this.balloon.geometry.dispose();
    const r = this.s.rig;
    r.j.head.position.x = 0; r.collar.scale.x = 1; r.collar.position.x = 0;
  }

  // ------------------------------------------------------------ every frame
  update(dt, t) {
    const s = this.s, L = s.data.look, [ha, hb, hc] = L.head;
    this.talkT = max(0, this.talkT - dt);
    this.emotionT -= dt;
    this.chimeT -= dt;
    this.truce = max(0, this.truce - dt);
    this.fed.a = max(0, this.fed.a - dt); this.fed.b = max(0, this.fed.b - dt);

    // the collar stretches around both necks and the first head makes room
    const k = min(1.1, this.k), r = s.rig;
    r.collar.scale.x = 1 + k * 1.15; r.collar.position.x = -k * L.shoulder * 0.2;
    r.j.head.position.x = k * L.head[0] * 0.74;
    r.j.head.rotation.z -= k * 0.11;
    if (!this.leaving) this.mount.rotation.z = 0.2 * k;

    const wob = 1 + 0.12 * sin(t * 11) * (this.lumpK > 0.3 ? 1 : 0), q = this.lumpK * 0.1 * this.size;
    this.lump.scale.set(max(0.001, q * wob), max(0.001, q * 1.1 / wob), max(0.001, q));
    this.lump.position.set(0.1 * (1 - this.lumpK) + 0.012 * sin(t * 9), q * 0.25, 0.012 * sin(t * 7.3));
    const b = this.balloonK * 1.18, j = 1 + 0.05 * sin(t * 24);
    this.balloon.scale.set(max(0.001, ha * b * j), max(0.001, hb * b / j), max(0.001, hc * b * j));
    this.balloon.position.y = hb * b * 0.85;

    if (!this.head) return;
    // springy arrival
    const h = min(dt, 0.04);
    this.pop.v += ((1 - this.headK) * 160 - this.pop.v * 11) * h; this.headK += this.pop.v * h;
    if (this.hairK > 0) { this.pop.hair += ((1 - this.hairK) * 190 - this.pop.hair * 10) * h; this.hairK += this.pop.hair * h; }
    this.head.head.scale.setScalar(max(0.05, this.headK));
    this.head.hair.scale.setScalar(max(0.02, this.hairK));
    this.headTilt.multiplyScalar(Math.exp(-dt * 2.2));

    const face = { ...EMOTIONS[s.asleep ? 'asleep' : this.emotionT > 0 ? this.emotion : this.truce > 0 ? 'happy' : this.mood] };
    if (this.talkT > 0) face.open = 0.25 + 0.5 * Math.abs(sin(t * 14.5 + 2)) * (0.6 + 0.4 * sin(t * 6.1));
    if (this.eyesOpen < 1) face.lid = 1 - this.eyesOpen;

    // two viewpoints: when nobody tells it where to look, it watches whatever the first head ignores
    let gaze = null;
    if (this.eyesOpen > 0.5 && !s.asleep) {
      const target = this.lookAt ? this.lookAt() : sin(t * 0.31 + 2) > 0 ? s.other.headWorld() : this.w.playerEye();
      const h = this.speaker.headWorld(_v), d = new THREE.Vector3(target.x - h.x, target.y - h.y, target.z - h.z).applyQuaternion(_q.copy(s.rig.root.quaternion).invert());
      const yaw = Math.atan2(d.x, d.z);
      if (Math.abs(yaw) < 2) gaze = { yaw, pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
    }
    const p = this.headTilt;
    this.head.update(dt, { x: p.x + 0.03 * sin(t * 1.9 + 1), y: p.y, z: p.z - 0.1 * k + 0.04 * sin(t * 1.3) }, face, gaze);
  }
}

// ==================================================================== BEHAVIORS
const mine = (s) => s.mutation('doubleHead');
const grown = (s) => mine(s)?.grown && !s.asleep;

export const doubleHeadBehaviors = {
  argue: {
    priority: 0,
    can: grown,
    * run(s, w) {
      const m = mine(s);
      if (Math.random() < 0.4) yield* s.goTo(w.nav.randomFree(), { timeout: 6 });
      m.lastArgue = pick(m.data.argue.filter((a) => a !== m.lastArgue));
      yield* m.dialogue(m.lastArgue, 0.15);
      if (Math.random() < 0.5) { s.doGesture('shrug'); w.sfx.laugh({ pitch: s.data.voice.pitch * m.data.second.pitch }, m.speaker.headWorld()); }
      m.fight++;
      s.feel({ stress: 3 });
      yield* s.wait(0.8);
    },
  },

  // both heads steer: circles, then the floor
  disagree: {
    priority: 0,
    can: grown,
    * run(s, w) {
      const m = mine(s), lines = m.data.steer;
      m.fight = 0;
      m.scripted = true;
      try {
        let dir = 1;
        for (let i = 0; i < 4; i++) {
          m.say(lines[i % lines.length][0], lines[i % lines.length][1], 'angry');
          dir = i % 2 ? -1 : 1;
          for (let t = 0, T = rnd(0.9, 1.5); t < T; t += s.dt) {
            s.yaw += dir * s.dt * (3.4 + i * 0.7);
            s.speed = s.data.walkSpeed * 1.35;
            const st = s.speed * s.dt, nx = s.pos.x + sin(s.yaw) * st, nz = s.pos.z + Math.cos(s.yaw) * st;
            if (w.nav.isFree(nx, nz)) { s.pos.x = nx; s.pos.z = nz; }
            s.walkPhase += s.dt * 9;
            s.setBase('walk');
            yield;
          }
        }
        // trip
        s.anchor = { x: s.pos.x, z: s.pos.z };
        s.speed = 0;
        s.setBase('fall');
        s.setEmotion('scared', 1); m.emotion = 'scared'; m.emotionT = 1;
        yield* s.glide({ x: s.pos.x, y: 0.22, z: s.pos.z, tilt: -1 }, 0.42);
        w.sfx.thud(s.pos); m.shake(0.3);
        w.game.effects.steam({ x: s.pos.x + sin(s.yaw), y: 0.1, z: s.pos.z + Math.cos(s.yaw) }, 0xd8cfc0, 8);
        s.feel({ stress: 4 });
        if (!s.other.asleep) w.after(0.8, () => s.other.run('laughAt'));
        yield* s.wait(1.3);
        for (const [who, l] of m.data.blame) yield* s.wait(m.say(who, l, 'annoyed') + 0.1);
        yield* s.getUp();
      } finally { m.scripted = false; s.speed = 0; }
    },
  },

  truce: { priority: 1, can: grown, * run(s) { const m = mine(s); if (m) yield* m.dialogue(m.data.truce); } },

  // two viewpoints: both heads judge the mix in the Virus Machine. One of them is right.
  adviseMix: {
    priority: 1,
    can: grown,
    * run(s, w) {
      const m = mine(s), M = w.game.lab.equipment.machine;
      yield* s.goTo({ x: 0.9, z: -0.62 }, { timeout: 12, stop: 0.6 });
      const ids = M.loaded();
      if (!ids.length || M.state !== 'idle' || !m) return;
      const heat = mixHeat(ids, M.set), limit = w.game.cfg.machine.overheat, A = DOUBLE_HEAD.advice;
      const truth = heat >= limit ? A.boom : heat > limit * 0.75 ? A.risky : A.safe, lie = heat >= limit ? A.safe : A.boom;
      yield* s.face(M.tankCentre);
      m.scripted = true;
      try {
        s.lookAt = m.lookAt = () => M.tankCentre;
        const first = Math.random() < 0.5 ? 'a' : 'b', second = first === 'a' ? 'b' : 'a';
        for (const who of [first, second]) yield* s.wait(m.say(who, pick(who === m.liar ? lie : truth), 'neutral') + 0.5);
      } finally { m.scripted = false; m.lookAt = null; }
    },
  },
};
