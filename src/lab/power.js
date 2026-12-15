// Main power breaker: pulling it blacks out the lab for a few seconds, then everything reboots.
// (The full generator room with a fuse box arrives in Phase 9.)
import * as THREE from 'three';
import { tex } from '../world/textures.js';

export function buildPowerPanel(b, it, { mats }) {
  const P = new Power();
  const box = b.box([0.46, 0.72, 0.1], [0, 0, 0.05], mats.greyPlastic, { collide: false });
  const inner = b.box([0.34, 0.4, 0.02], [0, -0.06, 0.105], mats.blackMetal, { collide: false });
  const plate = b.plane(0.4, 0.1, [0, 0.27, 0.102], new THREE.MeshStandardMaterial({ map: tex.sign('MAIN POWER', { w: 420, h: 104, font: 'bold 58px monospace' }), roughness: 0.6 }));
  const lamp = b.sphere(0.018, [0.12, 0.17, 0.11], mats.greenGlow.clone(), { cast: false, noRaycast: true });
  const { p, q } = b.toWorld([0, -0.12, 0.12]);
  const hinge = new THREE.Group(); hinge.position.copy(p); hinge.quaternion.copy(q); b.root.add(hinge);
  const lever = new THREE.Group(); hinge.add(lever);
  const part = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; lever.add(m); return m; };
  const bars = [-0.1, 0.1].map((x) => part(new THREE.BoxGeometry(0.025, 0.2, 0.025), mats.steel, x, 0.1, 0.02));
  const grip = part(new THREE.CapsuleGeometry(0.022, 0.2, 6, 12), mats.red, 0, 0.21, 0.025); grip.rotation.z = Math.PI / 2;
  Object.assign(P, { lever, lamp });
  const def = { label: 'Main Power', hint: () => (P.left > 0 ? 'Rebooting...' : '[E] Reboot the power'), onUse: (g) => P.reboot(g) };
  for (const m of [box, inner, plate, grip, ...bars]) b.interactable(m, def);
  return { system: P, kind: 'power' };
}

class Power {
  constructor() { this.left = 0; this.a = 0; }

  reboot(g) {
    if (this.left > 0) return;
    this.left = g.cfg.power.rebootTime;
    this.before = g.lighting.mode;
    this.env = g.scene.environmentIntensity;
    this.screens ||= (() => { const s = new Set(); g.lab.builder.root.traverse((o) => { if (o.material?.isMeshBasicMaterial && o.material.map && !o.material.toneMapped) s.add(o.material); }); return [...s]; })();
    g.lighting.setMode('blackout');
    g.scene.environmentIntensity = 0.015;
    for (const m of this.screens) m.color.set(0x000000);
    g.sfx.powerDown();
    g.events.emit('powerOff', { x: 7 });
  }

  _on(g) {
    g.lighting.setMode(this.before);
    g.scene.environmentIntensity = this.env;
    for (const m of this.screens) m.color.set(0xffffff);
    g.sfx.powerUp();
    g.events.emit('powerOn', { x: 7 });
  }

  update(dt, g) {
    if (this.left > 0) { this.left -= dt; if (this.left <= 0) this._on(g); }
    const off = this.left > 0.4;
    this.a += ((off ? 2.3 : 0) - this.a) * Math.min(1, dt * 10);
    this.lever.rotation.x = this.a;
    this.lamp.material.color.set(this.left > 0 ? 0xff2020 : 0x40ff80); this.lamp.material.emissive.set(this.left > 0 ? 0xff1010 : 0x20ff60);
  }

  reset(g) { if (this.left > 0) { this.left = 0; this._on(g); } }
}
