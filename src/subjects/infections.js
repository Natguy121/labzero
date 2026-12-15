// What a virus does to a subject. In Phase 3 this is the "warning" stage only: temporary
// symptoms that hint at the mutation. Phase 4 continues from here with real body changes.
//
// Each symptom: start(s, st) -> update(s, st, k, dt, t) every frame -> end(s, st)
// k = strength 0..~1.6 (ingredient power x fade in/out). Runs after the rig is posed, so
// symptoms can simply nudge joints.
import * as THREE from 'three';
import { MUTATIONS } from '../data/mutations.data.js';

const sin = Math.sin, max = Math.max, min = Math.min;
const mesh = (s, parent, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.raycast = () => {}; parent.add(m); return m; };
const drop = (m) => { m.removeFromParent(); m.geometry.dispose(); };
const tint = (s, color, k) => s.rig.mats.skin.color.lerp(_c.set(color), min(0.8, k));
const _c = new THREE.Color();

export const SYMPTOMS = {
  // a lump wriggles under the collar; everything gets said twice
  twinCell: {
    start(s, st) { st.lump = mesh(s, s.rig.j.spine, new THREE.SphereGeometry(1, 20, 14), s.rig.mats.suit); s.echo = true; },
    update(s, st, k, dt, t) {
      const L = s.data.look, puff = k * (0.06 + 0.018 * sin(t * 7) + 0.014 * sin(t * 12.7));
      st.lump.position.set(-L.shoulder * 0.62 + 0.012 * sin(t * 5), L.torso - 0.03 + puff * 0.35, 0.01 + 0.014 * sin(t * 6.1));
      st.lump.scale.set(max(0.001, puff), max(0.001, puff * 1.15), max(0.001, puff));
      s.rig.j.head.rotation.z += 0.1 * k * sin(t * 3.1);
    },
    end(s, st) { drop(st.lump); s.echo = false; },
  },

  // twitchy, fast, with something poking at the back of the jumpsuit
  spiderExtract: {
    start(s, st) {
      st.legs = [];
      for (const sx of [1, -1]) for (const y of [0.62, 0.8]) {
        const m = mesh(s, s.rig.j.spine, new THREE.ConeGeometry(0.035, 0.2, 10), s.rig.mats.suit);
        m.userData = { sx, y: y * s.data.look.torso }; st.legs.push(m);
      }
    },
    update(s, st, k, dt, t) {
      const L = s.data.look, back = (L.belly ? 0.25 : 0.15) * L.torsoDepth;
      st.legs.forEach((m, i) => {
        const poke = max(0, sin(t * (6 + i) + i * 2)) * k;
        m.position.set(m.userData.sx * 0.08, m.userData.y, -back * 0.9 - poke * 0.06);
        m.rotation.x = -Math.PI / 2 + 0.3 * sin(t * 9 + i);
        m.scale.setScalar(0.4 + poke * 0.7);
      });
      s.speedMul = 1 + 0.8 * min(1.2, k);
      const tw = sin(t * 2.3) > 0.2 ? k : k * 0.25, j = s.rig.j;
      j.shL.rotation.x += sin(t * 31) * 0.14 * tw; j.shR.rotation.x += sin(t * 37 + 1) * 0.14 * tw;
      j.elL.rotation.x -= max(0, sin(t * 23)) * 0.3 * tw; j.elR.rotation.x -= max(0, sin(t * 27 + 2)) * 0.3 * tw;
      j.head.rotation.y += sin(t * 29) * 0.07 * tw;
    },
    end(s, st) { st.legs.forEach(drop); s.speedMul = 1; },
  },

  // green cheeks and hiccups strong enough to leave the floor
  frogJelly: {
    start(s, st) {
      const [a, b, c] = s.data.look.head;
      st.cheeks = [1, -1].map((sx) => { const m = mesh(s, s.rig.j.skull, new THREE.SphereGeometry(1, 18, 12), s.rig.mats.skin); m.position.set(sx * a * 0.62, -b * 0.38, c * 0.55); return m; });
      st.next = 2; st.vy = 0; st.y = 0;
    },
    update(s, st, k, dt, t) {
      tint(s, 0x55c030, k * 0.7);
      const p = s.data.look.head[0] * (0.2 + 0.28 * k * (0.6 + 0.4 * sin(t * 3)));
      st.cheeks.forEach((m) => m.scale.set(p, p * 0.9, p * 0.8));
      st.next -= dt;
      if (st.next < 0 && st.y === 0 && !s.anchor) {
        st.next = 2.2 + Math.random() * 3.5;
        st.vy = 2.2 + 1.5 * k;
        s.sys.sfx.hiccup(s.data.voice, s.headWorld());
        s.setEmotion('surprised', 0.9);
        if (Math.random() < 0.6) s.sys.speech.say(s, ['Hic!', 'HIC!', '*hic*', 'Hic- ribbit?'][Math.floor(Math.random() * 4)], 0.9);
      }
      if (st.vy || st.y) {
        st.vy -= 9.8 * dt; st.y = max(0, st.y + st.vy * dt);
        if (st.y === 0) st.vy = 0;
        s.rig.root.position.y += st.y;
        const j = s.rig.j, up = min(1, st.y * 4);
        j.knL.rotation.x += up * 0.9; j.knR.rotation.x += up * 0.9; j.thL.rotation.x -= up * 0.5; j.thR.rotation.x -= up * 0.5;
      }
    },
    end(s, st) { st.cheeks.forEach(drop); },
  },

  // the body drops frames; electronics around it misbehave
  glitchGoo: {
    start(s, st) { st.cubes = Array.from({ length: 9 }, (_, i) => mesh(s, s.rig.root, new THREE.BoxGeometry(1, 1, 1), CUBE[i % 3])); },
    update(s, st, k, dt, t) {
      const q = Math.floor(t * 11), burst = hash(Math.floor(t * 1.6) + s.seed) < 0.28 + 0.3 * k, r = s.rig.root;
      st.cubes.forEach((m, i) => {
        m.visible = burst && hash(q + i * 7.3) < 0.75;
        const z = 0.03 + 0.1 * hash(q * 1.7 + i);
        m.scale.set(z * 2.2, z * 0.8, z);
        m.position.set((hash(q + i * 3.1) - 0.5) * 0.8, 0.2 + hash(q * 2.3 + i) * 1.6, (hash(q * 3.7 + i) - 0.5) * 0.5);
      });
      if (burst) {
        r.position.x += (hash(q) - 0.5) * 0.22 * k; r.position.z += (hash(q + 9) - 0.5) * 0.16 * k;
        r.scale.set(1 + (hash(q + 3) - 0.5) * 0.3 * k, 1 + (hash(q + 5) - 0.5) * 0.14 * k, 1);
        s.rig.mats.suit.wireframe = s.rig.mats.torso.wireframe = hash(q + 1) < 0.3 * k;
        if (hash(q + 2) < 0.12 * k) s.rig.j.hips.scale.setScalar(0.001);
        s.sys.game.orderScreen.glitch = 0.4;
      }
    },
    end(s, st) { st.cubes.forEach(drop); },
  },

  // ---------------------------------------------------------------- side effects of fast spinning
  giggles: {
    start(s, st) { st.next = 3; },
    update(s, st, k, dt) { st.next -= dt; if (st.next < 0 && !s.asleep) { st.next = 5 + Math.random() * 6; s.setEmotion('laughing', 2.2); s.sys.sfx.laugh(s.data.voice, s.headWorld()); s.sys.speech.say(s, 'Hehehe!', 1.4); } },
  },
  squeaky: { start(s) { s.voiceMul = 2.1; }, end(s) { s.voiceMul = 1; } },
  blue: { update(s, st, k) { tint(s, 0x2f6fe0, k * 0.75); } },
  dizzy: { update(s, st, k, dt, t) { s.rig.root.rotation.y += 0.35 * k * sin(t * 2.1); s.rig.j.spine.rotation.z += 0.2 * k * sin(t * 1.7); s.rig.j.head.rotation.z += 0.2 * k * sin(t * 2.6); } },
};

const CUBE = [0x2af5e0, 0xff2a5a, 0x2a6bff].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.8 }));
function hash(n) { const v = sin(n * 127.1) * 43758.5453; return v - Math.floor(v); }

export class Infection {
  constructor(subject, virus) {
    this.s = subject;
    this.virus = virus;
    this.t = 0;
    this.parts = [];
    const add = (id, power) => { const d = SYMPTOMS[id]; if (!d) return; const st = {}; d.start?.(subject, st); this.parts.push({ d, st, power, id }); };
    for (const [id, p] of Object.entries(virus.power)) add(id, min(1.6, p));
    for (const id of virus.side) add(id, 1);
    // which mutations this virus will turn into
    this.pending = Object.values(MUTATIONS).filter((m) => m.needs.every((id) => virus.power[id])).map((m) => m.id);
  }

  /** Once the warning stage is over: returns mutation ids to start and hands their symptoms over. */
  takeReady(warning) {
    if (!this.pending.length || this.t < this.virus.onset + warning) return [];
    const ids = this.pending;
    this.pending = [];
    const used = new Set(ids.flatMap((id) => MUTATIONS[id].consumes));
    for (const p of this.parts) if (used.has(p.id)) p.d.end?.(this.s, p.st);
    this.parts = this.parts.filter((p) => !used.has(p.id));
    return ids;
  }

  get main() { return this.virus.ingredients[0]; }
  get timeLeft() { return this.virus.onset + this.virus.duration - this.t; }

  /** Returns false when it has worn off. */
  update(dt) {
    this.t += dt;
    const v = this.virus, fadeIn = min(1, this.t / v.onset), fade = min(1, max(0, this.timeLeft / 4));
    const { mats, j } = this.s.rig;
    mats.skin.color.copy(mats.skin.userData.base);
    mats.suit.wireframe = mats.torso.wireframe = false;
    j.hips.scale.setScalar(1);
    this.s.rig.root.scale.setScalar(1);
    if (this.timeLeft <= 0) { this.end(); return false; }
    for (const p of this.parts) p.d.update?.(this.s, p.st, p.power * fadeIn * fade, dt, this.t * v.speed);
    return true;
  }

  end() {
    for (const p of this.parts) p.d.end?.(this.s, p.st);
    this.parts = [];
    this.s.rig.mats.skin.color.copy(this.s.rig.mats.skin.userData.base);
  }
}
