// Runs both subjects: what they perceive, how they react to the players and to each other.
import * as THREE from 'three';
import { SUBJECTS } from '../data/subjects.data.js';
import { Subject } from './subject.js';
import { BEHAVIORS } from './behaviors.js';
import { NavGrid, chamberObstacles } from './nav.js';

export class SubjectSystem {
  constructor(game, layout) {
    this.game = game;
    this.cfg = game.cfg.subjects;
    this.scene = game.scene;
    this.physics = game.physics;
    this.props = game.props;
    this.sfx = game.sfx;
    this.music = game.music;
    this.speech = game.speech;
    this.time = 0;
    this.alarm = false;
    this.teamCooldown = 0;
    this.talkQueue = [];
    this.later = []; // { t, fn } small delayed reactions
    this.tapTimes = [];
    this.lastReact = new Map();

    this.nav = new NavGrid({
      bounds: { x0: -7.6, x1: 7.6, z0: -8.6, z1: -0.6 },
      obstacles: chamberObstacles(layout), cell: 0.2, inflate: 0.28,
    });
    this.chairs = layout.furniture.filter((f) => f.type === 'chair').map((f, i) => ({ key: 'chair' + i, x: f.x, z: f.z, yaw: f.rotY }));
    this.pointTargets = layout.furniture
      .filter((f) => ['shelfUnit', 'virusMachine', 'fridge', 'injectorStation'].includes(f.type))
      .map((f) => new THREE.Vector3(f.x, 1.2, f.z));

    this.subjects = [];
    this.arm = game.lab.equipment.arm.arm; // ceiling robot arm: { active, tip, dir, mount }
    for (const d of SUBJECTS) this.subjects.push(new Subject(d, this));
    game.events.on('*', (data, type) => this.onEvent(type, data));
  }

  get(id) { return this.subjects.find((s) => s.data.id === id); }

  // ------------------------------------------------------------ perception
  playerPos() { return this.game.player.body.position; }
  playerEye() { return this.game.camera.position; }
  playerNear(d = 6) { return this.playerPos().z < d; }

  chamberProps(filter) {
    return [...this.props.props.values()].filter((p) => p.body.position.z < -0.3 && !p.held && !p.broken && filter(p));
  }
  ball() { return this.chamberProps((p) => p.typeId === 'ball')[0] || null; }

  freeChair(s) {
    const free = this.chairs.filter((c) => s.other.seat !== c.key);
    return free.sort((a, b) => s.distTo(a) - s.distTo(b))[0] || null;
  }

  /** Where a subject looks when its behavior doesn't say. */
  defaultGaze(s) {
    if (s.base === 'walk') return null;
    const watching = Math.sin(this.time * 0.35 + s.seed) * 0.5 + 0.5 < s.data.gazeAtPlayer;
    if (watching && this.playerNear(9)) return this.playerEye();
    if (s.distTo(s.other.pos) < 3) return s.other.headWorld();
    return null;
  }

  nextConversation(all) {
    if (!this.talkQueue.length) this.talkQueue = [...all].sort(() => Math.random() - 0.5);
    return this.talkQueue.pop();
  }

  // ------------------------------------------------------------ decisions
  chooseBehavior(s) {
    if (s.mutations.some((m) => !m.grown && !m.leaving)) return 'mutating';
    if (this.alarm) return 'panic';
    if (this.arm.active) return this.armMood(s);
    if (s.infection && s.infection.t > s.infection.virus.onset && Math.random() < 0.4) return 'symptoms';
    const m = s.meters;
    const allowed = (name) => s.mutations.every((x) => x.allows(name));
    if (m.trust < this.cfg.hideTrust && Math.random() < 0.4 && allowed('hide')) return 'hide';
    const options = [];
    let total = 0;
    const weights = { ...s.data.weights };
    for (const x of s.mutations) if (x.grown) Object.assign(weights, x.weights);
    for (const [name, weight] of Object.entries(weights)) {
      const b = BEHAVIORS[name];
      if (!allowed(name)) continue;
      if (b.can && !b.can(s, this)) continue;
      let w = weight * (b.want ? b.want(s, this) : 1);
      const ago = s.history.lastIndexOf(name);
      if (ago >= 0) w *= 0.12 + 0.12 * (s.history.length - 1 - ago); // avoid repeats
      if (w > 0) { options.push([name, w]); total += w; }
    }
    let r = Math.random() * total;
    for (const [name, w] of options) { r -= w; if (r <= 0) return name; }
    return 'wander';
  }

  /** How a subject feels about being injected depends on trust. */
  armMood(s) {
    const c = this.game.cfg.injector, t = s.meters.trust;
    return t >= c.cooperateTrust ? 'cooperate' : t < c.refuseTrust ? 'dodge' : 'wary';
  }

  /** A dart hit someone. */
  inject(s, virus) {
    const found = this.game.research.injected(virus, s.name);
    this.sfx.splash(s.headWorld());
    s.infect(virus);
    this.game.events.emit('injected', { subject: s, virus });
    this.game.hud.toast(`${s.name} received ${virus.name}.`);
    for (const f of found) this.after(virus.onset + 2, () => this.game.hud.toast(`Discovered: ${f}`, 5000));
    this.react(s, 'injected');
    if (!s.other.asleep) this.react(s.other, 'otherInjected', { pos: s.headWorld() }, 2.2);
  }

  onRecovered(s) {
    this.game.hud.toast(`${s.name} is back to normal. For now.`);
    if (!s.asleep && s.priority < 2) { s.setEmotion('happy', 3); s.say(s.data.recoverLines); }
  }

  // ------------------------------------------------------------ events from the lab
  onEvent(type, data) {
    if (type === 'alarmOn') this.alarm = true;
    if (type === 'alarmOff') this.alarm = false;

    if (type === 'glassTap') {
      this.tapTimes = this.tapTimes.filter((t) => this.time - t < this.cfg.tapSpamWindow);
      this.tapTimes.push(this.time);
      if (this.tapTimes.length >= this.cfg.tapSpamCount) { type = 'glassTapSpam'; this.tapTimes = []; }
    }
    if (type === 'mutationStage') {
      const o = data.subject.other;
      if (data.stage === 'emergence' && !o.asleep) this.react(o, 'otherMutated', { pos: data.subject.headWorld() }, 1.2);
      return;
    }
    if (type === 'mutationGrown') return;
    if (type === 'powerOn') for (const s of this.subjects) for (const m of s.mutations) m.onPower?.();
    if (type === 'machineChanged') {
      // Double Head has an opinion (two, actually) about the mix
      for (const s of this.subjects) {
        const m = s.mutation('doubleHead');
        if (!m?.grown || s.asleep || s.priority > 0 || this.time < (m.nextAdvice ?? 0)) continue;
        m.nextAdvice = this.time + this.game.cfg.mutation.doubleHead.adviceEvery;
        this.after(1.5, () => { if (s.priority === 0) s.run('adviseMix'); });
      }
      return;
    }
    if (type === 'armOn') { for (const s of this.subjects) if (!s.asleep) s.run(this.armMood(s)); return; }
    if (type === 'foodDelivered') { this.after(0.6, () => this.offerFood(data.prop)); return; }
    if (type === 'toyDelivered') { this.after(0.8, () => this.offerToy(data.prop)); return; }

    // the closest one answers first, the other a moment later
    const x = data.x ?? this.playerPos().x;
    const order = [...this.subjects].sort((a, b) => Math.abs(a.pos.x - x) - Math.abs(b.pos.x - x));
    order.forEach((s, i) => this.react(s, type, data, i * 1.9));
  }

  react(s, type, data = {}, delay = 0) {
    const r = s.data.reactions[type];
    if (!r) return;
    const seen = type === 'glassTapSpam' ? 'glassTap' : type;
    if (type !== 'glassTapSpam') s.memory[seen] = (s.memory[seen] || 0) + 1;
    const n = s.memory[seen] || 1;
    if (s.asleep && !r.wakes) return;

    // repeated mistreatment stings more when trust is already low
    const k = (r.trust || 0) < 0 ? 1 + (100 - s.meters.trust) / 200 : 1;
    s.feel({ trust: (r.trust || 0) * k, stress: r.stress, stability: -(Math.max(0, (r.stress || 0) - 10)) * 0.4 });

    const key = s.data.id + type;
    if (this.time - (this.lastReact.get(key) ?? -99) < this.cfg.reactCooldown) return;
    this.lastReact.set(key, this.time);
    this.after(delay, () => {
      if (type.startsWith('alarm') && (type === 'alarmOn') !== this.alarm) return;
      if (type === 'alarmOff') s.stop(); // the all-clear ends any panic
      if (r.behavior) s.run(r.behavior, r.behavior === 'dance' ? r.lines : undefined);
      else if (r.gesture) s.run('react', { r, n, at: data.pos ? new THREE.Vector3(data.pos.x, data.pos.y, data.pos.z) : undefined });
      else { s.setEmotion(r.emotion, 5); if (!s.gen || s.priority === 0) s.say(r.lines, { n }); }
    });
  }

  /** Whoever is hungrier goes for it; the other one notices. */
  offerFood(prop) {
    if (!this.props.props.has(prop.id) || prop.claimed?.behavior === 'fetchFood') return;
    const free = this.subjects.filter((s) => s.priority < 2 && !s.asleep);
    if (!free.length) return; // picked up later by scan()
    const s = free.sort((a, b) => b.needs.hunger + b.distTo(prop.body.position) * -4 - (a.needs.hunger + a.distTo(prop.body.position) * -4))[0];
    if (s.run('fetchFood', prop)) {
      prop.claimed = s;
      const o = s.other;
      this.after(3, () => {
        if (o.asleep || o.priority > 0 || this.chamberProps((p) => p.def.food).length > 0) return;
        o.feel({ trust: -2, stress: 3 });
        o.run('jealous');
      });
    }
  }

  offerToy(prop) {
    if (!this.props.props.has(prop.id)) return;
    const free = this.subjects.filter((s) => s.priority < 2 && !s.asleep);
    if (!free.length) return;
    const s = free.sort((a, b) => b.needs.bored - a.needs.bored)[0];
    if (prop.typeId === 'ball') s.run('playBall'); else s.run('playToy', prop);
  }

  onSubjectHit(s, e) {
    const p = e.body.userData?.prop;
    if (!p || p.held) return;
    const v = e.body.velocity;
    if (Math.hypot(v.x, v.y, v.z) < this.cfg.hitSpeed || (p.lastKicker === s && this.time - p.kickTime < 1)) return;
    if (this.time - (s.lastHit ?? -9) < 4) return;
    s.lastHit = this.time;
    const o = s.other;
    this.after(0.01, () => this.react(s, 'ballHit', { pos: o.headWorld() }));
    this.after(0.9, () => { if (!o.asleep) o.run('laughAt'); });
  }

  after(t, fn) { this.later.push({ t, fn }); }

  // ------------------------------------------------------------ per frame
  update(dt) {
    this.time += dt;
    const due = this.later.filter((l) => (l.t -= dt) <= 0);
    this.later = this.later.filter((l) => l.t > 0);
    for (const l of due) l.fn();

    this.teamCooldown -= dt;
    const [a, b] = this.subjects;
    const limit = this.cfg.teamUpTrust;
    if (this.teamCooldown <= 0 && a.meters.trust < limit && b.meters.trust < limit && !a.asleep && !b.asleep && a.priority < 2 && b.priority < 2) {
      this.teamCooldown = this.cfg.teamUpCooldown;
      const spot = { x: Math.max(-6.5, Math.min(6.5, this.playerPos().x)) };
      const aLeft = a.pos.x < b.pos.x;
      b.run('teamUp', { side: aLeft ? 1 : -1, spot, lead: true });
      a.run('teamUp', { side: aLeft ? -1 : 1, spot, lead: false });
    }

    // leftover food lying around gets eaten eventually
    this.scan = (this.scan ?? 3) - dt;
    if (this.scan <= 0) {
      this.scan = 3;
      const f = this.chamberProps((p) => p.def.food).find((p) => !p.claimed || p.claimed.behavior !== 'fetchFood');
      if (f) this.offerFood(f);
    }

    for (const s of this.subjects) s.update(dt);
  }

  debugText() {
    return this.subjects.map((s) => {
      const m = s.meters, n = s.needs, f = (v) => String(Math.round(v)).padStart(3);
      return `${s.name.padEnd(6)} ${String(s.behavior).padEnd(11)} trust${f(m.trust)} stress${f(m.stress)} stability${f(m.stability)} | hungry${f(n.hunger)} tired${f(n.tired)} bored${f(n.bored)}${s.infection ? ` | ${s.infection.virus.name} ${Math.round(s.infection.timeLeft)}s` : ''}`;
    }).join('\n');
  }
}
