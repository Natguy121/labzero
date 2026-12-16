// Lab stations around the Virus Machine: cold fridge, microscope, analysis computer.
import * as THREE from 'three';
import { INGREDIENTS, SIDE_EFFECTS } from '../data/ingredients.data.js';
import { describeSettings } from './virology.js';
import { MUTATIONS, TOTAL_CORE_MUTATIONS } from '../data/mutations.data.js';
import { buildCreature } from './virusCreature.js';
import { Dock } from './dock.js';
import { tex } from '../world/textures.js';

const sign = (text, o) => new THREE.MeshStandardMaterial({ map: tex.sign(text, o), roughness: 0.6 });
const css = (c) => `#${c.toString(16).padStart(6, '0')}`;

// ==================================================================== FRIDGE
export function buildFridge(b, it, { mats }) {
  const W = 0.95, H = 2.0, D = 0.75, T = 0.05;
  const shell = mats.whitePlastic, inner = mats.color(0xdff2ff, { roughness: 0.4, emissive: 0x7fc4ff, emissiveIntensity: 0.22 });
  b.box([W, H, T], [0, H / 2, -D / 2 + T / 2], inner, { cast: false });
  for (const s of [-1, 1]) b.box([T, H, D], [s * (W / 2 - T / 2), H / 2, 0], shell);
  b.box([W, T, D], [0, H - T / 2, 0], shell);
  b.box([W, 0.5, D], [0, 0.25, 0], shell);
  b.box([W - 0.12, 0.02, 0.03], [0, H - 0.08, 0.2], mats.blueGlow, { collide: false, cast: false });
  const slots = [];
  for (const y of [0.5, 0.92, 1.34]) {
    if (y > 0.5) b.box([W - T * 2, 0.02, D - 0.14], [0, y, -0.02], mats.steel, { cast: false });
    slots.push([-0.27, -0.09, 0.09, 0.27].map((x) => b.toWorld([x, y + 0.012, 0.02]).p));
  }
  b.plane(0.6, 0.12, [0, 0.36, D / 2 + 0.004], sign('COLD STORAGE', { h: 96, bg: '#0d3550', fg: '#bfe8ff', font: 'bold 50px monospace' }));

  // door on a hinge
  const { p, q } = b.toWorld([-W / 2, 0, D / 2]);
  const hinge = new THREE.Group();
  hinge.position.copy(p); hinge.quaternion.copy(q);
  b.root.add(hinge);
  const pivot = new THREE.Group(); hinge.add(pivot);
  const part = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; pivot.add(m); return m; };
  const door = part(new THREE.BoxGeometry(W, H - 0.5, 0.06), shell, W / 2, 0.5 + (H - 0.5) / 2, 0.03);
  const handle = part(new THREE.BoxGeometry(0.035, 0.5, 0.05), mats.steel, W - 0.07, 1.25, 0.09);
  const plate = part(new THREE.PlaneGeometry(0.5, 0.12), sign('-18 C', { w: 400, h: 96, bg: '#0d3550', fg: '#bfe8ff', font: 'bold 58px monospace' }), W / 2, 1.82, 0.062);
  const body = b.collider([W, H - 0.5, 0.06], [0, 0.5 + (H - 0.5) / 2, D / 2 + 0.03]);

  const system = {
    open: false, a: 0,
    update(dt, g) {
      this.a += ((this.open ? 1.95 : 0) - this.a) * Math.min(1, dt * 5);
      pivot.rotation.y = -this.a;
    },
  };
  const def = {
    label: 'Cold Fridge', hint: () => (system.open ? '[E] Close fridge' : '[E] Open fridge'),
    onUse: (g) => {
      system.open = !system.open;
      body.collisionResponse = !system.open;
      g.sfx.fridge(system.open, body.position);
    },
  };
  for (const m of [door, handle, plate]) b.interactable(m, def);
  return { slots, system, kind: 'fridge' };
}

// ==================================================================== MICROSCOPE
export function buildMicroscope(b, it, { mats }) {
  b.box([0.22, 0.04, 0.3], [0, 0.02, 0], mats.darkSteel, { collide: false });
  b.box([0.05, 0.36, 0.06], [0, 0.2, -0.11], mats.whitePlastic, { collide: false });
  b.box([0.06, 0.06, 0.22], [0, 0.37, -0.03], mats.whitePlastic, { collide: false, rot: [0.25, 0, 0] });
  b.cyl(0.025, 0.025, 0.16, [0, 0.45, 0.03], mats.blackMetal, { rot: [0.55, 0, 0] });
  b.cyl(0.034, 0.028, 0.03, [0, 0.525, 0.076], mats.blackMetal, { rot: [0.55, 0, 0] });
  b.cyl(0.02, 0.015, 0.08, [0, 0.29, 0.05], mats.steel);
  b.box([0.15, 0.015, 0.15], [0, 0.19, 0.03], mats.blackMetal, { collide: false });
  b.cyl(0.03, 0.03, 0.01, [0, 0.2, 0.05], mats.greenGlow, { cast: false });
  const c = b.box([0.26, 0.56, 0.34], [0, 0.28, 0], mats.darkSteel, { cast: false });
  c.visible = false;
  b.interactable(c, {
    label: 'Microscope', hint: 'Microscope: bring an ingredient or a virus vial',
    onUse: (g) => { g.sfx.denied(); g.hud.toast('Nothing on the slide. Bring an ingredient jar or a vial.'); },
    canInsert: (g, p) => (p.def.ingredient || p.opts.virus ? `Look at ${p.label ?? p.def.label}` : null),
    onInsert: (g, p) => { g.mode = new ScopeMode(g, p); },
  });
  return {};
}

/** Full-screen microscope view of a virus or a raw ingredient cell. */
export class ScopeMode {
  constructor(g, prop) {
    const ing = prop.def.ingredient, v = prop.opts.virus;
    const data = v ?? { power: { [ing]: 1 }, color: INGREDIENTS[ing].color, seed: prop.id * 31, speed: 0.8 };
    this.g = g;
    this.touchHint = '[E] Leave the microscope';
    this.t = 0;
    this.scene = new THREE.Scene();
    const bg = new THREE.Color(data.color).lerp(new THREE.Color(0xe9f6ee), 0.6);
    this.scene.background = bg;
    this.scene.add(new THREE.HemisphereLight(0xffffff, new THREE.Color(data.color), 2.2));
    const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(2, 3, 4); this.scene.add(key);
    this.creature = buildCreature(data);
    this.scene.add(this.creature);
    // drifting specks for depth
    this.specks = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: bg.clone().multiplyScalar(0.8) }), 60);
    this.seeds = Array.from({ length: 60 }, () => [Math.random() * 10 - 5, Math.random() * 8 - 4, -3.5 + Math.random() * 4, 0.02 + Math.random() * 0.07, Math.random() * 6]);
    this.scene.add(this.specks);
    this.cam = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 50);
    const title = v ? v.name : INGREDIENTS[ing].name;
    const info = v ? `${describeSettings(v.settings)}  ·  stability ${v.stability}%` : 'raw sample';
    g.screens.scope(true, title, info);
    g.sfx.button();
  }

  update(dt) {
    this.t += dt;
    const i = this.g.input;
    if (this.t > 0.15 && (i.hit('interact') || i.mouseHit(2) || i.mouseHit(0))) this.exit();
  }

  render(renderer) {
    const t = this.t, focus = Math.min(1, t / 0.7);
    this.creature.userData.update(t);
    this.creature.position.set(Math.sin(t * 0.4) * 0.35, Math.sin(t * 0.63) * 0.2, 0);
    const m = new THREE.Matrix4();
    this.seeds.forEach(([x, y, z, s, p], k) => { m.makeScale(s, s, s).setPosition(x + Math.sin(t * 0.3 + p) * 0.5, y + Math.cos(t * 0.22 + p) * 0.5, z); this.specks.setMatrixAt(k, m); });
    this.specks.instanceMatrix.needsUpdate = true;
    this.cam.aspect = innerWidth / innerHeight;
    this.cam.position.z = 5.4 - 0.8 * focus * (2 - focus);
    this.cam.updateProjectionMatrix();
    this.g.screens.scopeBlur((1 - focus) * 14);
    renderer.render(this.scene, this.cam);
  }

  exit() {
    this.g.screens.scope(false);
    this.creature.userData.dispose();
    this.specks.geometry.dispose(); this.specks.material.dispose();
    this.g.mode = null;
  }
}

// ==================================================================== ANALYSIS COMPUTER
const JUNK = {
  duck: ['98% rubber', '2% judgement'], ball: ['100% bounce'], mug: ['Coffee, cold', 'Regret, warm'], wrench: ['Mostly wrench'],
  sandwich: ['Bread: yes', 'Evidence of mayonnaise'], donut: ['Hole detected', 'Donut detected around it'], banana: ['Banana for scale: 1'], broccoli: ['Small tree'],
  jar: ['UNIDENTIFIED SPECIMEN', 'Clearance level too low'], bigJar: ['UNIDENTIFIED SPECIMEN', 'It scanned you back'], clipboard: ['Nobody reads these'],
};

export function buildComputer(b, it, { mats }) {
  const C = new AnalysisComputer();
  b.box([0.25, 0.02, 0.2], [0, 0.01, -0.05], mats.darkSteel, { collide: false });
  b.box([0.05, 0.32, 0.05], [0, 0.17, -0.08], mats.darkSteel, { collide: false });
  const mon = b.box([0.78, 0.5, 0.04], [0, 0.55, -0.06], mats.blackMetal, { collide: false });
  b.plane(0.74, 0.4625, [0, 0.55, -0.039], new THREE.MeshBasicMaterial({ map: C.texture, toneMapped: false }), { noRaycast: true });
  const keys = b.box([0.46, 0.02, 0.15], [0, 0.01, 0.18], mats.greyPlastic);
  b.collider([0.78, 0.8, 0.1], [0, 0.4, -0.06]);
  // scanner plate
  const pad = b.cyl(0.13, 0.145, 0.03, [0.62, 0.015, 0.05], mats.blackMetal, { collide: true });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.008, 8, 36), mats.blueGlow.clone());
  const r0 = b.toWorld([0.62, 0.035, 0.05], [Math.PI / 2, 0, 0]);
  ring.position.copy(r0.p); ring.quaternion.copy(r0.q); ring.raycast = () => {};
  b.root.add(ring);
  b.plane(0.2, 0.05, [0.62, 0.034, 0.21], sign('SCANNER', { w: 256, h: 64, font: 'bold 40px monospace' }), { rot: [-Math.PI / 2, 0, 0] });
  C.ring = ring; C.ringY = r0.p.y;
  const spot = b.toWorld([0.62, 0.03, 0.05]);
  C.dock = new Dock({ pos: spot.p.clone(), quat: spot.q, onTake: () => C.cleared() });
  C.padY = spot.p.y;
  const def = {
    label: 'Analysis Computer', hint: '[E] Next page   (put an item on the scanner to analyse it)',
    onUse: (g) => { C.page = (C.page + 1) % 3; C.scan = null; g.sfx.button(); C.draw(); },
    canInsert: (g, p) => (C.dock.prop ? 'Scanner is occupied' : p.def.mass < 3.5 && p.typeId !== 'injector' ? `Scan ${p.label ?? p.def.label}` : null),
    onInsert: (g, p) => C.insert(g, p),
  };
  C.dock.host = def;
  for (const m of [mon, keys, pad]) b.interactable(m, def);
  return { system: C, kind: 'computer' };
}

class AnalysisComputer {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 800; this.canvas.height = 500;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace; this.texture.anisotropy = 8;
    this.page = 0;
    this.scan = null; // { prop, t, done }
    this.time = 0;
  }

  attach(g) { this.g = g; g.research.onChange(() => this.draw()); this.draw(); }
  cleared() { if (this.scan && !this.scan.done) this.scan = null; this.draw(); }
  reset() { this.scan = null; this.draw(); }

  insert(g, p) {
    if (this.dock.prop) { g.sfx.denied(); return; }
    g.grab.release(false);
    const d = p.def, half = d.height ? d.height / 2 : d.size ? d.size[1] / 2 : d.radius ?? 0.1;
    this.dock.pos.y = this.padY + half + 0.005;
    this.dock.put(p);
    this.scan = { prop: p, t: 0, done: false };
    g.sfx.scan(this.dock.pos);
  }

  update(dt, g) {
    this.time += dt;
    const s = this.scan, busy = s && !s.done;
    this.ring.position.y = this.ringY + (busy ? (0.5 - 0.5 * Math.cos(s.t * 5)) * 0.24 : 0);
    this.ring.material.emissiveIntensity = busy ? 3 : 1.2;
    if (!busy) return;
    s.t += dt;
    if (s.t > g.cfg.research.scanTime) {
      s.done = true;
      const id = s.prop.def.ingredient;
      g.events.emit('scanned', { id });
      if (id && g.research.scanned(id)) g.hud.toast(`New data: ${INGREDIENTS[id].name} - ${INGREDIENTS[id].primary.toLowerCase()}.`);
      g.sfx.ding(this.dock.pos);
      this.draw();
    } else if (Math.floor(s.t * 10) !== Math.floor((s.t - dt) * 10)) this.draw();
  }

  draw() {
    const g = this.canvas.getContext('2d'), W = 800, H = 500, R = this.g.research;
    g.fillStyle = '#08131f'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#173555'; g.fillRect(0, 0, W, 50);
    g.fillStyle = '#9fd3ff'; g.font = 'bold 26px monospace';
    const s = this.scan;
    g.fillText(s ? 'SCANNER' : ['INGREDIENT DATABASE', 'VIRUS LOG', `MUTATIONS ${R.mutations.size} / ${TOTAL_CORE_MUTATIONS}`][this.page], 18, 34);
    let y = 92;
    const line = (t, c = '#c8e4ff', f = '24px monospace', dy = 34) => { g.font = f; g.fillStyle = c; g.fillText(t, 22, y); y += dy; };
    if (s && !s.done) {
      line(`Analysing ${s.prop.label ?? s.prop.def.label}...`);
      const k = s.t / this.g.cfg.research.scanTime;
      g.strokeStyle = '#3a7bd5'; g.lineWidth = 3; g.strokeRect(22, 120, 756, 36);
      g.fillStyle = '#3a7bd5'; g.fillRect(26, 124, 748 * k, 28);
      g.beginPath(); g.strokeStyle = '#5ff2d6';
      for (let x = 22; x < 778; x += 5) g.lineTo(x, 320 + Math.sin(x * 0.05 + this.time * 9) * 60 * Math.sin(x * 0.011 + this.time));
      g.stroke();
    } else if (s) {
      const id = s.prop.def.ingredient, v = s.prop.opts.virus;
      if (id) {
        const d = INGREDIENTS[id];
        g.fillStyle = css(d.color); g.fillRect(700, 76, 76, 76);
        line(d.name, '#fff', 'bold 40px monospace', 44); line(`${d.rarity} ingredient`, '#7fa9cf', undefined, 52);
        line('PRIMARY EFFECT', '#7fa9cf', undefined, 34); line(d.primary, '#5ff2d6', 'bold 28px monospace', 52);
        line('HIDDEN EFFECT', '#7fa9cf', undefined, 34); line(R.secondary.has(id) ? d.secondary : '??? inject it to find out', R.secondary.has(id) ? '#ffd54a' : '#5a7897', 'bold 28px monospace', 60);
        line(`"${d.note}"`, '#8fb4d6', 'italic 21px monospace');
      } else if (v) {
        g.fillStyle = css(v.color); g.fillRect(700, 76, 76, 76);
        line(v.name, '#fff', 'bold 38px monospace', 44); line(describeSettings(v.settings), '#7fa9cf', undefined, 46);
        for (const [k, p] of Object.entries(v.power)) { line(INGREDIENTS[k].name, css(INGREDIENTS[k].color), 'bold 25px monospace', 0); g.fillRect(340, y - 20, Math.min(1.8, p) * 200, 22); y += 38; }
        line(`STABILITY ${v.stability}%`, v.stability > 60 ? '#3ddc84' : v.stability > 35 ? '#ffb020' : '#ff5a4a', 'bold 28px monospace', 42);
        line(v.side.length ? `SIDE EFFECTS: ${v.side.map((k) => SIDE_EFFECTS[k]).join(', ')}` : 'No side effects found', '#ffd54a', '21px monospace');
      } else {
        line(s.prop.label ?? s.prop.def.label, '#fff', 'bold 38px monospace', 60);
        for (const t of JUNK[s.prop.typeId] ?? ['Ordinary object', 'Please stop scanning things']) line(t);
      }
    } else if (this.page === 0) {
      for (const [id, d] of Object.entries(INGREDIENTS)) {
        const known = R.primary.has(id);
        g.fillStyle = css(d.color); g.fillRect(22, y - 24, 30, 30);
        g.font = 'bold 26px monospace'; g.fillStyle = '#fff'; g.fillText(d.name, 68, y);
        g.font = '21px monospace'; g.fillStyle = known ? '#5ff2d6' : '#5a7897'; g.fillText(known ? d.primary : 'not scanned yet', 68, y + 29);
        g.fillStyle = R.secondary.has(id) ? '#ffd54a' : '#3d566f'; g.fillText(R.secondary.has(id) ? d.secondary : 'hidden effect: ???', 68, y + 56);
        y += 98;
      }
    } else if (this.page === 2) {
      for (const d of Object.values(MUTATIONS)) {
        const found = R.mutations.get(d.id);
        g.font = 'bold 30px monospace'; g.fillStyle = found ? '#fff' : '#5a7897'; g.fillText(`${d.code}  ${found ? d.name : '???'}`, 22, y);
        g.font = '20px monospace'; g.fillStyle = '#8fb4d6';
        g.fillText(found ? `First seen on ${found.subject} (${found.virus.name})` : `Hint: ${d.hint}`, 22, y + 32);
        if (found) { g.fillStyle = '#5ff2d6'; g.fillText(`Recipe: ${d.needs.map((i) => INGREDIENTS[i].name).join(' + ')}`, 22, y + 60); g.fillStyle = '#ffd54a'; g.fillText(`Counter: ${d.counter}`, 22, y + 88); }
        y += found ? 136 : 80;
      }
    } else {
      if (!R.viruses.length) line('No viruses made yet.', '#5a7897');
      for (const { virus: v, results } of R.viruses.slice(-6).reverse()) {
        g.fillStyle = css(v.color); g.fillRect(22, y - 22, 26, 26);
        g.font = 'bold 24px monospace'; g.fillStyle = '#fff'; g.fillText(v.name, 64, y);
        g.font = '19px monospace'; g.fillStyle = '#8fb4d6';
        g.fillText(`${v.ingredients.map((i) => INGREDIENTS[i].name).join(' + ')} · ${describeSettings(v.settings)}`, 64, y + 25);
        g.fillStyle = results.length ? '#5ff2d6' : '#5a7897'; g.fillText(results.length ? `tested on: ${results.join(', ')}` : 'untested', 560, y);
        y += 68;
      }
    }
    if (R.explosions.length && !s) { g.font = '18px monospace'; g.fillStyle = '#ff7a6a'; g.fillText(`explosions: ${R.explosions.length}`, 620, 34); }
    this.texture.needsUpdate = true;
  }
}
