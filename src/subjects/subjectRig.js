// Procedural humanoid: jointed body + expressive face, built from a `look` in data/subjects.data.js.
// Local space: origin between the feet, front = +Z, the subject's left = +X.
// Mutations (Phase 4) can attach extra parts to the exposed joints (rig.j).
import * as THREE from 'three';
import { RigHead } from './rigHead.js';

const PI = Math.PI;
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

/** Rounded, tapered limb hanging down from its joint. */
function limbGeo(r1, r2, len) {
  const pts = [];
  for (let i = 0; i <= 6; i++) { const a = -PI / 2 + (i / 6) * PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r2, -len + Math.sin(a) * r2)); }
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r1, Math.sin(a) * r1)); }
  return new THREE.LatheGeometry(pts, 16);
}

/** Jumpsuit texture wrapped around the torso (front = seam at u 0/1, back = u 0.5). */
function suitTexture(look, name, letter) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = look.suit; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = look.suitDark;
  g.fillRect(0, 372, 1024, 22); // belt
  g.fillRect(252, 0, 5, 512); g.fillRect(767, 0, 5, 512); // side seams
  g.fillStyle = '#22262b'; g.fillRect(0, 0, 5, 512); g.fillRect(1019, 0, 5, 512); // zip
  g.fillStyle = '#e8ecef';
  g.fillRect(70, 150, 110, 44); // name tag (their left chest)
  g.fillStyle = '#1d232b'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center';
  g.fillText(name.toUpperCase(), 125, 181);
  g.strokeStyle = look.suitDark; g.lineWidth = 4; g.strokeRect(850, 150, 95, 80); // pocket
  g.fillStyle = 'rgba(255,255,255,0.92)'; g.font = 'bold 150px sans-serif';
  g.fillText(letter, 512, 270);
  g.font = 'bold 26px sans-serif'; g.fillText('NOVA HELIX', 512, 310);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Every animated value with its resting default. Poses only list what they change.
export const REST = {
  hipY: null, // null = keep the feet on the ground
  spineX: 0, spineY: 0, spineZ: 0, headX: 0, headY: 0, headZ: 0,
  shLx: 0, shLz: 0.12, elL: -0.2, inL: 0, shRx: 0, shRz: 0.12, elR: -0.2, inR: 0,
  thL: 0, thLz: 0.04, knL: 0.03, ftL: 0, thR: 0, thRz: 0.04, knR: 0.03, ftR: 0,
  gripL: 0.35, gripR: 0.35, point: 0,
};

export class SubjectRig {
  constructor(data) {
    const L = data.look;
    this.look = L;
    this.j = {};
    this.p = { ...REST, hipY: L.thigh + L.shin + L.foot };

    const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, ...o });
    const skin = std({ color: L.skin, roughness: 0.55 });
    const suit = std({ color: L.suit });
    const dark = std({ color: L.suitDark });
    skin.userData.base = skin.color.clone();
    const boot = std({ color: 0x24272b, roughness: 0.5 });

    const joint = (name, parent, x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      parent.add(g);
      this.j[name] = g;
      return g;
    };
    const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true; m.receiveShadow = true;
      m.raycast = () => {};
      parent.add(m);
      return m;
    };
    const ball = (r) => new THREE.SphereGeometry(r, 18, 14);

    this.root = new THREE.Group();
    const tilt = joint('tilt', this.root, 0, 0, 0);
    const hips = joint('hips', tilt, 0, this.p.hipY, 0);

    // ---------- legs
    for (const [s, sx] of [['L', 1], ['R', -1]]) {
      const th = joint('th' + s, hips, sx * L.hipW, 0, 0);
      add(th, limbGeo(L.thighR[0], L.thighR[1], L.thigh), suit);
      const kn = joint('kn' + s, th, 0, -L.thigh, 0);
      add(kn, limbGeo(L.shinR[0], L.shinR[1], L.shin), suit);
      const ft = joint('ft' + s, kn, 0, -L.shin, 0);
      const f = add(ft, ball(1), boot, 0, -L.foot * 0.45, 0.055);
      f.scale.set(L.shinR[1] * 1.15, L.foot * 0.62, 0.14);
      add(ft, new THREE.CylinderGeometry(L.shinR[1] * 1.12, L.shinR[1] * 1.12, 0.1, 14), boot, 0, 0.03, 0);
    }

    // ---------- torso
    const spine = joint('spine', hips, 0, 0, 0);
    const torso = add(spine, new THREE.LatheGeometry(L.torsoProfile.map(([r, y]) => new THREE.Vector2(r, y)), 32),
      std({ map: suitTexture(L, data.name, data.letter) }));
    torso.scale.z = L.torsoDepth;
    if (L.belly) torso.position.z = 0.015;
    this.mats = { skin, suit, torso: torso.material };
    joint('chest', spine, 0, L.torso * 0.55, 0);
    const neckY = L.torso;
    const collar = add(spine, new THREE.TorusGeometry(L.neckR * 1.2, L.neckR * 0.3, 8, 20), dark, 0, neckY + 0.005, 0);
    collar.rotation.x = PI / 2;
    this.collar = collar;

    // ---------- arms
    for (const [s, sx] of [['L', 1], ['R', -1]]) {
      const sh = joint('sh' + s, spine, sx * L.shoulder * 0.93, neckY - 0.145, 0);
      add(sh, limbGeo(L.armR[0], L.armR[1], L.upperArm), suit);
      const el = joint('el' + s, sh, 0, -L.upperArm, 0);
      add(el, limbGeo(L.foreR[0], L.foreR[1], L.foreArm), suit);
      add(el, new THREE.CylinderGeometry(L.foreR[1] * 1.15, L.foreR[1] * 1.15, 0.035, 14), dark, 0, -L.foreArm + 0.01, 0);
      const hand = joint('hand' + s, el, 0, -L.foreArm - 0.03, 0);
      hand.scale.setScalar(L.handScale);
      const palm = add(hand, ball(1), skin, 0, -0.035, 0);
      palm.scale.set(0.022, 0.05, 0.042);
      const thumb = add(hand, new THREE.CapsuleGeometry(0.011, 0.035, 4, 8), skin, 0, -0.04, 0.045);
      thumb.rotation.x = -0.6;
      const curl = joint('fingers' + s, hand, 0, -0.075, 0);
      for (let i = 0; i < 3; i++) add(curl, new THREE.CapsuleGeometry(0.0105, 0.045, 4, 8), skin, 0, -0.027, -0.027 + i * 0.021);
      const idx = joint('index' + s, hand, 0, -0.075, 0.036);
      add(idx, new THREE.CapsuleGeometry(0.0105, 0.05, 4, 8), skin, 0, -0.03, 0);
      joint('grip' + s, hand, 0, -0.07, 0.03); // where held items sit
    }

    // ---------- head
    this.main = new RigHead(spine, L, skin, 0, neckY + 0.02);
    this.j.head = this.main.head;
    this.j.skull = this.main.skull;
  }

  /** Hip height that keeps the lower foot on the floor for the current leg angles. */
  _groundedHip() {
    const p = this.p, L = this.look;
    const leg = (th, kn) => L.thigh * Math.cos(th) + L.shin * Math.cos(th + kn);
    return Math.max(leg(p.thL, p.knL), leg(p.thR, p.knR)) + L.foot;
  }

  /**
   * @param target pose values (missing ones use REST)
   * @param face   { smile, open, width, browY, browTilt, lid }
   * @param gaze   { yaw, pitch } wanted look direction relative to the body, or null
   */
  update(dt, target, face, gaze, rate = 11) {
    const p = this.p, j = this.j;
    for (const k in REST) {
      if (k === 'hipY') continue;
      p[k] = damp(p[k], target[k] ?? REST[k], rate, dt);
    }
    const hip = target.hipY ?? this._groundedHip();
    p.hipY = target.hipY == null && Math.abs(hip - p.hipY) < 0.04 ? hip : damp(p.hipY, hip, 9, dt);

    j.hips.position.y = p.hipY;
    j.spine.rotation.set(p.spineX, p.spineY, p.spineZ);
    j.shL.rotation.x = p.shLx; j.shL.rotation.z = p.shLz; j.elL.rotation.x = p.elL; j.elL.rotation.z = -p.inL;
    j.shR.rotation.x = p.shRx; j.shR.rotation.z = -p.shRz; j.elR.rotation.x = p.elR; j.elR.rotation.z = p.inR;
    j.thL.rotation.x = p.thL; j.thL.rotation.z = p.thLz; j.knL.rotation.x = p.knL;
    j.thR.rotation.x = p.thR; j.thR.rotation.z = -p.thRz; j.knR.rotation.x = p.knR;
    j.ftL.rotation.x = p.ftL - (p.thL + p.knL); j.ftR.rotation.x = p.ftR - (p.thR + p.knR);
    j.fingersL.rotation.z = j.indexL.rotation.z = -p.gripL * 1.6;
    j.fingersR.rotation.z = p.gripR * 1.6; j.indexR.rotation.z = p.gripR * 1.6 * (1 - p.point);

    this.main.update(dt, { x: p.headX, y: p.headY - p.spineY * 0.6, z: p.headZ }, face, gaze);
  }
}
