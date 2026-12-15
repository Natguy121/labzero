// Behavior registry. Each behavior is a generator: `yield` = wait one frame.
// Add one by adding an entry here and a weight in data/subjects.data.js.
//
// priority: higher interrupts lower (0 idle, 1 social, 2 needs, 3 reaction, 4 panic)
// can(s, w): optional, whether it makes sense right now
// want(s, w): optional multiplier on the subject's weight for it
import { CONVERSATIONS } from '../data/subjects.data.js';
import { doubleHeadBehaviors } from './mutations/doubleHead.js';
import { glitchSpiderBehaviors } from './mutations/glitchSpider.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rnd = (a, b) => a + Math.random() * (b - a);
const GLASS_Z = -0.62; // where subjects stand at the glass

const glassSpot = (s, w, x = w.playerPos().x) => ({ x: Math.max(-7.2, Math.min(7.2, x)), z: GLASS_Z });
const maybeSay = (s, lines, chance = 0.6) => (Math.random() < chance ? s.say(lines) : 0);

export const BEHAVIORS = {
  ...doubleHeadBehaviors,
  ...glitchSpiderBehaviors,

  // ---------------------------------------------------------------- mutations growing and fading
  mutating: {
    priority: 5,
    * run(s) {
      for (;;) {
        const m = s.mutations.find((x) => !x.grown && !x.leaving);
        if (!m) return;
        yield* m.fullGrowth();
      }
    },
  },
  reverting: {
    priority: 5,
    * run(s, w, m) {
      yield* s.getUp();
      yield* m.shrink();
      s.removeMutation(m);
      w.game.hud.toast(`${s.name}'s ${m.def.name} has worn off.`);
      yield* s.wait(0.5);
    },
  },
  // ---------------------------------------------------------------- idle
  wander: {
    priority: 0,
    * run(s, w) {
      for (let i = 0, n = 1 + Math.floor(Math.random() * 3); i < n; i++) {
        yield* s.goTo(w.nav.randomFree());
        if (i === 0) maybeSay(s, s.data.lines.wander, 0.45);
        yield* s.wait(rnd(0.8, 2.5));
      }
    },
  },

  sit: {
    priority: 0,
    can: (s, w) => w.freeChair(s),
    * run(s, w) {
      const c = w.freeChair(s);
      if (!(yield* sitOn(s, c))) return;
      maybeSay(s, s.data.lines.sit, 0.5);
      yield* s.wait(rnd(7, 16));
      yield* s.getUp();
    },
  },

  sleep: {
    priority: 0,
    can: (s) => s.needs.tired > 45 && s.meters.stress < 55,
    want: (s) => s.needs.tired / 35,
    * run(s, w) {
      const b = s.data.bed, stand = { x: b.x + b.side * 0.88, z: -6.7 };
      if (!(yield* s.goTo(stand))) return;
      s.setEmotion('sleepy', 4);
      yield* s.act('stretch');
      s.anchor = stand;
      s.setBase('lie');
      const L = s.data.look;
      yield* s.glide({ x: b.x, y: 0.62 + (L.belly ? 0.17 : 0.11), z: -7.68 + (L.thigh + L.shin + L.foot + L.torso + 0.2), yaw: 0, tilt: 1 }, 1.1);
      for (let t = rnd(25, 45), z = 2; t > 0 && (s.needs.tired > 5 || t > 15); t -= s.dt) {
        z -= s.dt;
        if (z < 0) { z = 3.4; w.speech.say(s, pick(['Zzz...', 'Zzzzz...', 'zzz']), 1.8, 'sleep'); w.sfx.snore(s.data.voice, s.headWorld()); }
        yield;
      }
      yield* s.getUp();
      s.setEmotion('sleepy', 3);
      yield* s.act('stretch');
    },
  },

  stretch: {
    priority: 0,
    * run(s) { maybeSay(s, s.data.lines.stretch); yield* s.act('stretch'); yield* s.wait(0.6); },
  },

  knock: {
    priority: 0,
    want: (s, w) => (w.playerNear() ? 1.6 : 0.3),
    * run(s, w) {
      if (!(yield* s.goTo(glassSpot(s, w)))) return;
      yield* s.face({ x: s.pos.x, z: 5 });
      yield* knock(s, w);
      yield* s.speak(s.data.lines.knock);
      yield* s.wait(1.5);
    },
  },

  wave: {
    priority: 0,
    can: (s, w) => w.playerNear(),
    * run(s, w) {
      yield* s.goTo(glassSpot(s, w), { stop: 1.5 });
      yield* s.face(() => w.playerPos());
      s.setEmotion('happy', 3);
      s.say(s.data.lines.wave);
      yield* s.act('wave');
      yield* s.wait(0.8);
    },
  },

  point: {
    priority: 0,
    * run(s, w) {
      const target = pick(w.pointTargets);
      yield* s.goTo(glassSpot(s, w, target.x * 0.6));
      yield* s.face(target);
      s.lookAt = target;
      s.say(s.data.lines.point);
      yield* s.act('point');
      yield* s.wait(1);
    },
  },

  complain: {
    priority: 0,
    want: (s) => 0.6 + s.meters.stress / 50,
    * run(s, w) {
      yield* s.goTo(w.nav.randomFree(), { timeout: 5 });
      yield* s.face(() => w.playerPos());
      s.setEmotion('annoyed', 5);
      s.doGesture(pick(['armsCrossed', 'shrug', 'facepalm']));
      yield* s.speak(s.data.lines.complain);
      yield* s.wait(1.2);
    },
  },

  askFood: {
    priority: 0,
    can: (s) => s.needs.hunger > 45,
    want: (s) => s.needs.hunger / 45,
    * run(s, w) {
      yield* s.goTo(glassSpot(s, w));
      yield* s.face(() => w.playerPos());
      s.setEmotion('sad', 4);
      s.doGesture('rubBelly');
      yield* s.speak(s.data.lines.askFood);
      yield* s.wait(1.5);
    },
  },

  playBall: {
    priority: 0,
    can: (s, w) => w.ball(),
    want: (s) => 0.4 + s.needs.bored / 50,
    * run(s, w) {
      maybeSay(s, s.data.lines.playBall, 0.6);
      for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) {
        const b = w.ball();
        if (!b) return;
        const at = () => (w.ball() === b ? b.body.position : null);
        s.lookAt = at;
        if (!(yield* s.goTo(at, { stop: 0.55, timeout: 9, run: i > 0 })) || !at()) return;
        const pal = s.other, toPal = !pal.asleep && !pal.seat && Math.random() < 0.7;
        const aim = toPal ? pal.pos : w.nav.randomFree();
        yield* s.face(aim);
        s.doGesture('kick');
        yield* s.wait(0.3);
        if (at() && s.distTo(b.body.position) < 1.1) {
          const p = b.body.position, dx = aim.x - p.x, dz = aim.z - p.z, d = Math.hypot(dx, dz) || 1, v = 3.2 + d * 0.5;
          b.body.wakeUp();
          b.body.velocity.set(dx / d * v, rnd(1.2, 2.6), dz / d * v);
          b.lastKicker = s; b.kickTime = w.time;
          w.sfx.impact('rubber', 5, p);
          s.setEmotion('happy', 2);
        }
        s.needs.bored -= 12;
        yield* s.wait(1.1);
      }
      s.needs.bored = Math.max(0, s.needs.bored);
    },
  },

  mirror: {
    priority: 0,
    * run(s, w) {
      if (!(yield* s.goTo({ x: -6.9, z: -3.6 }))) return;
      yield* s.face({ x: -9, z: -3.6 });
      s.lookAt = { x: -8, y: 1.6, z: -3.6 };
      s.setEmotion('smirk', 4);
      yield* s.speak(s.data.lines.mirror);
      yield* s.wait(2);
    },
  },

  watchTV: {
    priority: 0,
    * run(s, w) {
      if (!(yield* s.goTo({ x: rnd(-1.4, 1.4), z: -7.2 }))) return;
      yield* s.face({ x: 0, z: -9 });
      s.lookAt = { x: 0, y: 2.2, z: -9 };
      yield* s.speak(s.data.lines.watchTV);
      yield* s.wait(rnd(3, 6));
    },
  },

  // stands at the glass, follows the player sideways and takes notes
  watchPlayer: {
    priority: 0,
    can: (s, w) => w.playerNear(8),
    * run(s, w) {
      s.lookAt = () => w.playerEye();
      for (let t = rnd(9, 16), note = 2; t > 0; t -= s.dt) {
        const spot = glassSpot(s, w);
        if (Math.abs(spot.x - s.pos.x) > 0.8) {
          yield* s.goTo(spot, { timeout: 4 });
          s.lookAt = () => w.playerEye();
        }
        yield* s.face(() => w.playerPos(), 0.25);
        note -= s.dt;
        if (note < 0) {
          note = 7;
          s.setEmotion('smirk', 3);
          s.doGesture('notes');
          s.say(s.data.lines.watchPlayer);
        }
        yield;
      }
    },
  },

  // ---------------------------------------------------------------- social
  chat: {
    priority: 1,
    can: (s, w) => !s.other.asleep && s.other.priority === 0 && !s.other.seat,
    * run(s, w) {
      const script = w.nextConversation(CONVERSATIONS);
      const talk = { done: false, ready: false, spot: w.nav.randomFree() };
      if (!s.other.run('chatPartner', talk)) return;
      const a = s, b = s.other;
      try {
        yield* s.goTo({ x: talk.spot.x - 0.55, z: talk.spot.z }, { timeout: 10 });
        for (let t = 0; !talk.ready && !talk.done && t < 8; t += s.dt) yield;
        yield* s.face(() => b.pos);
        for (const [who, line, emo] of script) {
          if (talk.done) return;
          const sp = a.data.id === who ? a : b, li = sp === a ? b : a;
          sp.lookAt = () => li.headWorld(); li.lookAt = () => sp.headWorld();
          sp.setEmotion(emo, 3.5);
          if (Math.random() < 0.5) sp.doGesture(pick(['shrug', 'smallWave', 'point'].slice(0, 2)));
          yield* s.wait(sp.say(line) + 0.55);
        }
        yield* s.wait(0.8);
      } finally { talk.done = true; }
    },
  },

  chatPartner: {
    priority: 1,
    * run(s, w, talk) {
      try {
        yield* s.goTo({ x: talk.spot.x + 0.55, z: talk.spot.z }, { timeout: 10 });
        yield* s.face(() => s.other.pos);
        talk.ready = true;
        for (let t = 0; !talk.done && t < 40; t += s.dt) yield* s.face(() => s.other.pos), yield;
      } finally { talk.done = true; }
    },
  },

  // the other one got treated better
  jealous: {
    priority: 1,
    * run(s, w) {
      yield* s.getUp();
      yield* s.face(() => s.other.pos);
      s.lookAt = () => s.other.headWorld();
      s.setEmotion('annoyed', 5);
      s.doGesture('armsCrossed');
      yield* s.speak(s.data.jealousLines);
      yield* s.wait(1.5);
    },
  },

  laughAt: {
    priority: 1,
    * run(s) {
      s.lookAt = () => s.other.headWorld();
      if (!s.anchor) yield* s.face(() => s.other.pos);
      s.setEmotion('laughing', 3);
      w_laugh(s);
      s.doGesture('laugh');
      yield* s.speak(s.data.laughLines);
      yield* s.wait(1);
    },
  },

  // both have had enough of the players
  teamUp: {
    priority: 2,
    * run(s, w, { side, spot, lead }) {
      if (!(yield* s.goTo({ x: spot.x + side * 0.45, z: GLASS_Z }))) return;
      s.lookAt = () => w.playerEye();
      yield* s.face(() => w.playerPos());
      s.setEmotion('angry', 12);
      if (!lead) yield* s.wait(3.6);
      s.doGesture('armsCrossed');
      yield* s.speak(s.data.teamLines);
      for (let i = 0; i < 3; i++) { yield* s.face(() => w.playerPos()); s.setEmotion('angry', 5); yield* s.act('armsCrossed'); }
      yield* knock(s, w);
    },
  },

  hide: {
    priority: 1,
    * run(s, w) {
      yield* s.goTo({ x: s.data.bed.x * 0.98 + s.data.bed.side * 1.1, z: -8.4 }, { run: true });
      yield* s.face({ x: s.pos.x, z: -20 });
      s.lookAt = { x: s.pos.x, y: 0.3, z: -9 };
      s.setEmotion('sad', 12);
      yield* s.speak(s.data.hideLines);
      yield* s.wait(rnd(6, 12));
    },
  },

  // ---------------------------------------------------------------- needs & gifts
  fetchFood: {
    priority: 2,
    * run(s, w, prop) {
      const ok = () => (w.props.props.has(prop.id) && !prop.held ? prop.body.position : null);
      s.lookAt = ok;
      s.setEmotion('happy', 5);
      try {
        if (!(yield* s.goTo(ok, { stop: 0.5, run: s.needs.hunger > 60 })) || !ok()) {
          s.lookAt = null;
          if (!ok()) { s.setEmotion('sad', 3); yield* s.wait(1); }
          return;
        }
        s.doGesture('pickUp');
        yield* s.wait(0.5);
        if (!ok()) return;
        s.take(prop);
        yield* s.wait(0.4);
        s.lookAt = null;
        yield* s.face(() => w.playerPos());
        s.doGesture('eat');
        const start = prop.object.scale.x;
        for (let bite = 1; bite <= 4; bite++) {
          yield* s.wait(1.25);
          if (!w.props.props.has(prop.id)) return;
          w.sfx.munch(s.headWorld());
          prop.object.scale.setScalar(start * (1 - bite * 0.2));
        }
        const type = prop.def.food;
        s.held = null;
        w.props.remove(prop);
        for (const m of s.mutations) m.onAte?.(type);
        s.doGesture(null);
        s.needs.hunger = Math.max(0, s.needs.hunger - 55);
        s.feel({ trust: s.data.taste[type] ?? 5, stress: -6 });
        s.setEmotion(s.data.id === 'bruno' ? 'happy' : 'smirk', 4);
        yield* s.speak(s.data.lines.eat);
      } finally { if (s.held) s.letGo(); }
    },
  },

  playToy: {
    priority: 2,
    * run(s, w, prop) {
      const ok = () => (w.props.props.has(prop.id) && !prop.held ? prop.body.position : null);
      s.lookAt = ok;
      try {
        if (!(yield* s.goTo(ok, { stop: 0.5 })) || !ok()) return;
        s.doGesture('pickUp');
        yield* s.wait(0.5);
        if (!ok()) return;
        s.take(prop);
        s.doGesture('hold');
        s.lookAt = () => prop.body.position;
        s.setEmotion('happy', 8);
        s.say(s.data.lines.toy);
        for (let i = 0; i < 4; i++) { yield* s.wait(rnd(0.7, 1.3)); w.sfx.impact(prop.def.surface, 5, prop.body.position); }
        s.needs.bored = Math.max(0, s.needs.bored - 50);
        s.feel({ trust: 5, stress: -8 });
      } finally {
        if (s.held) s.letGo({ x: Math.sin(s.yaw) * 1.5, y: 1.5, z: Math.cos(s.yaw) * 1.5 });
        s.doGesture(null);
      }
    },
  },

  dance: {
    priority: 1,
    * run(s, w, lines) {
      yield* s.getUp();
      yield* s.goTo(w.nav.randomFree(), { timeout: 3 });
      yield* s.face(() => w.playerPos());
      s.say(lines ?? s.data.lines.dance);
      s.setEmotion('happy', 12);
      s.musicBpm = w.music.bpm;
      s.setBase('dance');
      const start = s.yaw;
      for (let t = s.data.id === 'bruno' ? rnd(14, 24) : rnd(7, 12); t > 0 && w.music.track === 'funky'; t -= s.dt) {
        s.yaw = start + Math.sin(w.time * 0.8) * 0.6;
        s.needs.bored = Math.max(0, s.needs.bored - 2 * s.dt);
        yield;
      }
    },
  },

  // ---------------------------------------------------------------- reactions
  // driven by the `reactions` table in data/subjects.data.js
  react: {
    priority: 3,
    * run(s, w, { r, n, at }) {
      if (s.tilt < -0.3) yield* s.getUp(); // was lying on its face
      const wasAsleep = s.tilt > 0.3;
      if (wasAsleep) { yield* s.getUp(); yield* s.speak(s.data.lines.wake); }
      const look = at ?? (() => w.playerEye());
      s.lookAt = look;
      s.setEmotion(r.emotion, 4);
      if (r.gesture === 'startle') { s.doGesture('startle'); yield* s.wait(0.5); }
      if (!s.anchor) yield* s.face(look);
      const d = s.say(r.lines, { n });
      if (r.gesture && r.gesture !== 'startle') s.doGesture(r.gesture);
      yield* s.wait(d);
      if (r.approach) {
        yield* s.goTo(glassSpot(s, w), { stop: 0.7, timeout: 7 });
        s.lookAt = look;
        yield* s.face(() => w.playerPos());
      }
      yield* s.wait(0.8);
    },
  },

  // ---------------------------------------------------------------- the injector arm
  // trusting subjects walk up and hold still
  cooperate: {
    priority: 2,
    * run(s, w) {
      const arm = w.arm, side = s.data.id === 'bruno' ? -1 : 1;
      s.lookAt = () => arm.tip;
      s.setEmotion(s.data.id === 'bruno' ? 'happy' : 'worried', 4);
      s.say(s.data.armLines.cooperate);
      yield* s.goTo({ x: arm.mount.x + side * 0.65, z: arm.mount.z - 2.1 }, { stop: 0.2 });
      for (let t = 0; arm.active && t < 60; t += s.dt) { yield* s.face(arm.tip); yield; }
    },
  },
  // unsure: keeps its distance and paces
  wary: {
    priority: 2,
    * run(s, w) {
      const arm = w.arm;
      s.setEmotion('worried', 4);
      s.say(s.data.armLines.wary);
      for (let t = 0, x = 1; arm.active && t < 60; x = -x) {
        const t0 = w.time;
        yield* s.goTo({ x: arm.mount.x + x * rnd(0.8, 2.2), z: -6.2 - Math.random() }, { timeout: 5 });
        s.lookAt = () => arm.tip;
        yield* s.face(arm.tip);
        s.doGesture('armsCrossed');
        yield* s.wait(rnd(0.8, 2));
        t += w.time - t0;
      }
    },
  },
  // refuses: runs to wherever the arm is not pointing
  dodge: {
    priority: 2,
    * run(s, w) {
      const arm = w.arm;
      s.say(s.data.armLines.refuse);
      while (arm.active) {
        s.setEmotion('scared', 3);
        const aim = Math.atan2(arm.dir.x, arm.dir.z);
        let best = null, score = -Infinity;
        for (let i = 0; i < 14; i++) {
          const p = w.nav.randomFree(), a = Math.atan2(p.x - arm.mount.x, p.z - arm.mount.z);
          const v = Math.abs(Math.atan2(Math.sin(a - aim), Math.cos(a - aim))) + Math.random() * 0.4 - s.distTo(p) * 0.04;
          if (v > score) { score = v; best = p; }
        }
        yield* s.goTo(best, { run: true, timeout: 4 });
        s.lookAt = () => arm.tip;
        for (let t = rnd(0.5, 1.3); t > 0 && arm.active; t -= s.dt) yield;
        if (Math.random() < 0.3) s.say(s.data.armLines.refuse);
      }
      yield;
    },
  },

  // noticing that something is wrong with you
  symptoms: {
    priority: 1,
    * run(s, w) {
      const id = s.infection?.main;
      if (!id) { yield; return; }
      if (Math.random() < 0.5) yield* s.goTo(Math.random() < 0.5 ? { x: -6.9, z: -3.6 } : glassSpot(s, w), { timeout: 9 });
      s.setEmotion(pick(['worried', 'surprised', 'scared']), 4);
      s.doGesture(pick(['rubBelly', 'shrug', 'startle', 'coverEars']));
      yield* s.speak(s.data.symptomLines[id]);
      yield* s.wait(rnd(0.5, 1.5));
    },
  },

  panic: {
    priority: 4,
    * run(s, w) {
      s.setEmotion('scared', 4);
      yield* s.getUp();
      yield* s.act('startle');
      s.say(s.data.lines.panic);
      for (let i = 0; i < 4 && w.alarm; i++) {
        s.setEmotion('scared', 5);
        yield* s.goTo(w.nav.randomFree(), { run: true, timeout: 2.2 });
      }
      // Bruno hides behind Vera; Vera tries the glass
      if (s.data.id === 'vera' && w.alarm) {
        yield* s.goTo(glassSpot(s, w), { run: true });
        yield* s.face({ x: s.pos.x, z: 5 });
        yield* knock(s, w);
        s.say(s.data.lines.panic);
        yield* knock(s, w);
      } else if (w.alarm) {
        yield* s.goTo(() => ({ x: s.other.pos.x + 0.8, z: Math.max(-8, s.other.pos.z - 0.9) }), { run: true, stop: 0.3, timeout: 5 });
      }
      s.setBase('cower');
      for (let t = 0; w.alarm && t < 60; t += s.dt) { s.setEmotion('scared', 1); yield; }
      s.setBase('stand');
      yield* s.wait(0.4);
    },
  },
};

function w_laugh(s) { s.sys.sfx.laugh(s.data.voice, s.headWorld()); }

function* knock(s, w) {
  s.doGesture('knock');
  for (let i = 0; i < 3; i++) { yield* s.wait(i ? 0.45 : 0.3); w.sfx.knock(s.headWorld()); }
  yield* s.wait(0.5);
}

function* sitOn(s, c) {
  const front = { x: c.x + Math.sin(c.yaw) * 0.72, z: c.z + Math.cos(c.yaw) * 0.72 };
  if (!(yield* s.goTo(front))) return false;
  if (s.other.seat === c.key) return false;
  s.seat = c.key;
  s.anchor = front;
  yield* s.face({ x: front.x + Math.sin(c.yaw), z: front.z + Math.cos(c.yaw) });
  s.setBase('sit');
  yield* s.glide({ x: c.x + Math.sin(c.yaw) * 0.04, z: c.z + Math.cos(c.yaw) * 0.04, yaw: c.yaw }, 0.7);
  return true;
}
