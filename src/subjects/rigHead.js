// A complete expressive head: skull, eyes with lids, brows, mouth and hair.
// Every subject has one; Double Head grows a second one with its own style and mood.
import * as THREE from 'three';

const PI = Math.PI;
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, ...o });
const ball = (r) => new THREE.SphereGeometry(r, 18, 14);

function add(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  m.raycast = () => {};
  parent.add(m);
  return m;
}

export class RigHead {
  /** look: { head: [a, b, c] radii, neckR, style, hair, iris }; y = neck base height in parent space */
  constructor(parent, look, skin, x, y) {
    const [ha, hb, hc] = look.head, style = look.style;
    const big = style === 'bruno' || style === 'onurb';
    const hair = std({ color: look.hair, roughness: 0.6 });
    const white = std({ color: 0xffffff, roughness: 0.2 }), black = std({ color: 0x0b0b0e, roughness: 0.2 });
    this.face = { smile: 0.2, open: 0, width: 1, browY: 0, browTilt: 0, lid: 0 };
    this.blinkT = 1 + Math.random() * 2; this.blink = 0;
    this.gazeX = 0; this.gazeY = 0;

    const head = this.head = new THREE.Group();
    head.position.set(x, y, 0);
    parent.add(head);
    add(head, new THREE.CylinderGeometry(look.neckR * 0.92, look.neckR, 0.12, 14), skin, 0, 0.02, 0);
    const skull = this.skull = new THREE.Group();
    skull.position.set(0, 0.05 + hb * 0.9, 0.01);
    head.add(skull);
    add(skull, new THREE.SphereGeometry(1, 32, 24), skin).scale.set(ha, hb, hc);
    const surf = this.surf = (u, v) => hc * Math.sqrt(Math.max(0.02, 1 - (u / ha) ** 2 - (v / hb) ** 2));

    // ears + nose
    for (const s of [1, -1]) add(skull, ball(1), skin, s * ha * 0.98, -hb * 0.02, -0.005).scale.set(0.016, 0.034, 0.024);
    const nose = add(skull, ball(1), skin, 0, -hb * 0.12, surf(0, -hb * 0.12) + 0.006);
    if (style === 'onurb') nose.scale.set(0.022, 0.034, 0.034); else if (big) nose.scale.set(0.028, 0.024, 0.026);
    else if (style === 'arev') nose.scale.set(0.017, 0.015, 0.016); else nose.scale.set(0.013, 0.024, 0.02);

    // eyes: ball + iris + pupil, with a rotating upper lid
    const er = ha * (big ? 0.2 : style === 'arev' ? 0.27 : 0.235), ex = ha * 0.4, ey = hb * 0.1;
    this.eyes = []; this.lids = []; this.brows = [];
    for (const s of [1, -1]) {
      const e = new THREE.Group();
      e.position.set(s * ex, ey, surf(ex, ey) - er * 0.42);
      skull.add(e);
      const turn = new THREE.Group(); e.add(turn);
      add(turn, ball(er), white).castShadow = false;
      add(turn, ball(er * 0.56), std({ color: look.iris, roughness: 0.25 }), 0, 0, er * 0.82).scale.z = 0.36;
      add(turn, ball(er * 0.3), black, 0, 0, er * 0.96).scale.z = 0.3;
      add(turn, ball(er * 0.09), std({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.8 }), er * 0.17, er * 0.2, er * 1.05);
      const lid = add(e, new THREE.SphereGeometry(er * 1.1, 18, 10, 0, PI * 2, 0, PI / 2), skin);
      this.eyes.push(turn); this.lids.push(lid);
      const brow = new THREE.Group();
      brow.position.set(s * ex, ey + er * 1.65, surf(ex, ey + er * 1.65) + 0.004);
      skull.add(brow);
      add(brow, new THREE.CapsuleGeometry(style === 'onurb' ? 0.015 : big ? 0.0115 : 0.006, ha * 0.36, 4, 8), hair).rotation.z = PI / 2;
      brow.userData = { y: brow.position.y, sx: s };
      this.brows.push(brow);
    }

    // mouth: a small strip reshaped every frame
    this.mouthN = 14;
    const n = this.mouthN + 1;
    const strip = (color) => {
      const geo = new THREE.BufferGeometry(), idx = [];
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
      for (let i = 0; i < this.mouthN; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      geo.setIndex(idx);
      const m = add(skull, geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      m.frustumCulled = false; m.castShadow = false;
      return m;
    };
    this.mouth = strip(0x3a1214);
    this.teeth = strip(0xe9e4da);
    this.mouthY = big ? -hb * 0.5 : -hb * 0.48;
    this.mouthW = ha * (big ? 0.42 : 0.34);

    this.hair = new THREE.Group(); // separate, so hair can pop out on its own
    skull.add(this.hair);
    this._hair(style, { hair, skin, black, ha, hb, hc, surf, ex, ey, er, color: look.hair });
  }

  _hair(style, { hair, black, ha, hb, hc, surf, ex, ey, er }) {
    const H = this.hair;
    const cap = (k, theta, rx) => {
      const m = add(H, new THREE.SphereGeometry(1, 28, 16, 0, PI * 2, 0, theta), hair);
      m.scale.set(ha * k, hb * k, hc * k);
      m.rotation.x = rx;
    };
    if (style === 'bruno') {
      cap(1.06, 1.35, -0.42);
      for (let i = 0; i < 5; i++) add(H, ball(1), hair, (i - 2) * 0.028, hb, hc * 0.42 - Math.abs(i - 2) * 0.012).scale.set(0.026, 0.026, 0.034); // quiff
      for (const s of [1, -1]) { // moustache + sideburns
        add(H, new THREE.CapsuleGeometry(0.0165, 0.042, 6, 10), hair, s * 0.029, -hb * 0.31, surf(0.03, -hb * 0.31) + 0.006).rotation.z = PI / 2 - s * 0.38;
        add(H, ball(1), hair, s * ha * 0.955, hb * 0.1, 0.022).scale.set(0.009, 0.045, 0.014);
      }
    } else if (style === 'onurb') { // Bruno's other head: mohawk, goatee, monocle, permanent disapproval
      for (let i = 0; i < 8; i++) {
        const a = -0.95 + i * 0.36, spike = add(H, new THREE.ConeGeometry(0.03, 0.1 + 0.035 * Math.sin(i * 0.45 + 0.4), 8), hair);
        spike.position.set(0, Math.cos(a) * hb * 1.16, -Math.sin(a) * hc * 1.16);
        spike.rotation.x = -a;
      }
      add(H, new THREE.ConeGeometry(0.028, 0.085, 10), hair, 0, -hb * 1.02, hc * 0.5).rotation.x = PI + 0.25;
      add(H, new THREE.TorusGeometry(er * 1.45, 0.0045, 8, 26), std({ color: 0xd9b04a, metalness: 0.9, roughness: 0.25 }), ex, ey, surf(ex, ey) + er * 0.72);
      add(H, new THREE.CylinderGeometry(0.0018, 0.0018, hb * 0.9, 5), std({ color: 0xd9b04a, metalness: 0.9, roughness: 0.25 }), ex + er * 1.4, ey - hb * 0.45, surf(ex, ey) + er * 0.4).rotation.x = 0.3;
    } else if (style === 'arev') { // Vera's other head: two huge puffs, freckles, unstoppable optimism
      cap(1.08, 1.42, -0.5);
      for (const s of [1, -1]) {
        add(H, ball(0.07), hair, s * ha * 0.95, hb * 0.82, -hc * 0.15);
        add(H, new THREE.TorusGeometry(0.03, 0.011, 8, 16), std({ color: 0xffe14a }), s * ha * 0.66, hb * 0.66, -hc * 0.08).rotation.set(0, PI / 2, 0.8);
        for (let i = 0; i < 3; i++) { const fx = s * ha * (0.42 + i * 0.12), fy = -hb * (0.16 + (i % 2) * 0.07); add(H, ball(0.0034), std({ color: 0xb06a48 }), fx, fy, surf(fx, fy)); }
        add(H, ball(1), std({ color: 0xf08a8a, transparent: true, opacity: 0.55 }), s * ha * 0.56, -hb * 0.24, surf(ha * 0.56, hb * 0.24) - 0.004).scale.set(0.02, 0.014, 0.008);
      }
      for (let i = 0; i < 6; i++) add(H, ball(0.024), hair, (i - 2.5) * ha * 0.27, hb * 0.82 - Math.abs(i - 2.5) * 0.012, hc * 0.62 - Math.abs(i - 2.5) * 0.01);
    } else {
      cap(1.09, 1.5, -0.55);
      add(H, ball(1), hair, 0, -hb * 0.12, -hc * 0.36).scale.set(ha * 1.1, hb * 0.92, hc * 0.82); // back of the bob
      for (const s of [1, -1]) {
        const l = add(H, ball(1), hair, s * ha * 0.93, -hb * 0.12, hc * 0.2);
        l.scale.set(0.02, hb * 0.66, 0.042); l.rotation.z = s * 0.08;
      }
      const fringe = add(H, ball(1), hair, ha * 0.28, hb * 0.74, hc * 0.62);
      fringe.scale.set(ha * 0.68, 0.027, 0.045); fringe.rotation.z = -0.42;
      add(H, ball(0.056), hair, 0, hb * 1.22, -hc * 0.45); // bun
      for (const s of [1, -1]) { // glasses
        add(H, new THREE.TorusGeometry(er * 1.42, 0.0034, 8, 26), black, s * ex, ey, surf(ex, ey) + er * 0.72);
        const arm = add(H, new THREE.CylinderGeometry(0.003, 0.003, hc * 0.95, 6), black, s * ha * 0.97, ey, hc * 0.42);
        arm.rotation.x = PI / 2; arm.rotation.z = s * 0.1;
      }
      add(H, new THREE.CylinderGeometry(0.003, 0.003, (ex - er * 1.42) * 2, 6), black, 0, ey, surf(0, ey) + 0.006).rotation.z = PI / 2;
    }
  }

  /**
   * pose { x, y, z } extra head rotation, face targets, gaze { yaw, pitch } relative to the body or null
   */
  update(dt, pose, face, gaze) {
    // gaze: eyes lead, head follows
    const gy = gaze ? Math.max(-1.25, Math.min(1.25, gaze.yaw)) : 0, gp = gaze ? Math.max(-0.6, Math.min(0.6, gaze.pitch)) : 0;
    this.gazeX = damp(this.gazeX, gy, 6, dt);
    this.gazeY = damp(this.gazeY, gp, 6, dt);
    const yaw = this.gazeX * 0.75, pitch = this.gazeY * 0.7;
    this.head.rotation.set(pose.x - pitch, pose.y + yaw, pose.z, 'YXZ');

    const f = this.face;
    for (const k in f) f[k] = damp(f[k], face[k] ?? (k === 'width' ? 1 : 0), k === 'open' ? 26 : 10, dt);
    this.blinkT -= dt;
    if (this.blinkT < 0) { this.blinkT = 1.8 + Math.random() * 3.5; this.blink = 0.15; }
    this.blink = Math.max(0, this.blink - dt);
    const lid = this.blink > 0 ? 1 : f.lid;
    const ex = Math.max(-0.5, Math.min(0.5, (gy - yaw) * 0.9)), ey = Math.max(-0.35, Math.min(0.35, gp - pitch));
    this.eyes.forEach((e) => e.rotation.set(-ey, ex, 0));
    this.lids.forEach((l) => { l.rotation.x = -0.6 + lid * 1.95; });
    for (const b of this.brows) {
      b.position.y = b.userData.y + f.browY * 0.017;
      b.rotation.z = f.browTilt * 0.45 * b.userData.sx;
    }
    this._mouth(f);
  }

  _mouth(f) {
    const set = (mesh, top, bottom, z) => {
      const a = mesh.geometry.attributes.position;
      for (let i = 0; i <= this.mouthN; i++) {
        const t = (i / this.mouthN) * 2 - 1, x = t * this.mouthW * f.width;
        const c = this.mouthY + f.smile * 0.026 * (t * t - 0.35), y1 = c + top(t), y0 = c - bottom(t);
        a.setXYZ(i * 2, x, y1, this.surf(x, y1) + z);
        a.setXYZ(i * 2 + 1, x, y0, this.surf(x, y0) + z);
      }
      a.needsUpdate = true;
    };
    const round = (t) => Math.sqrt(Math.max(0, 1 - t * t)), o = f.open * 0.034;
    set(this.mouth, (t) => 0.0028 + o * 0.35 * round(t), (t) => 0.0028 + o * round(t), 0.003);
    const th = Math.min(0.009, o * 0.4);
    this.teeth.visible = o > 0.008;
    if (this.teeth.visible) set(this.teeth, (t) => o * 0.35 * round(t), (t) => th * round(t) - o * 0.07 * round(t), 0.0045);
  }

  dispose() {
    this.head.removeFromParent();
    this.head.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
  }
}
