// M02 GLITCH SPIDER: four huge legs that are not entirely there. They carry the subject over
// floor, walls and ceiling, stutter, teleport, and sometimes forget to exist.
// Counters: a flashlight freezes it, rebooting the power stabilises it for a while.
//
// Legs live in world space: each foot is planted on a surface and steps when the body has
// moved too far; a two-bone IK connects it to the subject's back.
import * as THREE from 'three';
import { Mutation } from './base.js';
import { GLITCH_SPIDER } from '../../data/mutations.data.js';

const sin = Math.sin, cos = Math.cos, max = Math.max, min = Math.min;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const hash = (n) => { const v = sin(n * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const _v2 = V();
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();

// inside of the chamber, and where walls may be climbed
const ROOM = { x0: -7.82, x1: 7.82, y0: 0, y1: 3.94, z0: -8.82, z1: -0.34 };

/** "H-h-hello w0rld" */
export function glitchText(line) {
  const sub = { o: '0', e: '3', a: '4', i: '1', s: '5' };
  return line.split(' ').map((w) => {
    if (w.length > 2 && Math.random() < 0.22) w = `${w[0]}-${w[0].toLowerCase()}-${w}`;
    return Math.random() < 0.3 ? w.replace(/[oeais]/, (c) => sub[c]) : w;
  }).join(' ');
}

// ---------------------------------------------------------------- shared materials
let MAT = null;
function materials() {
  if (MAT) return MAT;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#ff00dc' : '#08080a'; g.fillRect(x * 8, y * 8, 8, 8); }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 4);
  const ghost = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending });
  MAT = {
    black: new THREE.MeshStandardMaterial({ color: 0x0c0b12, roughness: 0.28, metalness: 0.35 }),
    check: new THREE.MeshBasicMaterial({ map: tex }),
    cubes: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }),
    red: ghost(0xff1038), blue: ghost(0x1060ff),
  };
  return MAT;
}
let WEB = null;
function webMaterial() {
  if (WEB) return WEB;
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  const draw = (color, dx, w) => {
    g.strokeStyle = color; g.lineWidth = w;
    const n = 11, ang = (i) => i / n * Math.PI * 2 + 0.35 * hash(i), R = (i) => 200 + 50 * hash(i + 9);
    for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(256 + dx, 256); g.lineTo(256 + dx + cos(ang(i)) * R(i), 256 + sin(ang(i)) * R(i)); g.stroke(); }
    for (let r = 1; r < 8; r++) {
      g.beginPath();
      for (let i = 0; i <= n; i++) {
        const k = i % n, q = r / 7.6 * R(k) * (0.94 + 0.1 * hash(k * 7 + r)), x = 256 + dx + cos(ang(k)) * q, y = 256 + sin(ang(k)) * q;
        if (!i) g.moveTo(x, y);
        else { const p = (i - 1) % n, pq = r / 7.6 * R(p) * 0.82, ma = (ang(p) + ang(k) + (k === 0 ? Math.PI * 2 : 0)) / 2; g.quadraticCurveTo(256 + dx + cos(ma) * pq, 256 + sin(ma) * pq, x, y); }
      }
      g.stroke();
    }
  };
  draw('rgba(255,30,70,.75)', -4, 2.5); draw('rgba(40,200,255,.75)', 4, 2.5); draw('rgba(245,250,255,.95)', 0, 2.6);
  for (let i = 0; i < 14; i++) { g.clearRect(hash(i) * 512, hash(i + 40) * 512, 20 + hash(i + 80) * 70, 5); g.fillStyle = ['#2af5e0', '#ff2a5a', '#ff00dc'][i % 3]; if (i % 2) g.fillRect(150 + hash(i + 3) * 210, 150 + hash(i + 5) * 210, 9, 9); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return (WEB = t);
}

// ==================================================================== ONE LEG
const FEMUR = new THREE.CylinderGeometry(0.043, 0.07, 1, 12).translate(0, 0.5, 0);
const TIBIA = new THREE.CylinderGeometry(0.009, 0.045, 1, 12).translate(0, 0.5, 0);
const KNEE = new THREE.SphereGeometry(0.064, 14, 10);
const HIP = new THREE.SphereGeometry(0.086, 14, 10);

class Leg {
  constructor(parent, index, size) {
    const M = materials();
    this.i = index;
    this.side = index % 2 ? -1 : 1;
    this.fore = index < 2 ? 1 : -1;
    this.L1 = 0.95 * size; this.L2 = 1.3 * size; this.size = size;
    this.group = new THREE.Group();
    parent.add(this.group);
    const mk = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = mat === M.black; m.raycast = () => {}; m.frustumCulled = false; this.group.add(m); return m; };
    const set = (mat) => [mk(FEMUR, mat), mk(TIBIA, mat), mk(KNEE, mat), mk(HIP, mat)];
    this.solid = set(M.black); this.red = set(M.red); this.blue = set(M.blue);
    this.cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.cubes, 15);
    this.cubes.raycast = () => {}; this.cubes.frustumCulled = false; this.cubes.castShadow = true;
    const col = [0x0c0b12, 0x0c0b12, 0x2af5e0, 0x0c0b12, 0xff2a5a].map((c) => new THREE.Color(c));
    for (let k = 0; k < 15; k++) this.cubes.setColorAt(k, col[k % 5]);
    this.group.add(this.cubes);
    this.foot = V(); this.from = V(); this.to = V();
    this.step = 1; // 1 = planted
    this.on = false;
    this.hip = V(); this.knee = V();
  }

  home(out, P, up, fwd, right) {
    const s = this.size;
    out.copy(P).addScaledVector(fwd, (this.fore > 0 ? 0.85 : -0.7) * s).addScaledVector(right, this.side * (this.fore > 0 ? 1.0 : 1.1) * s);
    out.x = min(ROOM.x1, max(ROOM.x0, out.x)); out.y = min(ROOM.y1, max(ROOM.y0, out.y));
    return out;
  }

  solve(hip, up, right) {
    this.hip.copy(hip);
    const d = _a.copy(this.foot).sub(hip), len = min(d.length(), (this.L1 + this.L2) * 0.995);
    d.normalize();
    const a = (len * len + this.L1 ** 2 - this.L2 ** 2) / (2 * len), h = Math.sqrt(max(0, this.L1 ** 2 - a * a));
    // the knee points up and outwards
    const bend = _b.copy(up).addScaledVector(right, this.side * 0.45);
    bend.addScaledVector(d, -bend.dot(d)).normalize();
    this.knee.copy(hip).addScaledVector(d, a).addScaledVector(bend, h);
  }

  /** style: 0 solid black, 1 missing-texture checkerboard, 2 split into cubes, 3 invisible */
  draw(style, split, right, q, eye) {
    const show = this.on && style !== 3;
    this.group.visible = show;
    if (!show) return;
    // the coloured ghosts sit slightly further from the camera, so only their edges show
    const away = _v2.copy(this.knee).sub(eye).normalize().multiplyScalar(0.11);
    const M = materials(), place = (set, off) => {
      const h = _c.copy(this.hip).addScaledVector(right, off), k = _d.copy(this.knee).addScaledVector(right, off), f = _e.copy(this.foot).addScaledVector(right, off);
      if (off) { h.add(away); k.add(away); f.add(away); }
      const span = (m, a, b) => { m.position.copy(a); const l = a.distanceTo(b); m.scale.set(this.size, l, this.size); m.quaternion.setFromUnitVectors(UP, _a.copy(b).sub(a).divideScalar(l || 1)); };
      span(set[0], h, k); span(set[1], k, f);
      set[2].position.copy(k); set[2].scale.setScalar(this.size); set[3].position.copy(h); set[3].scale.setScalar(this.size);
    };
    const cubes = style === 2;
    this.cubes.visible = cubes;
    for (const m of this.solid) { m.visible = !cubes; m.material = style === 1 ? M.check : M.black; }
    if (!cubes) place(this.solid, 0);
    const ghosts = split > 0.004 && !cubes;
    for (const m of [...this.red, ...this.blue]) m.visible = ghosts;
    if (ghosts) { place(this.red, split); place(this.blue, -split); }
    if (cubes) {
      for (let k = 0; k < 15; k++) {
        const t = k / 14, p = t < 0.42 ? _c.lerpVectors(this.hip, this.knee, t / 0.42) : _c.lerpVectors(this.knee, this.foot, (t - 0.42) / 0.58);
        const s = (0.12 - 0.07 * t) * this.size * (0.7 + 0.7 * hash(q + k * 3.1));
        p.x += (hash(q * 1.3 + k) - 0.5) * 0.16; p.y += (hash(q * 1.7 + k) - 0.5) * 0.16; p.z += (hash(q * 2.1 + k) - 0.5) * 0.16;
        this.cubes.setMatrixAt(k, _m.makeScale(s, s, s).setPosition(p));
      }
      this.cubes.instanceMatrix.needsUpdate = true;
    }
  }
}

// ==================================================================== THE MUTATION
export class GlitchSpider extends Mutation {
  constructor(s, virus) {
    super(s, 'glitchSpider', virus);
    this.data = GLITCH_SPIDER[s.data.id];
    const c = this.c = this.g.cfg.mutation.glitchSpider;
    this.root = new THREE.Group();
    this.w.scene.add(this.root);
    this.legs = [0, 1, 2, 3].map((i) => new Leg(this.root, i, this.size));
    this.lift = 0; this.liftTo = 0;
    this.lean = 0;
    this.jitter = 0; // buildup: how badly the back glitches
    this.up = V(0, 1, 0); this.fwd = V(0, 0, 1); this.right = V(1, 0, 0); this.P = V();
    this.climb = null; // { } while on a wall or ceiling (position in this.P / up / fwd)
    this.seed = Math.random() * 50;
    this.stable = 0; // seconds of calm left after a power reboot
    this.lit = 0;
    this.warp = 1; this.warpT = 0;
    this.dropT = rnd(...c.dropEvery);
    this.phaseT = rnd(8, 16);
    this.webs = [];
    this.stepT = 0;
    this.lastP = V();
    this.vel = V();
  }

  get weights() {
    const p = this.stable > 0 || this.phaseT > 0 ? 0 : 7;
    return { skitter: 9, glitchWeb: this.webs.length < this.c.maxWebs ? 2.5 : 0, phaseGlass: p };
  }
  allows(name) { return !['sit', 'sleep', 'stretch', 'playBall', 'hide', 'mirror'].includes(name); }

  // dangling human legs
  pose(p, base) {
    if (this.lift < 0.12) return p;
    const t = this.w.time, k = min(1, this.lift * 3), L = this.s.data.look, sw = sin(t * 2.3 + this.seed), kick = this.vel.length() > 0.6 ? 0.35 : 0.12;
    const out = { ...p };
    const mix = (key, v) => { out[key] = (p[key] ?? 0) * (1 - k) + v * k; };
    mix('thL', -0.45 + kick * sin(t * 5)); mix('thR', -0.3 - kick * sin(t * 5 + 0.6));
    mix('knL', 0.85 + 0.2 * sw); mix('knR', 1.05 - 0.2 * sw); mix('ftL', 0.5); mix('ftR', 0.6);
    out.hipY = L.thigh + L.shin + L.foot;
    if (base === 'walk' || this.climb) { mix('shLx', -0.5 + 0.2 * sin(t * 3)); mix('shRx', -0.5 - 0.2 * sin(t * 3)); mix('shLz', 0.4); mix('shRz', 0.4); mix('elL', -0.9); mix('elR', -0.9); out.spineY = 0; out.spineZ = 0; }
    return out;
  }

  say(lines, emotion) { this.s.setEmotion(emotion, 3.5); return this.s.say(glitchText(Array.isArray(lines) ? pick(lines) : lines)); }

  burst(p = this.s.rig.j.chest.getWorldPosition(V()), n = 22, speed = 2.6) {
    this.g.effects.burst(p, { colors: [0x0c0b12, 0x2af5e0, 0xff2a5a, 0xff00dc], n, speed, size: 0.035, shape: 'cube' });
  }

  // ------------------------------------------------------------ the five stages
  * grow() {
    const { s, w } = this, sfx = w.sfx, back = () => s.rig.j.chest.getWorldPosition(V());

    // 2 BUILDUP: the back stutters; a leg exists for a single frame
    yield* s.face({ x: s.pos.x * 0.5, z: 6 });
    s.setEmotion('worried', 8);
    this.say(this.data.grow[0], 'worried');
    s.doGesture('startle');
    const T = 5.5 / this.pace;
    const flashes = [0.35, 0.55, 0.7, 0.8, 0.88, 0.95].map((f) => f * T);
    let said = false;
    for (let t = 0; t < T; t += s.dt) {
      this.jitter = 0.25 + 0.75 * t / T;
      if (flashes.length && t > flashes[0]) {
        flashes.shift();
        const leg = this.legs[Math.floor(Math.random() * 4)];
        this._frame(); this._homeFoot(leg);
        leg.on = true; leg.flash = 2; // visible for a frame or two, then gone
        sfx.glitch(back(), 0.5); this.shake(0.14);
        this.g.orderScreen.glitch = 0.5;
        if (!said && flashes.length < 4) { said = true; this.say(this.data.grow[1], 'scared'); }
      }
      yield;
    }

    // 3 EMERGENCE: all four slam into existence, out of order
    yield* this.hold(0.5); // silence
    this.setStage(2);
    s.setEmotion('scared', 9);
    const order = [2, 0, 3, 1];
    const gaps = [0.75, 0.22, 0.9, 0.8];
    for (let n = 0; n < 4; n++) {
      const leg = this.legs[order[n]];
      this._frame(); this._homeFoot(leg);
      leg.on = true; leg.flash = 0;
      leg.from.copy(leg.foot).y += 1.7; leg.to.copy(leg.foot); leg.foot.copy(leg.from); leg.step = 0; leg.slam = true;
      s.doGesture('startle');
      for (let t = 0; leg.step < 1 && t < 1; t += s.dt) yield;
      sfx.slam(leg.foot); sfx.modem(back(), 0.35);
      this.shake(0.5 + n * 0.12);
      this.burst(leg.foot.clone(), 14, 2.2);
      this.g.effects.steam(leg.foot, 0xcfc8bc, 5);
      this.liftTo = [0.06, 0.16, 0.34, 0.58][n] * this.size;
      if (n === 2) this.say(this.data.grow[2], 'scared');
      yield* this.hold(gaps[n]);
    }
    yield* this.hold(0.8);

    // 4 FINAL FORM: it stands up, tears the picture, and screeches
    this.setStage(3);
    this.jitter = 1;
    this.lean = 0.15;
    sfx.screech(back());
    this.shake(0.9);
    this.burst(undefined, 46, 4);
    this.g.orderScreen.glitch = 3;
    this.surge = 1.4;
    s.setEmotion('laughing', 2.5);
    yield* this.hold(1.6);
    this.jitter = 0.3;

    // 5 PERSONALITY CHANGE
    this.setStage(4);
    yield* s.face(() => w.playerPos());
    s.setEmotion('smirk', 4);
    for (const l of this.data.intro) yield* s.wait(this.say(l, s.data.id === 'bruno' ? 'happy' : 'smirk') + 0.5);
  }

  * shrink() {
    const { s, w } = this;
    yield* s.getUp();
    this.say(this.data.bye, 'sad');
    for (const i of [1, 3, 0, 2]) {
      yield* s.wait(0.65);
      const l = this.legs[i];
      this.burst(l.knee.clone(), 16, 1.8);
      w.sfx.glitch(l.knee, 0.6);
      l.on = false;
      this.liftTo = max(0, this.liftTo - 0.14 * this.size);
    }
    this.liftTo = 0; this.lean = 0;
    yield* s.wait(0.7);
    w.sfx.thud(s.pos);
  }

  end() {
    this.root.removeFromParent();
    for (const l of this.legs) { l.cubes.geometry.dispose(); l.cubes.dispose(); }
    for (const x of this.webs) x.m.removeFromParent();
    this.webs = [];
    this.climb = null;
    this.s.frozen = 0;
    const r = this.s.rig;
    r.j.tilt.rotation.x = 0;
    r.root.quaternion.setFromAxisAngle(UP, this.s.yaw);
    r.mats.torso.wireframe = false;
  }

  /** Power rebooted: the legs load properly for a while. */
  onPower() {
    if (!this.grown || this.leaving) return;
    this.stable = this.c.stableTime;
    this.g.hud.toast(`Power cycled. ${this.s.name}'s legs are stable.`);
    this.w.after(1, () => { if (!this.s.asleep) this.say(this.data.calm, 'happy'); });
  }

  // ------------------------------------------------------------ moving over surfaces
  _frame() {
    const s = this.s;
    if (!this.climb) { this.P.set(s.pos.x, s.pos.y, s.pos.z); this.up.set(0, 1, 0); this.fwd.set(sin(s.yaw), 0, cos(s.yaw)); }
    this.right.crossVectors(this.up, this.fwd).normalize();
  }
  _homeFoot(leg) { leg.home(leg.foot, this.P, this.up, this.fwd, this.right); leg.to.copy(leg.foot); leg.from.copy(leg.foot); leg.step = 1; }

  /** A route up one wall and onto the ceiling: [{ p, up }] corner points. */
  routeUp() {
    const s = this.s, nav = this.w.nav;
    const walls = [
      { p: V(ROOM.x0, 0, rnd(-5.2, -1.3)), n: V(1, 0, 0) }, { p: V(ROOM.x1, 0, rnd(-5.2, -2.6)), n: V(-1, 0, 0) },
      { p: V(rnd(1.2, 5.3) * (Math.random() < 0.5 ? -1 : 1), 0, ROOM.z0), n: V(0, 0, 1) }, { p: V(rnd(-6, 4.4), 0, ROOM.z1), n: V(0, 0, -1) },
    ];
    const W = pick(walls);
    const path = nav.findPath(s.pos.x, s.pos.z, W.p.x + W.n.x * 0.4, W.p.z + W.n.z * 0.4) || [];
    const pts = [{ p: V(s.pos.x, 0, s.pos.z), n: UP }, ...path.map((q) => ({ p: V(q.x, 0, q.z), n: UP })), { p: W.p.clone(), n: UP }];
    const top = W.p.clone(); top.y = ROOM.y1;
    pts.push({ p: top, n: W.n });
    const hang = V(rnd(-5.5, 5.5), ROOM.y1, rnd(-7.2, -2.2));
    if (hang.distanceTo(top) < 2) hang.x += hang.x > 0 ? -3.5 : 3.5;
    pts.push({ p: hang, n: V(0, -1, 0) });
    return pts;
  }

  /** From the ceiling down another wall to free floor. */
  routeDown() {
    const x = this.P.x > 0 ? ROOM.x1 : ROOM.x0, z = min(-2.6, max(-5.2, this.P.z)), n = V(-Math.sign(x), 0, 0);
    const f = this.w.nav.nearestFree(x * 0.82, z);
    return [{ p: this.P.clone(), n: V(0, -1, 0) }, { p: V(x, ROOM.y1, z), n: V(0, -1, 0) }, { p: V(x, 0, z), n }, { p: V(f.x, 0, f.z), n: UP }];
  }

  /** Crawl along a route; pts[i].n is the surface normal of the stretch that ends at pts[i]. */
  * crawl(pts) {
    const s = this.s, c = this.c;
    const segs = [];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      const l = pts[i - 1].p.distanceTo(pts[i].p);
      if (l > 0.02) { segs.push({ a: pts[i - 1].p, b: pts[i].p, n: pts[i].n, l, at: total, dir: pts[i].p.clone().sub(pts[i - 1].p).normalize() }); total += l; }
    }
    this.climb = {};
    s.anchor = { x: s.pos.x, z: s.pos.z };
    const B = 0.42; // how early the body starts turning around a corner
    let hop = rnd(1.2, 2.6);
    for (let d = 0; d < total;) {
      d = min(total, d + c.speed * this.size * this.warp * (this.stable > 0 ? 0.6 : 1) * s.dt);
      hop -= s.dt;
      if (hop < 0 && this.stable <= 0 && d < total - 1) { // teleport a short distance
        hop = rnd(1.4, 3.2);
        this.burst(undefined, 12, 1.6);
        d = min(total, d + rnd(0.5, 1.1));
        this.w.sfx.glitch(this.P, 0.7);
        this.rehome = true;
      }
      let i = segs.length - 1;
      while (i > 0 && segs[i].at > d) i--;
      const g = segs[i], u = d - g.at;
      this.P.copy(g.a).addScaledVector(g.dir, u);
      const n = this.up, f = this.fwd;
      const blend = (o, k) => { _c.copy(g.n).lerp(o.n, k); _d.copy(g.dir).lerp(o.dir, k); };
      _c.copy(g.n); _d.copy(g.dir);
      if (u < B && i > 0) blend(segs[i - 1], 0.5 * (1 - u / B));
      else if (g.l - u < B && i < segs.length - 1) blend(segs[i + 1], 0.5 * (1 - (g.l - u) / B));
      const e = 1 - Math.exp(-14 * s.dt);
      n.lerp(_c, e).normalize();
      f.lerp(_d, e); f.addScaledVector(n, -f.dot(n));
      if (f.lengthSq() < 1e-4) f.set(n.y, 0, -n.x).addScaledVector(n, 0.01);
      f.normalize();
      s.pos.set(this.P.x, 0, this.P.z);
      s.speed = c.speed;
      s.setBase('walk');
      yield;
    }
    s.speed = 0;
    s.setBase('stand');
  }

  /** Get back to the floor from wherever it is (falls if it has to). */
  * land() {
    const s = this.s, w = this.w;
    if (!this.climb) return;
    const from = this.P.clone(), up0 = this.up.clone(), f0 = this.fwd.clone(), f = w.nav.nearestFree(min(7.2, max(-7.2, from.x)), min(-0.8, max(-8.4, from.z)));
    const yaw = Math.atan2(f0.x, f0.z) || 0, f1 = V(sin(yaw), 0, cos(yaw)), T = max(0.25, Math.sqrt(2 * max(0.05, from.y) / 9.8));
    for (let t = 0; t < T;) {
      t = min(T, t + max(s.dt, 0)); // frozen subjects stay where they are
      const k = t / T;
      this.P.set(from.x + (f.x - from.x) * k, from.y * (1 - k * k), from.z + (f.z - from.z) * k);
      this.up.copy(up0).lerp(UP, min(1, k * 1.4)); if (this.up.lengthSq() < 0.01) this.up.set(0.3, 0.1, 0); this.up.normalize();
      this.fwd.copy(f0).lerp(f1, k).addScaledVector(this.up, -this.fwd.dot(this.up)).normalize();
      yield;
    }
    this._grounded(f, yaw);
    if (from.y > 1.2) { w.sfx.slam(s.pos); this.shake(0.35); this.burst(s.pos.clone(), 10, 1.8); }
  }

  _grounded(f, yaw) {
    const s = this.s;
    this.climb = null; s.anchor = null;
    s.pos.set(f.x, 0, f.z); s.yaw = yaw;
    s.speed = 0; s.setBase('stand');
  }

  // ------------------------------------------------------------ every frame
  update(dt, t) {
    const { s, w, g } = this, frozen = s.frozen > 0, r = s.rig;
    this._frame();

    // time-warped walking: freezes mid-step, then fast-forwards
    this.warpT -= dt;
    if (this.warpT < 0) {
      const wild = this.grown && this.stable <= 0;
      if (wild && this.warp !== 0 && Math.random() < 0.45) { this.warp = 0; this.warpT = rnd(0.1, 0.32); } else if (this.warp === 0) { this.warp = 2.7; this.warpT = rnd(0.15, 0.3); } else { this.warp = 1; this.warpT = rnd(0.3, 1.1); }
    }

    // body: carried by the legs, leaning over the direction of travel on walls
    const lean = this.climb ? 0.85 : this.lean;
    this.leanNow = (this.leanNow ?? 0) + (lean - (this.leanNow ?? 0)) * min(1, dt * 7);
    this.lift += (this.liftTo - this.lift) * min(1, dt * (this.liftTo > this.lift ? 9 : 14));
    const L = s.data.look, hipH = L.thigh + L.shin + L.foot + L.torso * 0.6;
    if (this.grown || this.lift > 0.01) {
      if (this.climb) {
        _m.makeBasis(this.right, this.up, this.fwd);
        r.root.quaternion.setFromRotationMatrix(_m);
      }
      const bob = 0.025 * sin(t * 6.5) * min(1, this.lift * 3);
      r.root.position.copy(this.P).addScaledVector(this.up, this.lift + bob - (this.climb ? (1 - cos(this.leanNow)) * 0.15 : 0)).addScaledVector(this.fwd, -sin(this.leanNow) * hipH * 0.8);
      if (Math.abs(s.tilt) < 0.05) r.j.tilt.rotation.x = this.leanNow;
      if (frozen) { r.root.position.x += sin(t * 70) * 0.006; r.root.position.z += cos(t * 83) * 0.006; }
    }

    // glitching picture
    const q = Math.floor(t * 13), calm = this.stable > 0 || frozen;
    this.stable = max(0, this.stable - dt);
    this.surge = max(0, (this.surge ?? 0) - dt);
    const wild = this.surge > 0 || (!calm && hash(Math.floor(t * 1.7) + this.seed) < 0.3) || this.jitter > 0.5;
    if (this.jitter > 0 && !calm && hash(q + this.seed) < this.jitter * 0.55) {
      const j = 0.09 * this.jitter;
      r.j.spine.position.set((hash(q + 1) - 0.5) * j, (hash(q + 2) - 0.5) * j * 0.6, (hash(q + 4) - 0.5) * j);
      r.j.spine.rotation.y += (hash(q + 3) - 0.5) * 0.5 * this.jitter;
      r.mats.torso.wireframe = hash(q + 6) < 0.25 * this.jitter;
    } else { r.j.spine.position.set(0, 0, 0); r.mats.torso.wireframe = false; }
    r.root.updateMatrixWorld(true);

    this._legs(dt, t, q, wild, calm);
    if (this.grown) this._powers(dt, calm);

    for (const x of this.webs) {
      x.t += dt;
      const k = min(1, Math.floor(x.t * 9) / 5), out = min(1, max(0, (this.c.webTime - x.t) / 2));
      x.m.scale.setScalar(max(0.001, x.size * k));
      x.m.material.opacity = out * (calm || hash(q * 0.7 + x.size) > 0.06 ? 1 : 0.2);
      x.m.position.x = x.x + (!calm && hash(q + x.size * 9) < 0.05 ? 0.05 : 0);
      if (out <= 0) { x.m.removeFromParent(); x.m.material.dispose(); }
    }
    this.webs = this.webs.filter((x) => x.t < this.c.webTime);
  }

  _legs(dt, t, q, wild, calm) {
    const s = this.s, L = s.data.look, frozen = s.frozen > 0, spine = s.rig.j.spine;
    if (dt > 0) { this.vel.copy(this.P).sub(this.lastP).divideScalar(dt); if (this.vel.length() > 9) this.vel.set(0, 0, 0); }
    this.lastP.copy(this.P);
    this.stepT -= dt;
    const back = (L.belly ? 0.25 : 0.15) * L.torsoDepth, tempo = 1 / (0.13 + 0.05 * this.size);
    for (const leg of this.legs) {
      if (leg.flash === undefined) leg.flash = 0;
      if (!leg.on) { leg.group.visible = false; continue; }
      const home = leg.home(_e, this.P, this.up, this.fwd, this.right);
      if (!frozen) {
        if (this.rehome) { leg.foot.copy(home); leg.step = 1; }
        if (leg.step < 1) {
          leg.step = min(1, leg.step + dt * (leg.slam ? 9 : tempo));
          const k = leg.step;
          leg.foot.lerpVectors(leg.from, leg.to, leg.slam ? k * k : k);
          if (!leg.slam) leg.foot.addScaledVector(this.up, sin(k * Math.PI) * 0.28 * this.size);
          if (k >= 1) { if (!leg.slam && this.stepT < 0) { this.stepT = 0.05; this.w.sfx.legClick(leg.foot); } leg.slam = false; }
        } else {
          const off = leg.foot.distanceTo(home), partner = this.legs[3 - leg.i], other = this.legs[leg.i ^ 1];
          if (off > 1.5) { leg.foot.copy(home); } else if ((off > 0.34 * this.size && other.step >= 1) || (off > 0.2 && partner.step < 0.4 && partner.step > 0)) {
            leg.from.copy(leg.foot); leg.to.copy(home).addScaledVector(this.vel, 0.09); leg.step = 0.001;
            leg.to.x = min(ROOM.x1, max(ROOM.x0, leg.to.x)); leg.to.y = min(ROOM.y1, max(ROOM.y0, leg.to.y));
          }
        }
      }
      const hip = _d.set(leg.side * (0.06 + back * 0.25), L.torso * (leg.fore > 0 ? 0.74 : 0.5), -back * 0.95);
      spine.localToWorld(hip);
      leg.solve(hip.clone(), this.up, this.right);
      let style = 0;
      if (!calm && wild) { const h = hash(q * 1.9 + leg.i * 13.3 + this.seed); style = h < 0.16 ? 1 : h < 0.42 ? 2 : h < 0.5 ? 3 : 0; }
      if (leg.flash > 0) { style = leg.flash === 2 ? 0 : 1; leg.flash--; if (leg.flash === 0) leg.on = false; }
      const split = calm ? 0 : (0.02 + (wild ? 0.05 * hash(q + leg.i) : 0));
      leg.draw(style, split, this.right, q, this.w.playerEye());
      if (leg.flash === 0 && !leg.on) leg.group.visible = true; // last visible frame of a flash
    }
    this.rehome = false;
  }

  _powers(dt, calm) {
    const { s, w, g, c } = this;
    // a flashlight pins it in place
    const light = g.flashlight?.shining;
    let lit = false;
    if (light && !this.phasing) {
      const p = s.rig.j.chest.getWorldPosition(_a).sub(light.pos), d = p.length();
      lit = d < light.range && p.divideScalar(d).dot(light.dir) > cos(light.angle * 0.8);
    }
    if (lit) {
      if (s.frozen <= 0 && this.lit <= 0) { w.sfx.glitch(this.P, 1); w.speech.say(s, glitchText(this.data.lit), 2.4); s.setEmotion('scared', 3); }
      this.lit = 6; s.frozen = 0.12;
      if (this.grown) g.events.emit('spiderFrozen', { subject: s });
    } else this.lit = max(0, this.lit - dt);

    // nearby players see their own screen tear
    const near = max(0, 1 - s.headWorld(_b).distanceTo(w.playerEye()) / c.tearRange);
    g.screenFx.tear = max(g.screenFx.tear, (this.surge > 0 ? 0.8 : 0) * (near > 0 ? 1 : 0.3), calm ? 0 : near * 0.55);
    if (!calm && Math.random() < dt * 0.25) g.orderScreen.glitch = 0.6; // corrupts cameras and screens

    if (frozenOrCalm(s, this)) return;
    this.phaseT -= dt;
    this.dropT -= dt;
    if (this.dropT < 0 && !s.asleep && s.priority < 3) { this.dropT = rnd(...c.dropEvery); s.run('legDrop'); }
  }
}
const frozenOrCalm = (s, m) => s.frozen > 0 || m.stable > 0 || m.leaving;

// ==================================================================== BEHAVIORS
const mine = (s) => s.mutation('glitchSpider');
const grown = (s) => mine(s)?.grown;

export const glitchSpiderBehaviors = {
  // up a wall, hang from the ceiling, down another wall
  skitter: {
    priority: 0,
    can: grown,
    * run(s, w) {
      const m = mine(s);
      yield* s.getUp();
      yield* m.crawl(m.routeUp());
      for (let i = 0, n = 1 + Math.floor(Math.random() * 2); i < n; i++) {
        s.lookAt = () => (Math.random() < 2 ? w.playerEye() : null);
        yield* s.wait(m.say(m.data.ceiling, s.data.id === 'bruno' ? 'happy' : 'smirk') + rnd(1.5, 3.5));
      }
      s.lookAt = null;
      if (Math.random() < 0.6) {
        const r = m.routeDown(), end = r[r.length - 1].p;
        yield* m.crawl(r);
        m._grounded({ x: end.x, z: end.z }, Math.atan2(m.fwd.x, m.fwd.z));
      } else yield* m.land();
      yield* s.wait(0.6);
    },
  },

  // shoots a glitching web onto the containment glass
  glitchWeb: {
    priority: 0,
    can: grown,
    * run(s, w) {
      const m = mine(s), x = Math.max(-6.8, Math.min(6.6, w.playerPos().x + rnd(-1.5, 1.5)));
      if (!(yield* s.goTo({ x, z: -1.9 }, { timeout: 10, stop: 0.5 }))) return;
      const at = V(s.pos.x + rnd(-0.5, 0.5), rnd(1.5, 2.6), -0.085);
      s.lookAt = at;
      yield* s.face({ x: at.x, z: 0 });
      s.doGesture('point');
      yield* s.wait(0.5);
      const tip = s.rig.j.handR.getWorldPosition(V());
      w.sfx.web(tip);
      w.game.effects.burst(tip, { colors: [0xffffff, 0x2af5e0, 0xff2a5a], n: 14, speed: 2.4, size: 0.02, shape: 'cube' });
      const mat = new THREE.MeshBasicMaterial({ map: webMaterial(), transparent: true, depthWrite: false, side: THREE.DoubleSide });
      const web = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      web.position.copy(at); web.rotation.z = Math.random() * 6.28; web.raycast = () => {}; web.renderOrder = 1; web.scale.setScalar(0.001);
      w.scene.add(web);
      m.webs.push({ m: web, t: 0, x: at.x, size: rnd(1.3, 2.1) });
      yield* s.wait(m.say(m.data.web, 'happy') + 0.6);
    },
  },

  // steps through the containment glass for two seconds
  phaseGlass: {
    priority: 2,
    can: (s, w) => grown(s) && w.playerNear(7),
    * run(s, w) {
      const m = mine(s), g = w.game, px = w.playerPos().x;
      const x = [-6.4, -2.1, -0.55, 2.35, 4.9].sort((a, b) => Math.abs(a - px) - Math.abs(b - px))[0];
      m.phaseT = rnd(...m.c.phaseEvery);
      if (!(yield* s.goTo({ x, z: -0.72 }, { timeout: 9, stop: 0.3 }))) return;
      yield* s.face({ x: s.pos.x, z: 9 });
      s.lookAt = () => w.playerEye();
      m.jitter = 1;
      for (let i = 0; i < 3; i++) { w.sfx.glitch(s.pos, 0.5 + i * 0.2); m.shake(0.12); yield* s.wait(0.35); }
      yield* s.wait(0.55); // silence before it steps through
      const back = { x: s.pos.x, z: -0.72 };
      m.phasing = true;
      try {
        w.sfx.screech(s.headWorld()); m.shake(0.8); m.surge = 2; m.burst(undefined, 34, 3.4);
        for (const z of [0.1, 0.75, m.c.phaseDepth]) { s.pos.z = z; m.rehome = true; yield* s.wait(0.07); }
        m.say(m.data.phase, 'laughing');
        const p = w.playerPos(), d = Math.hypot(p.x - s.pos.x, p.z - s.pos.z);
        if (d < 3.2) { g.playerEffects.web(m.c.webbedTime); w.sfx.web(s.pos); }
        yield* s.wait(m.c.phaseTime - 0.21);
      } finally { // always ends up on the right side again
        m.phasing = false; m.jitter = 0.3; m.rehome = true;
        s.pos.x = back.x; s.pos.z = back.z;
        w.sfx.glitch(s.pos, 1); m.burst(undefined, 24, 2.6);
      }
      yield* s.wait(0.5);
      yield* s.wait(m.say(m.data.back, 'smirk') + 0.3);
    },
  },

  // drawback: the legs fail to load
  legDrop: {
    priority: 3,
    can: () => false,
    * run(s, w) {
      const m = mine(s);
      if (!m) return;
      const high = m.climb ? m.P.y : 0.4;
      for (const l of m.legs) l.on = false;
      m.burst(undefined, 30, 2.4); w.sfx.glitch(s.headWorld(), 1);
      const keep = m.liftTo;
      m.liftTo = 0; m.lean = 0;
      s.say(m.data.drop[0]); s.setEmotion('scared', 2);
      try {
        yield* m.land();
        s.anchor = { x: s.pos.x, z: s.pos.z };
        s.setBase('fall');
        yield* s.glide({ x: s.pos.x, y: 0.2, z: s.pos.z, tilt: -1 }, 0.3);
        w.sfx.thud(s.pos); m.shake(0.15 + high * 0.1);
        if (!s.other.asleep) w.after(0.7, () => s.other.run('laughAt'));
        s.feel({ stress: 5 });
        yield* s.wait(1.5);
        s.setEmotion('annoyed', 3);
        yield* s.wait(s.say(m.data.drop[1]) * 0.8);
        yield* s.getUp();
      } finally {
        if (s.mutation('glitchSpider') === m) { for (const l of m.legs) { l.on = true; m._frame(); m._homeFoot(l); l.from.copy(l.to).y += 1.2; l.step = 0; l.slam = true; } m.liftTo = keep; m.lean = 0.15; w.sfx.slam(s.pos); m.burst(undefined, 18, 2); }
      }
      yield* s.wait(0.5);
    },
  },
};
