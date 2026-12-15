// The containment glass wall between the Main Lab and the Test Chamber.
// Phase 6 will add crack stages, repair and shutters on top of this.
import * as THREE from 'three';
import { tex } from './textures.js';

export function buildGlassWall(b, mats, opts = {}) {
  const W = opts.width ?? 16;
  const H = opts.height ?? 4;
  const sillH = 0.45, headerH = 0.3;
  const glassH = H - sillH - headerH;
  const panels = opts.panels ?? 4;
  const pw = W / panels;

  b.box([W + 0.6, sillH, 0.5], [0, sillH / 2, 0], mats.concrete, { collide: false, uv: 1 });
  b.box([W + 0.6, headerH, 0.5], [0, H - headerH / 2, 0], mats.darkSteel, { collide: false });

  for (let i = 0; i <= panels; i++) {
    const x = -W / 2 + i * pw;
    b.box([0.2, glassH, 0.44], [x, sillH + glassH / 2, 0], mats.darkSteel, { collide: false });
    for (let k = 0; k < 6; k++) {
      const y = sillH + 0.25 + k * (glassH - 0.5) / 5;
      b.sphere(0.025, [x + 0.07, y, 0.225], mats.steel, { cast: false, seg: 8 });
      b.sphere(0.025, [x - 0.07, y, 0.225], mats.steel, { cast: false, seg: 8 });
    }
  }

  const panes = [];
  for (let i = 0; i < panels; i++) {
    const cx = -W / 2 + pw / 2 + i * pw;
    const pane = b.box([pw - 0.2, glassH, 0.12], [cx, sillH + glassH / 2, 0], mats.wallGlass,
      { collide: false, cast: false, receive: false, name: `glassPane${i}` });
    pane.userData.surface = 'glassWall';
    panes.push(pane);
    b.interactable(pane, {
      label: 'Containment Glass', hint: '[E] Tap the glass', range: 1.5, // only when right up against it
      onUse: (g) => {
        const p = g.camera.position;
        g.sfx.glassTap({ x: p.x, y: p.y, z: 0.1 });
        g.events.emit('glassTap', { x: p.x });
      },
    });
    // fingerprints & breath fog on the lab side (mirrored per pane for variety)
    const fp = b.plane(pw - 0.2, glassH, [cx, sillH + glassH / 2, 0.063], mats.fingerprints, { noRaycast: true, receive: false });
    if (i % 2) fp.scale.x = -1;
    fp.renderOrder = 2;
  }

  // One solid collider for the whole wall (players and props can't pass)
  b.collider([W, H, 0.5], [0, H / 2, 0], { surface: 'glassWall' });

  // pass-through hatch frame (airlock tray) in the last pane
  const hx = W / 2 - pw / 2;
  b.box([0.7, 0.06, 0.5], [hx, 1.0, 0], mats.steel, { collide: false });
  b.box([0.7, 0.06, 0.5], [hx, 1.5, 0], mats.steel, { collide: false });
  b.box([0.06, 0.5, 0.5], [hx - 0.35, 1.25, 0], mats.steel, { collide: false });
  b.box([0.06, 0.5, 0.5], [hx + 0.35, 1.25, 0], mats.steel, { collide: false });
  const hatch = b.box([0.64, 0.44, 0.03], [hx, 1.25, 0.08], mats.hazard, { collide: false, cast: false });
  b.plane(0.7, 0.16, [hx, 1.63, 0.2], new THREE.MeshStandardMaterial({
    map: tex.sign('DELIVERY HATCH', { w: 512, h: 116, font: 'bold 54px monospace' }), roughness: 0.6,
  }));
  b.interactable(hatch, {
    label: 'Delivery Hatch', hint: 'Delivery hatch: bring food or a toy',
    canInsert: (g, prop) => `Put ${prop.label ?? prop.def.label} in the hatch`,
    onInsert: (g, prop) => {
      if (!prop.def.food && !prop.def.toy) {
        g.sfx.denied();
        g.hud.toast(`Hatch scanner: ${prop.def.label} is not food or a toy.`);
        return;
      }
      g.grab.release(false);
      const h = g.cfg.deliveries.hatch, b2 = prop.body;
      for (const v of [b2.position, b2.previousPosition, b2.interpolatedPosition]) v.set(h.x, h.y, h.z);
      b2.velocity.set((Math.random() - 0.5) * 0.8, 0.4, -1.6);
      b2.wakeUp();
      g.sfx.hatch(h);
      g.hud.toast(`${prop.def.label} delivered.`);
      g.events.emit(prop.def.food ? 'foodDelivered' : 'toyDelivered', { prop });
    },
  });

  // lab-side stencils
  const stencil = new THREE.MeshStandardMaterial({
    map: tex.sign('DO NOT TAP THE GLASS', { bg: '#7d8187', fg: '#1d232b', w: 1024, h: 128, font: 'bold 72px monospace' }),
    roughness: 0.9,
  });
  b.plane(3.2, 0.4, [-2, sillH / 2, 0.251], stencil);
  const cls = new THREE.MeshStandardMaterial({
    map: tex.sign('CONTAINMENT GLASS  CLASS 4', { bg: '#3b424b', fg: '#f2c200', w: 1024, h: 128, font: 'bold 64px monospace' }),
    roughness: 0.7,
  });
  b.plane(3.2, 0.26, [0, H - headerH / 2, 0.251], cls);
  return { panes };
}
