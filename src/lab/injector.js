// Injector + ceiling robot arm.
// Flow: vial -> injector (at its station or anywhere) -> carry it to the arm console -> aim -> fire.
import * as THREE from 'three';
import { Dock } from './dock.js';
import { GROUP } from '../core/physics.js';
import { tex } from '../world/textures.js';

const sign = (text, o) => new THREE.MeshStandardMaterial({ map: tex.sign(text, o), roughness: 0.6 });
const UP = new THREE.Vector3(0, 1, 0);

// ==================================================================== INJECTOR STATION
export function buildInjectorStation(b, it, { mats }) {
  const base = b.box([0.9, 0.9, 0.5], [0, 0.45, 0], mats.darkSteel);
  const top = b.box([0.94, 0.04, 0.54], [0, 0.92, 0], mats.steel);
  for (const x of [-0.13, 0.13]) b.box([0.03, 0.06, 0.09], [x, 0.965, 0], mats.blackMetal, { collide: false });
  const plate = b.plane(0.76, 0.15, [0, 0.64, 0.252], sign('INJECTOR STATION', { h: 100, font: 'bold 50px monospace' }));
  const { p, q } = b.toWorld([0, 1.04, 0]);
  const dock = new Dock({ pos: p, quat: q });
  const host = {
    label: 'Injector Station', hint: () => (dock.prop ? 'Injector: bring a virus vial' : 'The injector belongs here'),
    canInsert: (g, held) => (held.typeId === 'injector' ? 'Put the injector back' : dock.prop ? dock.prop.canInsert(g, held) : held.typeId === 'vial' ? 'The injector is missing' : null),
    onInsert: (g, held) => {
      if (held.typeId === 'injector' && !dock.prop) { g.grab.release(false); dock.put(held); g.sfx.dock(p); } else if (dock.prop) dock.prop.onInsert(g, held);
      else g.sfx.denied();
    },
  };
  dock.host = host;
  for (const m of [base, top, plate]) b.interactable(m, host);
  return { system: { dock }, kind: 'injectorStation' };
}

/** Called for every spawned injector prop (also after a reset). */
export function setupInjector(prop, station) {
  prop.virus = null;
  prop.load = (virus) => {
    prop.virus = virus;
    prop.object.userData.setVial(virus ? virus.color : null);
    prop.label = virus ? `Injector (${virus.name})` : 'Injector (empty)';
  };
  prop.canInsert = (g, held) => (held.typeId !== 'vial' ? null : prop.virus ? 'Injector is already loaded' : `Load ${held.label} into the injector`);
  prop.onInsert = (g, held) => {
    if (held.typeId !== 'vial' || prop.virus) { g.sfx.denied(); return; }
    const v = held.opts.virus;
    g.grab.release(false);
    g.props.remove(held);
    prop.load(v);
    g.sfx.reload(prop.body.position);
    g.hud.toast(`${v.name} loaded. Carry the injector to the robot arm.`);
  };
  prop.load(null);
  station.dock.put(prop);
}

// ==================================================================== ARM CONSOLE
export function buildArmConsole(b, it, { mats }) {
  const base = b.box([0.9, 0.86, 0.5], [0, 0.43, 0], mats.darkSteel);
  const top = b.box([0.94, 0.05, 0.56], [0, 0.9, 0.02], mats.steel, { rot: [0.16, 0, 0] });
  const plate = b.plane(0.76, 0.15, [0, 0.6, 0.252], sign('ROBOT ARM', { h: 100, font: 'bold 58px monospace' }));
  const cradle = b.box([0.42, 0.04, 0.16], [0.18, 0.95, 0.0], mats.hazard, { collide: false });
  b.cyl(0.012, 0.016, 0.16, [-0.28, 0.99, 0.08], mats.steel, { rot: [0.2, 0, 0.1] });
  const stick = b.sphere(0.034, [-0.29, 1.08, 0.095], mats.red);
  const lamp = b.sphere(0.018, [-0.13, 0.94, 0.14], mats.redGlow.clone(), { cast: false, noRaycast: true });
  // cable into the glass
  b.cyl(0.03, 0.03, 0.75, [0.18, 0.75, -0.42], mats.rubber, { rot: [1.15, 0, 0] });

  const { p, q } = b.toWorld([0.18, 1.02, 0.0]);
  const S = { lamp };
  S.dock = new Dock({ pos: p, quat: q });
  const host = {
    label: 'Robot Arm',
    hint: () => (!S.dock.prop ? 'Robot arm: bring the loaded injector' : S.dock.prop.virus ? '[E] Take aim' : 'The injector is empty. Load a vial first'),
    onUse: (g) => S.aim(g),
    canInsert: (g, held) => (held.typeId === 'injector' ? (held.virus ? 'Connect injector and take aim' : 'The injector is empty. Load a vial first') : S.dock.prop && held.typeId === 'vial' ? S.dock.prop.canInsert(g, held) : null),
    onInsert: (g, held) => {
      if (held.typeId === 'vial') { S.dock.prop?.onInsert(g, held); return; }
      if (held.typeId !== 'injector' || !held.virus) { g.sfx.denied(); return; }
      g.grab.release(false);
      S.dock.put(held);
      g.sfx.dock(p);
      S.aim(g);
    },
  };
  S.dock.host = host;
  S.aim = (g) => {
    const inj = S.dock.prop;
    if (!inj || !inj.virus) { g.sfx.denied(); return; }
    g.mode = new AimMode(g, S, inj);
  };
  for (const m of [base, top, plate, cradle, stick]) b.interactable(m, host);

  // ---------- the arm hangs from the chamber ceiling in front of this console
  S.arm = new RobotArm(b, mats, b.toWorld([0, 4, -2.35]).p);
  S.update = (dt, g) => {
    S.arm.update(dt, g);
    const ready = !!S.dock.prop?.virus;
    lamp.material.color.set(ready ? 0x40ff80 : 0xff2020); lamp.material.emissive.set(ready ? 0x20ff60 : 0xff1010);
  };
  S.reset = () => {};
  return { system: S, kind: 'arm' };
}

class RobotArm {
  constructor(b, mats, mount) {
    this.mount = mount;
    this.L = 1.0; // each segment
    this.park = mount.clone().add(new THREE.Vector3(0, -0.75, 0.35));
    this.ready = mount.clone().add(new THREE.Vector3(0, -1.75, 0));
    this.tip = this.park.clone();
    this.dir = new THREE.Vector3(0, -0.5, -1).normalize();
    this.active = false;
    const root = new THREE.Group(); b.root.add(root);
    this.root = root;
    const mk = (geo, mat, parent = root) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; m.raycast = () => {}; parent.add(m); return m; };
    mk(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 24), mats.darkSteel).position.copy(mount).y -= 0.06;
    mk(new THREE.SphereGeometry(0.13, 20, 14), mats.steel).position.copy(mount).y -= 0.16;
    const seg = () => { const g = new THREE.Group(); root.add(g); const m = mk(new THREE.CylinderGeometry(0.055, 0.07, this.L, 14), mats.orange, g); m.position.y = this.L / 2; const band = mk(new THREE.CylinderGeometry(0.073, 0.073, 0.1, 14), mats.blackMetal, g); band.position.y = this.L * 0.5; return g; };
    this.a = seg(); this.b = seg();
    this.elbow = mk(new THREE.SphereGeometry(0.1, 18, 12), mats.steel);
    this.wrist = mk(new THREE.SphereGeometry(0.085, 18, 12), mats.steel);
    // tool head, +Z = firing direction
    this.head = new THREE.Group(); root.add(this.head);
    const barrel = mk(new THREE.CylinderGeometry(0.045, 0.055, 0.3, 16), mats.whitePlastic, this.head); barrel.rotation.x = Math.PI / 2; barrel.position.z = 0.16;
    const tube = mk(new THREE.CylinderGeometry(0.016, 0.02, 0.16, 12), mats.steel, this.head); tube.rotation.x = Math.PI / 2; tube.position.z = 0.38;
    this.vial = mk(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.8 }), this.head); this.vial.position.set(0, 0.07, 0.14);
    const eye = mk(new THREE.SphereGeometry(0.02, 10, 8), mats.redGlow, this.head); eye.position.set(0, -0.06, 0.28);
    this.vial.visible = false;
  }

  update(dt, g) {
    const k = Math.min(1, dt * 3.2);
    this.tip.lerp(this.active ? this.ready : this.park, k);
    if (!this.active) this.dir.lerp(_v.set(Math.sin(g.subjects.time * 0.4) * 0.4, -0.7, -0.6).normalize(), k).normalize();
    // two-bone IK, elbow swings out sideways
    const s = _a.copy(this.mount); s.y -= 0.16;
    const d = _v.copy(this.tip).sub(s), len = Math.min(d.length(), this.L * 1.98);
    const out = Math.sqrt(Math.max(0, this.L ** 2 - (len / 2) ** 2));
    const mid = _b.copy(s).addScaledVector(d.normalize(), len / 2).add(_c.set(out, 0, 0));
    this._span(this.a, s, mid); this._span(this.b, mid, this.tip);
    this.elbow.position.copy(mid); this.wrist.position.copy(this.tip);
    this.head.position.copy(this.tip);
    this.head.lookAt(_c.copy(this.tip).add(this.dir));
  }

  _span(g, a, b) {
    g.position.copy(a);
    g.quaternion.setFromUnitVectors(UP, _d.copy(b).sub(a).normalize());
  }
}
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();

// ==================================================================== AIMING
/** First-person view through the arm camera: sway + a breathing accuracy ring. */
export class AimMode {
  constructor(g, station, injector) {
    Object.assign(this, { g, station, injector, arm: station.arm });
    this.virus = injector.virus;
    this.touchHint = '[LMB] Fire   [RMB toggle] Steady   [E] Leave';
    this.yaw = 0; this.pitch = -0.28; // yaw 0 = straight into the chamber
    this.t = 0;
    this.steady = 0;
    this.dart = null;
    this.after = 0;
    this.arm.active = true;
    this.arm.vial.visible = true;
    this.arm.vial.material.color.set(this.virus.color); this.arm.vial.material.emissive.set(this.virus.color);
    g.screens.aim(true, this.virus.name);
    g.sfx.servo(this.arm.mount);
    g.events.emit('armOn', { x: this.arm.mount.x });
  }

  update(dt) {
    const g = this.g, c = g.cfg.injector, inp = g.input, cam = g.camera;
    this.t += dt;
    if (!this.dart && !this.after) {
      const zoom = inp.mouseDown(2);
      this.steady += ((zoom ? 1 : 0) - this.steady) * Math.min(1, dt * 6);
      const sens = g.cfg.player.mouseSensitivity * (0.75 - 0.4 * this.steady);
      this.yaw = Math.max(-1.35, Math.min(1.35, this.yaw - inp.mouseDX * sens));
      this.pitch = Math.max(-1.25, Math.min(0.2, this.pitch - inp.mouseDY * sens));
    }
    const sway = c.sway * (1 - 0.55 * this.steady), t = this.t;
    const y = this.yaw + (Math.sin(t * 1.1) + Math.sin(t * 2.3 + 1) * 0.5) * sway;
    const p = this.pitch + (Math.sin(t * 1.6 + 2) + Math.sin(t * 2.9) * 0.4) * sway;
    const dir = this.arm.dir.set(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p));
    cam.position.copy(this.arm.tip).addScaledVector(dir, -0.06).y += 0.27;
    cam.rotation.set(p, y, 0, 'YXZ');
    const fov = c.fov - 22 * this.steady;
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld(true);

    // accuracy ring: shrinks and grows, fire when it is small
    this.ring = c.ringMin + (c.ringMax - c.ringMin) * (0.5 + 0.5 * Math.cos(t * Math.PI * 2 / c.ringPeriod));
    const target = this._trace(dir).subject;
    g.screens.aimRing(this.ring, cam.fov, target ? `SUBJECT ${target.data.letter}: ${target.name.toUpperCase()}` : '', this.ring < c.ringMin * 2.5);

    if (this.dart) this._fly(dt);
    else if (this.after) { this.after -= dt; if (this.after <= 0) this.exit(); }
    else if (this.t > 0.4) {
      if (inp.mouseHit(0)) this._fire(dir);
      else if (inp.hit('interact')) this.exit();
    }
  }

  /** First thing along a ray from the arm camera. */
  _trace(dir) {
    const g = this.g, o = g.camera.position, far = 14;
    const end = _a.copy(o).addScaledVector(dir, far);
    const w = g.physics.raycast(o, end, GROUP.WORLD | GROUP.PROP);
    let best = { d: w ? w.distance : far, prop: w?.body?.userData?.prop ?? null, subject: null };
    for (const s of g.subjects.subjects) for (const [joint, r] of s.hitSpheres()) {
      const c = joint.getWorldPosition(_b).sub(o), along = c.dot(dir), miss = c.lengthSq() - along * along;
      if (along > 0 && miss < r * r) { const d = along - Math.sqrt(r * r - miss); if (d < best.d) best = { d, subject: s, prop: null }; }
    }
    best.point = new THREE.Vector3().copy(o).addScaledVector(dir, best.d);
    return best;
  }

  _fire(dir) {
    const g = this.g, a = Math.random() * 6.283, r = this.ring * Math.sqrt(Math.random());
    const right = _c.crossVectors(dir, UP).normalize(), up = _d.crossVectors(right, dir);
    const shot = dir.clone().addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
    this.hit = this._trace(shot);
    const m = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.1, 10), new THREE.MeshStandardMaterial({ color: this.virus.color, emissive: this.virus.color, emissiveIntensity: 1 }));
    const fluff = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.06, 10), new THREE.MeshStandardMaterial({ color: 0xff3030, roughness: 1 }));
    body.rotation.x = Math.PI / 2; fluff.rotation.x = Math.PI / 2; fluff.position.z = -0.07;
    m.add(body, fluff);
    m.traverse((o) => { o.raycast = () => {}; });
    m.position.copy(g.camera.position).addScaledVector(shot, 0.5).y -= 0.2;
    m.lookAt(this.hit.point);
    g.scene.add(m);
    this.dart = { m, from: m.position.clone(), k: 0, time: Math.max(0.1, this.hit.d / g.cfg.injector.dartSpeed) };
    this.injector.load(null);
    this.arm.vial.visible = false;
    g.sfx.dart(this.arm.tip);
  }

  _fly(dt) {
    const g = this.g, d = this.dart, h = this.hit;
    d.k = Math.min(1, d.k + dt / d.time);
    if (h.subject) h.point.lerp(h.subject.hitSpheres()[1][0].getWorldPosition(_b), 0.25); // follow a moving target
    d.m.position.lerpVectors(d.from, h.point, d.k);
    if (d.k < 1) return;
    this.dart = null;
    this.after = 1.7;
    if (h.subject) {
      h.subject.rig.j.spine.attach(d.m);
      setTimeout(() => d.m.removeFromParent(), 2500);
      g.screens.aimResult('DIRECT HIT', true);
      g.subjects.inject(h.subject, this.virus);
    } else {
      g.scene.remove(d.m);
      g.effects.steam(h.point, this.virus.color, 12);
      g.effects.spawnPuddle(h.point.clone().addScaledVector(this.arm.dir, -0.15), this.virus.color, 0.8);
      g.sfx.splash(h.point);
      g.screens.aimResult('MISSED', false);
      if (h.prop) {
        g.hud.toast(`You infected the ${h.prop.label ?? h.prop.def.label}. It seems fine with it.`);
        h.prop.body.wakeUp(); h.prop.body.velocity.set(this.arm.dir.x * 4, 3, this.arm.dir.z * 4);
      } else g.hud.toast('Missed. The virus is now in the furniture.');
      g.events.emit('shotMissed', { x: h.point.x, pos: h.point });
    }
  }

  exit() {
    const g = this.g;
    if (this.dart) g.scene.remove(this.dart.m);
    this.arm.active = false;
    this.arm.vial.visible = false;
    g.camera.fov = g.cfg.render.fov; g.camera.updateProjectionMatrix();
    g.screens.aim(false);
    g.mode = null;
    g.events.emit('armOff');
  }
}
