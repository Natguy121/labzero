// One test subject: body, mood meters, needs, memory and the running behavior.
// Behaviors are generator functions (see behaviors.js) stepped once per frame.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { GROUP } from '../core/physics.js';
import { SubjectRig } from './subjectRig.js';
import { BASE, GESTURES, EMOTIONS, layer } from './poses.js';
import { BEHAVIORS } from './behaviors.js';
import { Infection } from './infections.js';
import { DoubleHead } from './mutations/doubleHead.js';
import { GlitchSpider } from './mutations/glitchSpider.js';

// one class per mutation; add new ones here
const MUTATION_CLASSES = { doubleHead: DoubleHead, glitchSpider: GlitchSpider };
const MAX_MUTATIONS = 3;

const clamp = (v) => Math.max(0, Math.min(100, v));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _v = new THREE.Vector3();

export class Subject {
  constructor(data, system) {
    this.data = data;
    this.sys = system;
    this.cfg = system.cfg;
    this.rig = new SubjectRig(data);
    this.seed = Math.random() * 10;

    this.pos = new THREE.Vector3(data.spawn.x, 0, data.spawn.z);
    this.yaw = 0;
    this.tilt = 0; // 0 standing, 1 lying on the back
    this.speed = 0;
    this.walkPhase = 0;
    this.anchor = null; // set while on a chair/bed: { x, z } point to step back down to
    this.seat = null; // occupied furniture key

    this.base = 'stand';
    this.baseT = 0;
    this.gesture = null;
    this.gestureT = 0;
    this.emotion = 'neutral';
    this.emotionT = 0;
    this.talkT = 0;
    this.lookAt = null; // Vector3 or () => Vector3
    this.musicBpm = 100;
    this.infection = null;
    this.mutations = [];
    this.frozen = 0; // seconds it cannot move (flashlight on a Glitch Spider)
    this.speedMul = 1; this.voiceMul = 1; this.echo = false; // changed by viruses

    this.meters = { ...data.meters };
    this.needs = { hunger: 30 + Math.random() * 25, tired: Math.random() * 25, bored: 20 + Math.random() * 30 };
    this.memory = {}; // event -> count ("remembers what you do")
    this.lastLine = new Map();
    this.held = null;

    this.gen = null;
    this.behavior = null;
    this.priority = 0;
    this.history = [];
    this.dt = 0;

    this._body(system.physics);
    system.scene.add(this.rig.root);
  }

  _body(physics) {
    const r = this.data.look.belly ? 0.3 : 0.22;
    const b = new CANNON.Body({
      mass: 0, type: CANNON.Body.KINEMATIC, allowSleep: false,
      collisionFilterGroup: GROUP.SUBJECT, collisionFilterMask: GROUP.PROP,
    });
    for (const y of [r, 0.85, 1.4]) b.addShape(new CANNON.Sphere(r), new CANNON.Vec3(0, y, 0));
    b.userData = { surface: 'body', subject: this };
    b.position.set(this.pos.x, 0, this.pos.z);
    b.addEventListener('collide', (e) => this.sys.onSubjectHit(this, e));
    physics.addBody(b);
    this.body = b;
  }

  // ------------------------------------------------------------ queries
  get name() { return this.data.name; }
  get other() { return this.sys.subjects.find((s) => s !== this); }
  get asleep() { return this.behavior === 'sleep' && this.tilt > 0.5; }
  headWorld(out = new THREE.Vector3()) { return this.rig.j.skull.getWorldPosition(out); }
  /** [joint, radius] spheres for injector shots. Index 1 is the chest. */
  hitSpheres() {
    const j = this.rig.j, w = this.data.look.belly ? 1.25 : 1;
    return [[j.skull, 0.19], [j.chest, 0.23 * w], [j.spine, 0.2 * w], [j.knL, 0.11], [j.knR, 0.11]];
  }

  infect(virus) {
    this.infection?.end();
    this.infection = new Infection(this, virus);
  }

  // ------------------------------------------------------------ mutations
  mutation(id) { return this.mutations.find((m) => m.def.id === id) ?? null; }

  startMutation(id, virus) {
    const have = this.mutation(id);
    if (have) { have.life = Math.max(have.life, this.sys.game.cfg.mutation.life); return; } // a second dose just lasts longer
    if (this.mutations.length >= MAX_MUTATIONS) return;
    this.mutations.push(new MUTATION_CLASSES[id](this, virus));
    if (this.behavior !== 'mutating') this.run('mutating');
  }

  removeMutation(m) {
    this.mutations = this.mutations.filter((x) => x !== m);
    m.end();
  }

  /** Reset: everything off, immediately. */
  cureAll() {
    this.stop();
    for (const m of [...this.mutations]) this.removeMutation(m);
    this.infection?.end(); this.infection = null;
    this.frozen = 0;
    if (Math.abs(this.tilt) > 0.01 || this.pos.y !== 0 || this.pos.z > -0.6) {
      const f = this.sys.nav.nearestFree(this.pos.x, this.pos.z);
      this.pos.set(f.x, 0, f.z); this.tilt = 0; this.anchor = null; this.seat = null; this.setBase('stand');
    }
  }

  _mutate(dt) {
    const c = this.sys.game.cfg.mutation;
    if (this.infection) {
      const v = this.infection.virus;
      for (const id of this.infection.takeReady(c.warning / c.tempPace[v.settings.temp])) this.startMutation(id, v);
    }
    for (const m of [...this.mutations]) m.tick(dt);
    const old = this.mutations.find((m) => m.grown && !m.leaving && m.life <= 0);
    if (old && this.priority < 5 && !this.asleep) { old.leaving = true; this.run('reverting', old); }
  }

  distTo(p) { return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }

  // ------------------------------------------------------------ mood
  feel(d) {
    const m = this.meters;
    m.trust = clamp(m.trust + (d.trust || 0));
    m.stress = clamp(m.stress + (d.stress || 0));
    m.stability = clamp(m.stability + (d.stability || 0));
  }

  setEmotion(e, t = 3) { if (e) { this.emotion = e; this.emotionT = t; } }
  setBase(b) { if (this.base !== b) { this.base = b; this.baseT = 0; } }
  doGesture(name) { this.gesture = name; this.gestureT = 0; return name ? GESTURES[name].dur : 0; }

  /** Say a line (string or list). Returns how long it takes. */
  say(lines, vars = {}) {
    if (!lines) return 0;
    let line = lines;
    if (Array.isArray(lines)) {
      const last = this.lastLine.get(lines);
      const choices = lines.length > 1 ? lines.filter((l) => l !== last) : lines;
      line = pick(choices);
      this.lastLine.set(lines, line);
    }
    line = line.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
    if (this.echo) line = `${line} (${line.split(/(?<=[.!?]) /).pop()})`; // the second voice
    const dur = 0.9 + line.length * 0.052;
    this.talkT = Math.min(dur * 0.75, 4);
    this.line = line;
    this.sys.speech.say(this, line, dur + 0.8);
    for (const m of this.mutations) m.onSaid?.(dur);
    this.sys.sfx.voice({ ...this.data.voice, pitch: this.data.voice.pitch * this.voiceMul }, line, this.headWorld(_v));
    return dur;
  }

  // ------------------------------------------------------------ behavior runner
  /** Start a behavior if it outranks the current one. */
  run(name, args) {
    const def = BEHAVIORS[name];
    if (this.gen && def.priority < this.priority) return false;
    this.stop();
    this.behavior = name;
    this.priority = def.priority;
    this.gen = def.run(this, this.sys, args);
    this.history.push(name);
    if (this.history.length > 5) this.history.shift();
    return true;
  }

  stop() {
    const g = this.gen;
    this.gen = null;
    if (g) g.return(); // runs the behavior's `finally` cleanup
    this.behavior = null;
    this.priority = 0;
    this.gesture = null;
    this.lookAt = null;
    this.speed = 0;
    if (!this.anchor) this.setBase('stand');
  }

  // ------------------------------------------------------------ building blocks for behaviors
  * wait(t) { while (t > 0) { t -= this.dt; yield; } }
  * speak(lines, vars) { yield* this.wait(this.say(lines, vars)); }
  * act(gesture) { yield* this.wait(this.doGesture(gesture)); }

  * face(target, tolerance = 0.12) {
    for (let t = 0; t < 1.6; t += this.dt) {
      const p = typeof target === 'function' ? target() : target;
      const want = Math.atan2(p.x - this.pos.x, p.z - this.pos.z), d = wrap(want - this.yaw);
      if (Math.abs(d) < tolerance) return;
      this.yaw = wrap(this.yaw + Math.sign(d) * Math.min(Math.abs(d), this.dt * 5));
      yield;
    }
  }

  /** Slide/tilt to a spot (getting on and off furniture). */
  * glide(to, dur) {
    const a = this.pos.clone(), y0 = this.yaw, t0 = this.tilt, dy = wrap((to.yaw ?? y0) - y0);
    for (let t = 0; t < dur;) {
      t = Math.min(dur, t + this.dt);
      const k = t / dur, e = k * k * (3 - 2 * k);
      this.pos.set(a.x + (to.x - a.x) * e, a.y + ((to.y ?? 0) - a.y) * e, a.z + (to.z - a.z) * e);
      this.yaw = y0 + dy * e;
      this.tilt = t0 + ((to.tilt ?? 0) - t0) * e;
      yield;
    }
  }

  /** Get off whatever we're sitting or lying on. */
  * getUp() {
    const spider = this.mutation('glitchSpider');
    if (spider?.climb) { yield* spider.land(); return; }
    if (!this.anchor) return;
    const a = this.anchor;
    this.setBase('stand');
    yield* this.glide({ x: a.x, y: 0, z: a.z, tilt: 0 }, this.tilt > 0.3 ? 0.8 : 0.5);
    this.anchor = null;
    this.seat = null;
  }

  /** Walk to a point (or a moving target function). Returns true on arrival. */
  * goTo(target, { run = false, stop = 0.12, timeout = 28 } = {}) {
    yield* this.getUp();
    const get = typeof target === 'function' ? target : () => target;
    const nav = this.sys.nav;
    let path = null, replan = 0, stuck = 0;
    const vmax = (run ? this.data.runSpeed : this.data.walkSpeed) * this.speedMul;
    try {
      for (let t = 0; t < timeout; t += this.dt) {
        const goal = get();
        if (!goal) return false;
        if (this.distTo(goal) < stop) return true;
        replan -= this.dt;
        if (!path || (replan <= 0 && typeof target === 'function')) {
          path = nav.findPath(this.pos.x, this.pos.z, goal.x, goal.z);
          replan = 0.5;
          if (!path) return false;
        }
        let wp = path[0];
        while (wp && this.distTo(wp) < 0.1) { path.shift(); wp = path[0]; }
        if (!wp) return this.distTo(goal) < stop + 0.35; // as close as the floor allows
        let dx = wp.x - this.pos.x, dz = wp.z - this.pos.z;
        const d = Math.hypot(dx, dz);
        dx /= d; dz /= d;

        // sidestep the other subject
        const o = this.other;
        const ox = o.pos.x - this.pos.x, oz = o.pos.z - this.pos.z, od = Math.hypot(ox, oz);
        if (od < 0.95 && od > 0.01 && ox * dx + oz * dz > 0) {
          const k = (0.95 - od) * 1.8;
          const side = ox * dz - oz * dx > 0 ? -1 : 1; // pass on the freer side
          dx += side * dz * k; dz += -side * dx * k;
          const n = Math.hypot(dx, dz); dx /= n; dz /= n;
        }

        const want = Math.atan2(dx, dz), turn = wrap(want - this.yaw);
        this.yaw = wrap(this.yaw + Math.sign(turn) * Math.min(Math.abs(turn), this.dt * 7));
        const slow = Math.max(0.15, Math.cos(Math.min(1.5, Math.abs(turn)))) * (path.length === 1 ? Math.min(1, 0.35 + d * 1.6) : 1);
        this.speed += (vmax * slow - this.speed) * Math.min(1, this.dt * 7);
        const step = Math.min(d, this.speed * this.dt);
        const nx = this.pos.x + dx * step, nz = this.pos.z + dz * step;
        if (nav.isFree(nx, nz) || !nav.isFree(this.pos.x, this.pos.z)) { this.pos.x = nx; this.pos.z = nz; stuck = 0; }
        else if (nav.isFree(nx, this.pos.z) && Math.abs(dx) > 0.2) this.pos.x = nx; // slide along the edge
        else if (nav.isFree(this.pos.x, nz) && Math.abs(dz) > 0.2) this.pos.z = nz;
        else { // step back to open floor and replan
          const c = nav.nearestFree(this.pos.x, this.pos.z), cd = this.distTo(c);
          if (cd > 0.01) { const q = Math.min(1, step / cd); this.pos.x += (c.x - this.pos.x) * q; this.pos.z += (c.z - this.pos.z) * q; }
          stuck += this.dt; path = null;
          if (stuck > 2) return false;
        }
        const L = this.data.look;
        this.walkPhase += (step / (4 * (L.thigh + L.shin) * Math.sin(0.42 + (run ? 0.25 : 0)))) * Math.PI * 2;
        this.setBase('walk');
        yield;
      }
      return false;
    } finally {
      this.speed = 0;
      if (this.base === 'walk') this.setBase('stand');
    }
  }

  // ------------------------------------------------------------ holding props
  take(prop) {
    prop.held = true;
    this.held = prop;
    prop.body.collisionResponse = false;
    prop.body.type = CANNON.Body.KINEMATIC;
  }

  letGo(velocity) {
    const p = this.held;
    this.held = null;
    if (!p || !this.sys.props.props.has(p.id)) return;
    p.held = false;
    p.body.collisionResponse = true;
    p.body.type = CANNON.Body.DYNAMIC;
    p.body.velocity.set(velocity?.x ?? 0, velocity?.y ?? 0, velocity?.z ?? 0);
    p.body.wakeUp();
  }

  // ------------------------------------------------------------ per frame
  update(dt) {
    this.frozen = Math.max(0, this.frozen - dt);
    const still = this.frozen > 0;
    this.dt = still ? 0 : dt; // behaviors stand still with it
    this._mood(dt);

    if (!this.gen) this.run(this.sys.chooseBehavior(this));
    const gen = this.gen;
    if (gen.next().done && this.gen === gen) this.stop();

    // personal space when standing next to each other
    const o = this.other;
    if (!this.anchor && !o.anchor) {
      const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.62 && d > 0.001) {
        const k = (0.62 - d) * 3 * dt, nx = this.pos.x + dx / d * k, nz = this.pos.z + dz / d * k;
        if (this.sys.nav.isFree(nx, nz)) { this.pos.x = nx; this.pos.z = nz; }
      }
    }
    this._animate(dt);
    this._syncBody(dt);
  }

  _mood(dt) {
    const m = this.meters, c = this.cfg, base = this.data.meters, r = this.data.rates, n = this.needs;
    m.stress += (base.stress - m.stress) * c.stressRecovery * dt;
    m.trust += (base.trust - m.trust) * c.trustRecovery * dt;
    // sustained stress wears stability down; calm restores it
    m.stability = clamp(m.stability + (m.stress > c.stressLimit ? -(m.stress - c.stressLimit) * c.stabilityLoss : c.stabilityGain) * dt);
    n.hunger = clamp(n.hunger + r.hunger * c.needSpeed * dt);
    n.tired = clamp(n.tired + (this.asleep ? -5 : r.tired) * c.needSpeed * dt);
    n.bored = clamp(n.bored + r.bored * c.needSpeed * dt);
  }

  _animate(dt) {
    this.baseT += dt;
    this.emotionT -= dt;
    this.talkT = Math.max(0, this.talkT - dt);
    const t = this.sys.time;

    const still = this.frozen > 0;
    let pose = BASE[this.base](t, this);
    if (this.gesture) {
      this.gestureT += dt;
      const g = GESTURES[this.gesture];
      if (this.gestureT >= g.dur) this.gesture = null;
      else {
        let over = g.pose(this.gestureT);
        if (this.base !== 'stand') { // seated or walking: arms and head only
          over = { ...over };
          for (const k of ['thL', 'thR', 'knL', 'knR', 'ftL', 'ftR', 'spineX']) delete over[k];
        }
        pose = layer(pose, over, Math.min(1, this.gestureT * 6, (g.dur - this.gestureT) * 5));
      }
    }

    for (const m of this.mutations) if (m.pose) pose = m.pose(pose, this.base);

    // face: current emotion, else whatever the meters suggest
    let emo = this.emotion;
    if (this.asleep) emo = 'asleep';
    else if (this.emotionT <= 0) {
      const m = this.meters;
      emo = m.stress > 65 ? 'worried' : m.trust < 25 ? 'annoyed' : this.needs.tired > 75 ? 'sleepy' : 'neutral';
    }
    const face = { ...EMOTIONS[emo] };
    if (this.talkT > 0) face.open = 0.25 + 0.5 * Math.abs(Math.sin(t * 13 + this.seed)) * (0.6 + 0.4 * Math.sin(t * 5.3));

    // gaze
    let gaze = null;
    if (!this.asleep) {
      const target = this.lookAt ? (typeof this.lookAt === 'function' ? this.lookAt() : this.lookAt) : this.sys.defaultGaze(this);
      if (target) {
        const h = this.headWorld(_v);
        // in body space, so it also works hanging from a ceiling
        const d = new THREE.Vector3(target.x - h.x, target.y - h.y, target.z - h.z).applyQuaternion(this.rig.root.quaternion.clone().invert());
        const yaw = Math.atan2(d.x, d.z);
        if (Math.abs(yaw) < 2.1) gaze = { yaw, pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
      }
    }

    const fast = this.base === 'walk' || this.base === 'dance' || this.gesture === 'knock' || this.gesture === 'startle' || this.gesture === 'kick';
    this.rig.update(still ? dt * 0.04 : dt, pose, face, gaze, fast ? 18 : 9);
    this.rig.root.position.copy(this.pos);
    this.rig.root.rotation.set(0, this.yaw, 0);
    this.rig.j.tilt.rotation.x = -this.tilt * Math.PI / 2;
    if (this.infection && !this.infection.update(dt)) { this.infection = null; if (!this.mutations.length) this.sys.onRecovered(this); }
    this._mutate(dt);
    this.rig.root.updateMatrixWorld(true);

    if (this.held) {
      const p = this.held;
      if (!this.sys.props.props.has(p.id)) this.held = null;
      else {
        this.rig.j.gripR.getWorldPosition(_v);
        for (const q of [p.body.position, p.body.previousPosition, p.body.interpolatedPosition]) q.set(_v.x, _v.y, _v.z);
        p.body.velocity.set(0, 0, 0);
        p.body.angularVelocity.set(0, 0, 0);
        p.object.position.copy(_v);
      }
    }
  }

  _syncBody(dt) {
    const b = this.body, k = 1 / Math.max(dt, 1 / 120);
    const y = this.tilt > 0.5 || this.mutation('glitchSpider')?.climb ? -5 : 0; // sleeping subjects don't block the ball
    b.velocity.set((this.pos.x - b.position.x) * k, 0, (this.pos.z - b.position.z) * k);
    if (b.velocity.length() > 6) b.velocity.set(0, 0, 0);
    b.position.set(this.pos.x, y, this.pos.z);
  }
}
