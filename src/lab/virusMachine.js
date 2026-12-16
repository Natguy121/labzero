// The Virus Machine: load jars, set dial / lever / slider, press MIX.
// The rules (heat, strength, side effects) are in lab/virology.js.
import * as THREE from 'three';
import { INGREDIENTS, SETTINGS } from '../data/ingredients.data.js';
import { brew, mixHeat, mixColor, describeSettings } from './virology.js';
import { buildCreature } from './virusCreature.js';
import { Dock } from './dock.js';
import { tex } from '../world/textures.js';

const TILT = 0.5; // control deck slope
const SLOTS = 3; // the 4th slot is a Phase 7 upgrade

const liquidShader = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: {
    uT: { value: 0 }, uMix: { value: 0 }, uGlow: { value: 1 }, uSwirl: { value: 0 },
    uA: { value: new THREE.Color(0x7a3cff) }, uB: { value: new THREE.Color(0x7a3cff) }, uC: { value: new THREE.Color(0x7a3cff) }, uEnd: { value: new THREE.Color(0x7a3cff) },
  },
  vertexShader: `
    varying vec3 vP; varying vec3 vN; varying vec3 vV;
    void main() {
      vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform float uT, uMix, uGlow, uSwirl; uniform vec3 uA, uB, uC, uEnd;
    varying vec3 vP; varying vec3 vN; varying vec3 vV;
    float n(vec3 p) { return sin(p.x*3.1+p.y*2.3)+sin(p.y*4.7-p.z*3.3+1.7)+sin(p.z*5.1+p.x*2.9+4.2); }
    void main() {
      float a = atan(vP.z, vP.x) + uSwirl + vP.y * 2.5;
      vec3 q = vec3(cos(a) * 1.6, vP.y * 5.0 - uT * 0.35, sin(a) * 1.6);
      float f = n(q + 0.6 * vec3(n(q * 1.3 + uT * 0.2)));
      float g = n(q * 0.8 + 7.0 - uT * 0.15);
      vec3 sep = mix(mix(uA, uB, smoothstep(-0.5, 0.5, f)), uC, smoothstep(0.7, 1.5, g));
      vec3 c = mix(sep, uEnd * (0.85 + 0.12 * f), uMix);
      float rim = pow(1.0 - abs(dot(vN, vV)), 2.0);
      gl_FragColor = vec4(c * uGlow + rim * 0.2, 0.4 + 0.4 * rim);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

export function buildVirusMachine(b, it, { mats }) {
  const M = new VirusMachine();
  const deckPos = (x, u, h) => [x, 1.065 + u * Math.sin(TILT) + h * Math.cos(TILT), 0.38 - u * Math.cos(TILT) + h * Math.sin(TILT)];

  // ---------- cabinet
  const base = b.box([2.2, 0.9, 1.1], [0, 0.45, 0.05], mats.darkSteel);
  const top = b.box([2.26, 0.05, 1.16], [0, 0.905, 0.05], mats.steel);
  b.box([2.0, 0.1, 0.012], [0, 0.1, 0.604], mats.hazard, { collide: false, cast: false });
  const plate = b.plane(1.15, 0.2, [0, 0.62, 0.606], new THREE.MeshStandardMaterial({ map: tex.sign('VIRUS MACHINE MK-II', { w: 640, h: 110, font: 'bold 50px monospace' }), roughness: 0.6 }));
  for (const x of [-0.8, 0.8]) for (let k = 0; k < 4; k++) b.box([0.34, 0.016, 0.012], [x, 0.36 + k * 0.05, 0.604], mats.blackMetal, { collide: false, cast: false });

  // ---------- tank (own group so it can shake)
  const worldRoot = b.root;
  M.shaker = new THREE.Group();
  worldRoot.add(M.shaker);
  b.root = M.shaker;
  const TZ = -0.14;
  b.cyl(0.44, 0.47, 0.1, [0, 0.97, TZ], mats.steel, { collide: true, seg: 32 });
  const glass = b.cyl(0.38, 0.38, 0.95, [0, 1.49, TZ], mats.propGlass, { collide: true, cast: false, seg: 36, open: true });
  glass.renderOrder = 4;
  const lid = b.cyl(0.44, 0.42, 0.12, [0, 2.02, TZ], mats.steel, { collide: true, seg: 32 });
  b.cyl(0.12, 0.2, 0.12, [0, 2.14, TZ], mats.darkSteel);
  for (let i = 0; i < 8; i++) b.sphere(0.018, [Math.cos(i * 0.785) * 0.41, 2.085, TZ + Math.sin(i * 0.785) * 0.41], mats.darkSteel, { seg: 8, cast: false });
  const shader = liquidShader();
  const liquid = b.cyl(0.355, 0.355, 1, [0, 1.02, TZ], shader, { seg: 40, cast: false, receive: false });
  liquid.geometry.translate(0, 0.5, 0);
  liquid.renderOrder = 3;
  const spinner = b.cyl(0.008, 0.008, 0.9, [0, 1.52, TZ], mats.steel, { cast: false });
  const blade = new THREE.Group();
  for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.012), mats.steel); m.position.x = s * 0.1; m.rotation.x = s * 0.5; m.raycast = () => {}; blade.add(m); }
  blade.position.copy(b.toWorld([0, 1.1, TZ]).p);
  M.shaker.add(blade);
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.1 }), 46);
  bubbles.raycast = () => {};
  bubbles.frustumCulled = false;
  M.shaker.add(bubbles);
  b.root = worldRoot;
  // feed pipes from the slots, up the sides
  for (const s of [-1, 1]) {
    b.cyl(0.035, 0.035, 1.1, [s * 0.52, 1.46, -0.3], mats.steel);
    b.cyl(0.035, 0.035, 0.22, [s * 0.44, 2.0, -0.26], mats.steel, { rot: [0, 0, Math.PI / 2] });
    b.sphere(0.05, [s * 0.52, 2.0, -0.28], mats.steel, { cast: false });
  }
  const tankCentre = b.toWorld([0, 1.45, TZ]).p;
  const light = new THREE.PointLight(0x7a3cff, 0, 5, 2);
  light.position.copy(tankCentre).add(new THREE.Vector3(0, 0.1, 0.75));
  worldRoot.add(light);

  // ---------- ingredient slots
  const slotParts = [];
  M.slots = [];
  for (let i = 0; i < 4; i++) {
    const x = -1.0 + i * 0.2, open = i < SLOTS;
    slotParts.push(b.cyl(0.092, 0.1, 0.05, [x, 0.95, 0.42], open ? mats.blackMetal : mats.hazard));
    const led = b.box([0.1, 0.012, 0.012], [x, 0.94, 0.54], (open ? mats.redGlow : mats.blackMetal).clone(), { collide: false, cast: false });
    if (!open) continue;
    const { p, q } = b.toWorld([x, 0.965 + 0.105, 0.42]);
    const dock = new Dock({ pos: p, quat: q, onTake: () => M.refresh() });
    dock.led = led;
    M.slots.push(dock);
  }

  // ---------- output tray
  const tray = b.cyl(0.1, 0.12, 0.04, [-0.78, 0.95, -0.15], mats.blackMetal);
  const arch = b.box([0.34, 0.1, 0.2], [-0.78, 1.3, -0.22], mats.darkSteel, { collide: false });
  for (const s of [-1, 1]) b.box([0.04, 0.36, 0.1], [-0.78 + s * 0.15, 1.1, -0.26], mats.darkSteel, { collide: false });
  b.plane(0.3, 0.065, [-0.78, 1.3, -0.118], new THREE.MeshStandardMaterial({ map: tex.sign('OUTPUT', { w: 256, h: 56, font: 'bold 38px monospace' }), roughness: 0.6 }));
  {
    const { p, q } = b.toWorld([-0.78, 0.97 + 0.085, -0.15]);
    M.output = new Dock({ pos: p, quat: q, onTake: () => M.refresh() });
  }

  // ---------- control deck
  const deck = b.box([0.95, 0.06, 0.46], deckPos(0.6, 0, -0.03), mats.blackMetal, { rot: [TILT, 0, 0] });
  b.box([0.95, 0.12, 0.22], [0.6, 0.98, 0.25], mats.darkSteel, { collide: false });
  b.box([0.95, 0.04, 0.2], [0.6, 0.94, 0.47], mats.darkSteel, { collide: false });
  const label = (text, x, u, w = 0.2) => b.plane(w, w * 0.2, deckPos(x, u, 0.004),
    new THREE.MeshStandardMaterial({ map: tex.sign(text, { w: 320, h: 64, bg: '#1b1f24', fg: '#dfe8ee', font: 'bold 40px monospace' }), roughness: 0.7 }), { rot: [TILT - Math.PI / 2, 0, 0], noRaycast: true });
  const pivot = (x, u, h) => {
    const { p, q } = b.toWorld(deckPos(x, u, h), [TILT, 0, 0]);
    const outer = new THREE.Group(), inner = new THREE.Group();
    outer.position.copy(p); outer.quaternion.copy(q); outer.add(inner);
    worldRoot.add(outer);
    return inner;
  };
  const put = (g, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.raycast = () => {}; g.add(m); return m; };
  // temperature dial
  const dial = pivot(0.31, 0.01, 0.0);
  put(dial, new THREE.CylinderGeometry(0.075, 0.085, 0.05, 28), mats.steel, 0, 0.025, 0);
  put(dial, new THREE.BoxGeometry(0.018, 0.03, 0.085), mats.red, 0, 0.055, -0.038);
  [[-0.1, 0.07, mats.blueGlow], [0, 0.125, mats.amberGlow], [0.1, 0.07, mats.redGlow]].forEach(([dx, du, m]) => b.sphere(0.013, deckPos(0.31 + dx, 0.01 + du, 0.005), m, { cast: false, noRaycast: true, seg: 10 }));
  label('TEMP', 0.31, -0.15);
  // spin lever
  const lever = pivot(0.6, 0.01, 0.0);
  put(lever, new THREE.CylinderGeometry(0.013, 0.013, 0.2, 10), mats.steel, 0, 0.1, 0);
  put(lever, new THREE.SphereGeometry(0.036, 16, 12), mats.red, 0, 0.21, 0);
  b.box([0.05, 0.02, 0.26], deckPos(0.6, 0.01, 0.005), mats.steel, { collide: false, rot: [TILT, 0, 0], noRaycast: true });
  label('SPIN', 0.6, -0.15);
  // dose slider
  b.box([0.24, 0.012, 0.03], deckPos(0.89, 0.01, 0.004), mats.steel, { collide: false, rot: [TILT, 0, 0], noRaycast: true });
  const slider = pivot(0.89, 0.01, 0.0);
  const knob = put(slider, new THREE.BoxGeometry(0.045, 0.05, 0.09), mats.yellow, 0, 0.03, 0);
  label('DOSE', 0.89, -0.15);

  // MIX button
  b.cyl(0.14, 0.15, 0.06, [-0.02, 0.955, 0.42], mats.hazard, { collide: true });
  const button = b.cyl(0.105, 0.11, 0.07, [-0.02, 1.01, 0.42], new THREE.MeshStandardMaterial({ color: 0xe01818, emissive: 0xff1010, emissiveIntensity: 0.35, roughness: 0.3 }), { seg: 28 });

  // ---------- status screen
  b.box([0.05, 0.5, 0.05], [0.8, 1.2, -0.3], mats.darkSteel, { collide: false });
  const bezel = b.box([0.66, 0.5, 0.04], [0.8, 1.56, -0.22], mats.blackMetal, { rot: [-0.12, 0, 0], collide: false });
  const canvas = document.createElement('canvas');
  canvas.width = 640; canvas.height = 480;
  const screenTex = new THREE.CanvasTexture(canvas);
  screenTex.colorSpace = THREE.SRGBColorSpace; screenTex.anisotropy = 8;
  b.plane(0.61, 0.455, [0.8, 1.562, -0.197], new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }), { rot: [-0.12, 0, 0] });

  Object.assign(M, { shader, liquid, spinner, blade, bubbles, light, dial, lever, knob, button, canvas, screenTex, lid, tankCentre, frontPos: b.toWorld([0, 1.2, 0.9]).p });
  M.buttonY = button.position.y;

  // ---------- interactions
  const onBody = {
    label: 'Virus Machine', hint: () => (M.state !== 'idle' ? 'Mixing...' : M.output.prop ? 'Take the vial from the output tray' : M.slots.some((s) => s.prop) ? 'Press the red button to MIX' : 'Virus Machine: bring ingredients from the shelves'),
    canInsert: (g, p) => (p.def.ingredient ? (M.state !== 'idle' ? 'Machine is busy' : M.freeSlot() ? `Load ${p.def.label} into slot ${M.slots.indexOf(M.freeSlot()) + 1}` : 'All slots are full') : p.typeId === 'jar' || p.typeId === 'bigJar' ? 'Load unidentified specimen' : null),
    onInsert: (g, p) => M.insert(g, p),
  };
  M.slots.forEach((s) => { s.host = onBody; });
  M.output.host = onBody;
  for (const mesh of [base, top, plate, glass, lid, deck, bezel, tray, arch, ...slotParts]) b.interactable(mesh, { ...onBody });
  const hit = (size, pos, def, rot) => {
    const m = b.box(size, pos, mats.steel, { collide: false, cast: false, rot });
    m.visible = false;
    b.interactable(m, { ...onBody, ...def });
  };
  const setting = (k) => ({
    hint: () => `[E] ${SETTINGS[k].label}: ${SETTINGS[k].options[M.set[k]].toUpperCase()}`,
    onUse: (g) => M.cycle(g, k),
  });
  hit([0.25, 0.16, 0.34], deckPos(0.31, 0, 0.07), setting('temp'), [TILT, 0, 0]);
  hit([0.25, 0.3, 0.34], deckPos(0.6, 0, 0.14), setting('spin'), [TILT, 0, 0]);
  hit([0.28, 0.16, 0.34], deckPos(0.89, 0, 0.07), setting('dose'), [TILT, 0, 0]);
  hit([0.3, 0.18, 0.3], [-0.02, 1.01, 0.42], {
    hint: () => (M.state === 'warning' ? '[E] EMERGENCY VENT!' : M.state === 'idle' ? '[E] MIX' : 'Mixing...'),
    onUse: (g) => M.press(g),
  });
  M.refresh();
  return { system: M, kind: 'machine' };
}

export class VirusMachine {
  constructor() {
    this.state = 'idle'; // idle | mixing | warning | finishing
    this.set = { temp: 1, spin: 1, dose: 1 };
    this.t = 0;
    this.time = 0;
    this.level = 0.12; // how full the tank is, 0..1
    this.mix = 1;
    this.swirl = 0;
    this.press_ = 0;
    this.heat = 0;
    this.bubbleSeeds = Array.from({ length: 46 }, () => [Math.random() * 6.28, Math.sqrt(Math.random()) * 0.3, Math.random(), 0.006 + Math.random() * 0.014]);
    this.creature = null;
    this.message = '';
  }

  freeSlot() { return this.slots.find((s) => !s.prop); }
  loaded() { return this.slots.filter((s) => s.prop).map((s) => s.prop.def.ingredient); }

  insert(g, p) {
    if (!p.def.ingredient) {
      g.sfx.denied();
      g.hud.toast('Specimen not on the approved list. The machine spits it back out.');
      return;
    }
    const slot = this.freeSlot();
    if (this.state !== 'idle' || !slot) { g.sfx.denied(); g.hud.toast(slot ? 'The machine is busy.' : 'All 3 slots are full. (A 4th slot is an upgrade)'); return; }
    g.grab.release(false);
    slot.put(p);
    g.sfx.dock(slot.pos);
    this.message = '';
    this.refresh();
    g.events.emit('machineChanged');
  }

  cycle(g, k) {
    if (this.state !== 'idle') { g.sfx.denied(); return; }
    this.set[k] = (this.set[k] + 1) % 3;
    g.sfx.button();
    this.refresh();
    if (this.loaded().length) g.events.emit('machineChanged');
  }

  press(g) {
    this.press_ = 0.18;
    g.sfx.button();
    if (this.state === 'warning') return this.vent(g);
    if (this.state !== 'idle') return;
    const ids = this.loaded();
    if (!ids.length) { g.sfx.denied(); g.hud.toast('No ingredients loaded.'); return; }
    if (this.output.prop) { g.sfx.denied(); g.hud.toast('Take the finished vial out of the output tray first.'); return; }

    this.ids = ids;
    this.result = brew(ids, this.set);
    this.state = 'mixing';
    this.t = 0;
    this.dur = SETTINGS.spin.mixTime[this.set.spin];
    const u = this.shader.uniforms;
    u.uA.value.set(INGREDIENTS[ids[0]].color);
    u.uB.value.set(INGREDIENTS[ids[1] ?? ids[0]].color);
    u.uC.value.set(INGREDIENTS[ids[2] ?? ids[0]].color);
    u.uEnd.value.set(mixColor(ids));
    this.slots.forEach((s) => { s.locked = true; });
    g.sfx.mixStart(this.tankCentre);
    g.events.emit('mixStart', { x: 0 });
  }

  _emptySlots(g) {
    for (const s of this.slots) { s.locked = false; if (s.prop) g.props.remove(s.prop); }
  }

  vent(g) {
    this.state = 'idle';
    this._emptySlots(g);
    g.sfx.mixStop();
    g.sfx.vent(this.tankCentre);
    g.effects.steam(this.tankCentre, 0xdfe8ee, 26);
    this.message = 'VENTED - BATCH LOST';
    g.hud.toast('Vented just in time. The ingredients are gone, but so is the explosion.');
    this.refresh();
  }

  explode(g) {
    const color = mixColor(this.ids), c = this.tankCentre;
    this.state = 'idle';
    this._emptySlots(g);
    this.level = 0;
    g.sfx.mixStop();
    g.sfx.boom(c);
    g.effects.gooBurst(c, color, 34);
    g.effects.steam(c, color, 20);
    this.light.color.set(color); this.light.intensity = 90;
    // shove nearby props and the player
    for (const p of g.props.props.values()) {
      if (p.held || p.dock) continue;
      const d = new THREE.Vector3().copy(p.body.position).sub(c), l = d.length();
      if (l > 3.5 || p.body.position.z < 0.3) continue;
      d.normalize().multiplyScalar((3.5 - l) * 2.2 / Math.max(1, Math.sqrt(p.def.mass)));
      p.body.wakeUp();
      p.body.velocity.set(p.body.velocity.x + d.x, p.body.velocity.y + 2.4, p.body.velocity.z + d.z);
    }
    const e = g.player.body.position, dx = e.x - c.x, dz = e.z - c.z, dist = Math.hypot(dx, dz);
    if (dist < 4.2) {
      const k = (4.8 - dist) * 2.2;
      g.player.knock(dx / dist * k, 3.2, dz / dist * k);
      g.screenFx.splat(color, Math.round(9 + (4.2 - dist) * 6));
      g.playerEffects.infect(this.ids[0]);
    }
    this.message = 'OVERHEATED - PLEASE MOP';
    g.hud.toast('BOOM. The mix overheated.');
    g.events.emit('machineExploded', { x: 0, pos: c });
    g.research.exploded(this.ids, this.set);
    this.refresh();
  }

  finish(g) {
    const v = this.result.virus;
    this.state = 'idle';
    this._emptySlots(g);
    g.sfx.mixStop();
    g.sfx.ding(this.output.pos);
    const vial = g.props.spawn('vial', this.output.pos, { virus: v, color: v.color, labelText: v.name, sub: 'UNNAMED SAMPLE' }, false);
    this.output.put(vial);
    g.research.brewed(v);
    g.events.emit('virusMade', { virus: v });
    this.message = `NEW VIRUS: ${v.name}`;
    g.hud.toast('Virus ready. Take the vial from the output tray.');
    if (this.creature) { this.creature.userData.dispose(); this.creature.removeFromParent(); this.creature = null; }
    this.refresh();
  }

  reset(g) {
    g.sfx.mixStop();
    this.state = 'idle';
    this.level = 0.12;
    this.slots.forEach((s) => { s.locked = false; });
    if (this.creature) { this.creature.removeFromParent(); this.creature = null; }
    this.message = '';
    this.refresh();
  }

  update(dt, g) {
    this.time += dt;
    const u = this.shader.uniforms, c = g.cfg.machine;
    let shake = 0, want = 0.12, spin = 0.4, glow = 0.62;

    if (this.state === 'mixing' || this.state === 'warning') {
      this.t += dt;
      const k = Math.min(1, this.t / this.dur), hot = this.result.heat / c.overheat;
      spin = 4 + this.set.spin * 5;
      want = 0.35 + 0.55 * Math.min(1, k * 2.2);
      this.mix = Math.max(0, (k - 0.35) / 0.6);
      this.heat = this.result.heat * Math.min(1, k * 1.15);
      shake = 0.002 + 0.004 * hot * k;
      glow = 0.62 + 0.2 * k;
      // the jars drain into the tank
      for (const s of this.slots) if (s.prop) s.prop.object.userData.drain?.(Math.max(0, 1 - k * 2.5));
      if (this.state === 'mixing') {
        if (!this.result.ok && k > 0.7) { this.state = 'warning'; this.warn = c.warningTime; this.beepT = 0; this.refresh(); g.events.emit('machineWarning', { x: 0 }); }
        else if (this.result.ok && k > 0.55 && !this.creature) {
          this.creature = buildCreature(this.result.virus);
          this.creature.position.copy(this.tankCentre);
          this.shaker.add(this.creature);
          this.creatureScale = this.creature.scale.x * 0.21;
        } else if (k >= 1) this.finish(g);
      }
      if (this.state === 'warning') {
        this.warn -= dt; this.beepT -= dt;
        const p = 1 - this.warn / c.warningTime;
        shake = 0.01 + 0.03 * p;
        glow = 0.9 + 0.7 * p + 0.35 * Math.sin(this.time * 24);
        this.heat = this.result.heat;
        if (this.beepT < 0) { this.beepT = 0.42 - 0.3 * p; g.sfx.beep(this.tankCentre); }
        if (this.warn <= 0) this.explode(g);
      }
      g.sfx.mixUpdate(this.heat / c.overheat, this.set.spin);
      this.screenT = (this.screenT ?? 0) - dt;
      if (this.screenT < 0) { this.screenT = 0.12; this.refresh(); }
    } else this.heat = Math.max(0, this.heat - dt * 40);

    if (this.creature) {
      const k = Math.min(1, (this.t / this.dur - 0.55) / 0.35);
      this.creature.scale.setScalar(Math.max(0.001, this.creatureScale * k * k * (3 - 2 * k)));
      this.creature.userData.update(this.time);
    }

    this.level += (want - this.level) * Math.min(1, dt * 2);
    this.swirl += dt * spin;
    this.liquid.scale.y = Math.max(0.01, this.level * 0.92);
    u.uT.value = this.time; u.uMix.value = this.mix; u.uSwirl.value = this.swirl; u.uGlow.value = glow;
    this.blade.rotation.y = -this.swirl * 1.6;
    this.shaker.position.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake * 0.6, (Math.random() - 0.5) * shake);
    if (this.state !== 'idle') { this.light.color.copy(u.uEnd.value).lerp(u.uA.value, 1 - this.mix); this.light.intensity = 3 + glow * 2; }
    else this.light.intensity *= Math.exp(-dt * 5);

    // bubbles
    const m = this._m || (this._m = new THREE.Matrix4()), busy = this.state !== 'idle';
    this.bubbleSeeds.forEach(([a, r, o, s], i) => {
      const on = busy || i < 7;
      const y = ((this.time * (busy ? 0.45 + this.heat * 0.008 : 0.12) * (0.6 + o) + o * 3) % 1) * this.level * 0.9;
      const w = a + this.swirl * 0.5 + Math.sin(this.time * 2 + a) * 0.3, z = on ? s * (busy ? 1.3 : 0.8) : 0;
      m.makeScale(z, z, z).setPosition(this.liquid.position.x + Math.cos(w) * r, this.liquid.position.y + y, this.liquid.position.z + Math.sin(w) * r);
      this.bubbles.setMatrixAt(i, m);
    });
    this.bubbles.instanceMatrix.needsUpdate = true;

    // controls ease toward their setting
    const e = Math.min(1, dt * 12);
    this.dial.rotation.y += ((1 - this.set.temp) * 0.95 - this.dial.rotation.y) * e;
    this.lever.rotation.x += ((1 - this.set.spin) * 0.55 - this.lever.rotation.x) * e;
    this.knob.position.x += ((this.set.dose - 1) * 0.085 - this.knob.position.x) * e;
    this.press_ = Math.max(0, this.press_ - dt);
    this.button.position.y = this.buttonY - (this.press_ > 0 ? 0.03 : 0);
    this.button.material.emissiveIntensity = this.state === 'warning' ? 1.5 + Math.sin(this.time * 20) : this.loaded().length && this.state === 'idle' ? 0.7 + 0.35 * Math.sin(this.time * 4) : 0.25;
  }

  refresh() {
    if (!this.canvas) return;
    for (const s of this.slots) { const m = s.led.material, on = !!s.prop; m.color.set(on ? 0x40ff80 : 0xff2020); m.emissive.set(on ? 0x20ff60 : 0xff1010); }
    const g = this.canvas.getContext('2d'), W = 640, H = 480, warn = this.state === 'warning';
    g.fillStyle = warn ? '#3a0808' : '#07141a'; g.fillRect(0, 0, W, H);
    g.fillStyle = warn ? '#ff3b30' : '#123640'; g.fillRect(0, 0, W, 52);
    g.fillStyle = warn ? '#fff' : '#5ff2d6'; g.font = 'bold 30px monospace';
    g.fillText(warn ? 'OVERHEATING! VENT NOW!' : this.state === 'mixing' ? 'MIXING...' : 'VIRUS MACHINE', 18, 37);
    const ids = this.state === 'idle' ? this.loaded() : this.ids;
    g.font = 'bold 27px monospace';
    for (let i = 0; i < SLOTS; i++) {
      const id = ids[i];
      g.fillStyle = '#4f7f88'; g.fillText(`${i + 1}`, 22, 104 + i * 44);
      g.fillStyle = id ? `#${INGREDIENTS[id].color.toString(16).padStart(6, '0')}` : '#35545b';
      if (id) g.fillRect(52, 82 + i * 44, 26, 26);
      g.fillText(id ? INGREDIENTS[id].name + (i === 0 ? ' (strongest)' : '') : '- empty -', 94, 104 + i * 44);
    }
    g.font = '25px monospace';
    [['TEMP', 'temp'], ['SPIN', 'spin'], ['DOSE', 'dose']].forEach(([n, k], i) => {
      g.fillStyle = '#6fa9b3'; g.fillText(n, 22 + i * 204, 238);
      g.fillStyle = '#fff'; g.font = 'bold 28px monospace'; g.fillText(SETTINGS[k].options[this.set[k]].toUpperCase(), 22 + i * 204, 272); g.font = '25px monospace';
    });
    // core temperature bar
    g.fillStyle = '#6fa9b3'; g.fillText('CORE HEAT', 22, 326);
    g.fillStyle = '#0d2730'; g.fillRect(22, 340, 596, 40);
    const k = Math.min(1, this.heat / 100);
    g.fillStyle = k > 0.8 ? '#ff3b30' : k > 0.55 ? '#ffb020' : '#3ddc84'; g.fillRect(22, 340, 596 * k, 40);
    g.fillStyle = '#ff3b30'; g.fillRect(612, 334, 4, 52);
    g.fillStyle = '#c9fff4'; g.font = '24px monospace';
    g.fillText(this.state !== 'idle' ? (warn ? 'PRESS THE RED BUTTON' : 'DO NOT LEAN ON MACHINE') : this.message || (this.output?.prop ? 'VIAL IN OUTPUT TRAY' : ids.length ? 'READY TO MIX' : 'LOAD UP TO 3 INGREDIENTS'), 22, 436);
    this.screenTex.needsUpdate = true;
  }
}

export { mixHeat, describeSettings };
