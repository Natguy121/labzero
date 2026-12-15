// Furniture registry. Each builder works in LOCAL space (origin on the
// floor or wall face, front = +Z). Add a new piece by adding a function here
// and referencing its key from data/lab.layout.js.
import * as THREE from 'three';
import { tex } from './textures.js';

const PI = Math.PI;
const signCache = new Map();
function signMat(text, opts = {}) {
  const key = text + JSON.stringify(opts);
  if (!signCache.has(key)) {
    signCache.set(key, new THREE.MeshStandardMaterial({ map: tex.sign(text, opts), roughness: 0.6 }));
  }
  return signCache.get(key);
}
function toast(g, msg, sound = 'denied') { g.sfx[sound]?.(); g.hud.toast(msg); }

export const FURNITURE = {
  // ---------------------------------------------------------- MAIN LAB
  shelfUnit(b, it, { mats }) {
    const W = it.width ?? 2.2, D = 0.45, H = 2.2;
    b.box([0.04, H, D], [-W / 2 + 0.02, H / 2, 0], mats.darkSteel);
    b.box([0.04, H, D], [W / 2 - 0.02, H / 2, 0], mats.darkSteel);
    b.box([W, H, 0.02], [0, H / 2, -D / 2 + 0.01], mats.steel, { cast: false });
    const slots = [];
    for (const y of [0.1, 0.72, 1.34, 1.96]) {
      b.box([W - 0.08, 0.03, D], [0, y, 0], mats.steel);
      const n = Math.floor((W - 0.2) / 0.26), row = [];
      for (let i = 0; i < n; i++) {
        const x = -((n - 1) * 0.26) / 2 + i * 0.26;
        row.push(b.toWorld([x, y + 0.015, 0.03]).p);
      }
      slots.push(row);
    }
    b.plane(1.0, 0.16, [0, 2.12, D / 2 + 0.005], signMat(it.sign ?? 'INGREDIENTS', { h: 80, font: 'bold 44px monospace' }));
    return { slots };
  },

  emergencyPanel(b, it, { mats }) {
    b.box([0.55, 0.75, 0.08], [0, 0, 0.04], mats.hazard, { collide: false });
    b.box([0.36, 0.36, 0.02], [0, 0.07, 0.09], mats.darkSteel, { collide: false });
    const btn = b.cyl(0.09, 0.1, 0.08, [0, 0.07, 0.14], mats.red, { rot: [PI / 2, 0, 0] });
    b.plane(0.46, 0.12, [0, -0.25, 0.082], signMat('EMERGENCY', { h: 96, bg: '#b71c1c', fg: '#ffffff', font: 'bold 56px monospace' }));
    const def = {
      label: 'Emergency Button', hint: () => (def.on ? '[E] Cancel alarm' : '[E] Sound the alarm'),
      on: false,
      onUse: (g) => {
        def.on = !def.on;
        g.lighting.setMode(def.on ? 'alarm' : 'normal');
        g.sfx.button();
        g.sfx.alarm(def.on);
        g.events.emit(def.on ? 'alarmOn' : 'alarmOff', { x: g.player.body.position.x });
        g.hud.toast(def.on ? 'ALARM TRIGGERED. The Director will hear about this.' : 'Alarm cancelled.');
      },
    };
    b.interactable(btn, def);
  },

  labBench(b, it, { mats }) {
    const L = it.length ?? 4, D = 0.85, H = 0.94;
    b.box([L, 0.05, D], [0, H - 0.025, 0], mats.benchTop);
    b.box([L - 0.06, H - 0.15, D - 0.08], [0, (H - 0.15) / 2 + 0.1, -0.02], mats.whitePlastic);
    b.box([L - 0.1, 0.1, D - 0.16], [0, 0.05, -0.05], mats.darkSteel, { collide: false });
    const n = Math.max(1, Math.round(L / 0.6));
    for (let i = 0; i < n; i++) {
      const x = -L / 2 + (i + 0.5) * (L / n);
      b.box([0.2, 0.025, 0.02], [x, H - 0.22, D / 2 - 0.05], mats.steel, { collide: false, cast: false });
      if (i > 0) b.box([0.01, H - 0.3, 0.01], [-L / 2 + i * (L / n), (H - 0.15) / 2 + 0.1, D / 2 - 0.055], mats.greyPlastic, { collide: false, cast: false });
    }
    return { top: H };
  },

  centrifuge(b, it, { mats }) {
    const body = b.box([0.5, 0.28, 0.48], [0, 0.14, 0], mats.whitePlastic);
    b.cyl(0.2, 0.2, 0.03, [0, 0.295, -0.02], mats.greyPlastic);
    b.box([0.16, 0.06, 0.01], [-0.08, 0.17, 0.242], mats.greenGlow, { collide: false, cast: false });
    b.sphere(0.02, [0.12, 0.17, 0.245], mats.red, { cast: false });
    b.interactable(body, { label: 'Centrifuge', hint: '[E] Spin', onUse: (g) => toast(g, 'Centrifuge is empty.', 'button') });
  },

  orderScreen(b, it, { mats, orderScreen }) {
    b.box([3.9, 2.15, 0.08], [0, 0, 0.04], mats.blackMetal, { collide: false });
    b.plane(3.7, 1.95, [0, 0, 0.081], orderScreen.material);
    b.box([0.6, 0.1, 0.06], [0, 1.12, 0.05], mats.darkSteel, { collide: false });
  },

  whiteboard(b, it, { mats, whiteboard }) {
    b.box([2.72, 1.42, 0.04], [0, 0, 0.02], mats.steel, { collide: false });
    const board = b.plane(2.6, 1.3, [0, 0, 0.041], whiteboard.material);
    b.box([1.4, 0.04, 0.08], [0, -0.72, 0.06], mats.steel, { collide: false });
    ['#1b2230', '#c62828', '#1565c0', '#2e7d32'].forEach((c, i) => {
      b.cyl(0.012, 0.012, 0.13, [-0.3 + i * 0.16, -0.69, 0.07], mats.color(c), { rot: [0, 0, PI / 2], cast: false });
    });
    b.interactable(board, {
      label: 'Whiteboard',
      hint: () => `[LMB] Draw  [RMB] Erase  [Q] Colour (${['black', 'red', 'blue', 'green'][whiteboard.colorIndex]})`,
      draw: true,
      onPrimaryHold: (g, hit) => hit.uv && whiteboard.stroke(hit.uv, false),
      onSecondaryHold: (g, hit) => hit.uv && whiteboard.stroke(hit.uv, true),
      onRelease: () => whiteboard.endStroke(),
      onKey: (g, action) => { if (action === 'altUse') { whiteboard.nextColor(); g.sfx.button(); } },
    });
  },

  // intercom microphone + chamber radio
  subjectConsole(b, it, { mats }) {
    b.box([1.1, 0.82, 0.5], [0, 0.41, 0], mats.darkSteel);
    b.box([1.14, 0.05, 0.58], [0, 0.86, 0], mats.steel, { rot: [0.22, 0, 0] });
    b.plane(0.9, 0.15, [0, 0.62, 0.252], signMat('SUBJECT INTERCOM', { h: 90, font: 'bold 48px monospace' }));
    // microphone
    const base = b.cyl(0.07, 0.08, 0.04, [-0.3, 0.91, 0.02], mats.blackMetal);
    b.cyl(0.009, 0.009, 0.2, [-0.3, 1.0, 0.04], mats.steel, { rot: [0.35, 0, 0] });
    const mic = b.sphere(0.042, [-0.3, 1.11, 0.08], mats.greyPlastic);
    b.sphere(0.014, [-0.17, 0.9, 0.12], mats.greenGlow, { cast: false, noRaycast: true });
    const talk = b.box([0.42, 0.34, 0.4], [-0.3, 1.02, 0.02], mats.steel, { collide: false, cast: false });
    talk.visible = false;
    const intercom = {
      label: 'Intercom', hint: '[E] Say something kind   [Q] Tease them',
      onUse: (g) => { g.sfx.button(); g.hud.toast(g.pickLine('kind')); g.events.emit('kindWords'); },
      onKey: (g) => { g.sfx.button(); g.hud.toast(g.pickLine('tease')); g.events.emit('teasing'); },
    };
    for (const part of [talk, mic, base]) b.interactable(part, { ...intercom });
    // radio
    const radio = b.box([0.36, 0.2, 0.15], [0.28, 1.0, -0.02], mats.color(0xc2452d, { roughness: 0.4 }));
    b.cyl(0.065, 0.065, 0.012, [0.2, 0.99, 0.06], mats.blackMetal, { rot: [PI / 2, 0, 0], cast: false });
    b.box([0.12, 0.04, 0.01], [0.36, 1.04, 0.057], mats.amberGlow, { collide: false, cast: false });
    b.cyl(0.018, 0.018, 0.02, [0.36, 0.96, 0.062], mats.steel, { rot: [PI / 2, 0, 0], cast: false });
    b.cyl(0.003, 0.003, 0.28, [0.42, 1.22, -0.05], mats.steel, { rot: [0, 0, -0.3] });
    b.interactable(radio, {
      label: 'Chamber Radio', hint: '[E] Change the chamber music',
      onUse: (g) => {
        const t = g.music.cycle();
        g.sfx.button();
        g.hud.toast(`Chamber radio: ${g.music.label}`);
        g.events.emit(t === 'calm' ? 'musicCalm' : t === 'funky' ? 'musicFunky' : 'musicOff');
      },
    });
  },

  snackMachine(b, it, { mats }) {
    const body = b.box([0.95, 1.95, 0.7], [0, 0.975, 0], mats.color(0x2a5f8f, { roughness: 0.35, metalness: 0.2 }));
    b.plane(0.85, 0.2, [0, 1.8, 0.352], signMat('SNACKS', { h: 120, bg: '#f2c200', fg: '#1d232b', font: 'bold 84px monospace' }));
    b.box([0.6, 0.95, 0.01], [-0.12, 1.14, 0.352], mats.color(0x10202c, { roughness: 0.1 }), { collide: false, cast: false });
    const cols = [0xffd93b, 0xff7fb8, 0x3f8f35, 0xd9a760];
    for (let r = 0; r < 4; r++) {
      b.box([0.58, 0.014, 0.02], [-0.12, 0.77 + r * 0.23, 0.362], mats.steel, { collide: false, cast: false });
      for (let i = 0; i < 4; i++) b.box([0.09, 0.11, 0.02], [-0.33 + i * 0.14, 0.835 + r * 0.23, 0.362], mats.color(cols[(r + i) % 4]), { collide: false, cast: false });
    }
    for (let k = 0; k < 6; k++) b.box([0.045, 0.035, 0.015], [0.28 + (k % 2) * 0.07, 1.36 - Math.floor(k / 2) * 0.06, 0.355], mats.greyPlastic, { collide: false, cast: false });
    b.box([0.14, 0.05, 0.01], [0.315, 1.46, 0.353], mats.greenGlow, { collide: false, cast: false });
    b.box([0.62, 0.2, 0.02], [-0.05, 0.42, 0.352], mats.blackMetal, { collide: false, cast: false });
    const out = b.toWorld([-0.05, 0.5, 0.5]).p;
    const menu = ['sandwich', 'donut', 'banana', 'broccoli'];
    const def = {
      label: 'Snack Machine', next: 0,
      hint: () => `[E] Get ${menu[def.next]}   [Q] Choose another`,
      onKey: (g) => { def.next = (def.next + 1) % menu.length; g.sfx.button(); },
      onUse: (g) => {
        const count = [...g.props.props.values()].filter((p) => p.def.food).length;
        if (count >= g.cfg.deliveries.maxSnacks) return toast(g, 'Snack limit reached. Feed somebody first.');
        g.sfx.button(); g.sfx.hatch(out);
        g.props.spawn(menu[def.next], out, {}, false);
        g.hud.toast(`${g.props.types[menu[def.next]].label} dispensed. Send it through the delivery hatch.`);
      },
    };
    b.interactable(body, def);
  },

  door(b, it, { mats }) {
    const w = it.width ?? 1.3, h = it.height ?? 2.35;
    const panel = b.box([w - 0.04, h - 0.02, 0.08], [0, h / 2, -0.15],
      mats.color(it.color ?? 0x56606b, { metalness: 0.6, roughness: 0.4 }));
    b.box([0.08, h + 0.08, 0.06], [-w / 2 - 0.04, (h + 0.08) / 2, 0], mats.darkSteel, { collide: false });
    b.box([0.08, h + 0.08, 0.06], [w / 2 + 0.04, (h + 0.08) / 2, 0], mats.darkSteel, { collide: false });
    b.box([w + 0.16, 0.08, 0.06], [0, h + 0.04, 0], mats.darkSteel, { collide: false });
    b.box([0.3, 0.5, 0.01], [0, h * 0.68, -0.105], mats.screenOff, { collide: false, cast: false });
    b.box([0.04, 0.25, 0.05], [w / 2 - 0.16, 1.05, -0.09], mats.steel, { collide: false });
    b.box([w - 0.05, 0.18, 0.01], [0, 0.12, -0.105], mats.hazard, { collide: false, cast: false });
    b.plane(1.1, 0.26, [0, h + 0.3, 0.02], signMat(it.label));
    b.sphere(0.035, [w / 2 + 0.2, h - 0.2, 0.03], mats.redGlow, { cast: false });
    b.interactable(panel, {
      label: it.label, hint: `[E] Open ${it.label}`,
      onUse: (g) => toast(g, `${it.label}: LOCKED. ${it.lockedMsg ?? 'Opens in a later build.'}`),
    });
  },

  wallVent(b, it, { mats }) {
    b.box([0.8, 0.5, 0.04], [0, 0, 0.02], mats.darkSteel, { collide: false });
    for (let i = 0; i < 6; i++) b.box([0.72, 0.025, 0.03], [0, -0.19 + i * 0.075, 0.045], mats.steel, { collide: false, rot: [0.6, 0, 0], cast: false });
  },

  ceilingLight(b, it, { mats }) {
    b.box([it.w ?? 1.3, 0.05, it.d ?? 0.6], [0, -0.025, 0], it.warm ? mats.warmLightPanel : mats.lightPanel, { collide: false, cast: false });
    b.box([(it.w ?? 1.3) + 0.08, 0.03, (it.d ?? 0.6) + 0.08], [0, -0.005, 0], mats.steel, { collide: false, cast: false });
  },

  sign(b, it) {
    b.plane(it.w ?? 2, it.h ?? 0.4, [0, 0, 0.01], signMat(it.text, { w: 1024, h: 200, font: 'bold 110px monospace', ...(it.style || {}) }));
  },

  // ---------------------------------------------------------- TEST CHAMBER
  bed(b, it, { mats }) {
    b.box([1.0, 0.35, 2.1], [0, 0.175, 0], mats.steel);
    b.box([0.95, 0.2, 2.0], [0, 0.45, 0], mats.mattress, { collide: false });
    b.box([0.6, 0.12, 0.35], [0, 0.61, -0.75], mats.fabricWhite, { collide: false });
    b.box([0.98, 0.06, 1.2], [0, 0.575, 0.35], mats.fabricBlue, { collide: false });
    b.collider([1.0, 0.2, 2.0], [0, 0.45, 0]);
    b.box([1.0, 0.6, 0.05], [0, 0.65, -1.05], mats.steel);
  },

  chair(b, it, { mats }) {
    b.box([0.5, 0.06, 0.5], [0, 0.45, 0], mats.whitePlastic);
    b.box([0.5, 0.5, 0.05], [0, 0.73, -0.23], mats.whitePlastic, { rot: [-0.1, 0, 0] });
    for (const [x, z] of [[-0.21, -0.21], [0.21, -0.21], [-0.21, 0.21], [0.21, 0.21]]) {
      b.cyl(0.018, 0.018, 0.44, [x, 0.21, z], mats.steel, { cast: true });
    }
  },

  table(b, it, { mats }) {
    b.cyl(0.6, 0.6, 0.05, [0, 0.74, 0], mats.whitePlastic, { collide: true, seg: 28 });
    b.cyl(0.05, 0.05, 0.7, [0, 0.36, 0], mats.steel, { collide: true });
    b.cyl(0.3, 0.32, 0.04, [0, 0.02, 0], mats.steel, { collide: true });
  },

  mirror(b, it, { mats }) {
    b.box([1.0, 1.5, 0.04], [0, 0, 0.02], mats.steel, { collide: false });
    b.plane(0.92, 1.42, [0, 0, 0.041], mats.mirror);
  },

  tv(b, it, { mats }) {
    b.box([1.3, 0.78, 0.08], [0, 0, 0.04], mats.blackMetal, { collide: false });
    b.plane(1.2, 0.68, [0, 0, 0.081], new THREE.MeshBasicMaterial({ map: tex.tvTestPattern(), toneMapped: false }));
  },

  cctv(b, it, { mats }) {
    b.box([0.06, 0.2, 0.06], [0, -0.1, 0], mats.darkSteel, { collide: false });
    b.box([0.16, 0.13, 0.3], [0, -0.24, 0.08], mats.whitePlastic, { collide: false, rot: [0.4, 0, 0] });
    b.cyl(0.045, 0.045, 0.04, [0, -0.3, 0.23], mats.blackMetal, { rot: [PI / 2 + 0.4, 0, 0] });
    b.sphere(0.015, [0.05, -0.19, 0.2], mats.redGlow, { cast: false });
  },

  gasVent(b, it, { mats }) {
    b.box([0.6, 0.04, 0.6], [0, -0.02, 0], mats.darkSteel, { collide: false });
    for (let i = 0; i < 5; i++) b.box([0.5, 0.02, 0.03], [0, -0.045, -0.2 + i * 0.1], mats.steel, { collide: false, cast: false });
  },

  speaker(b, it, { mats }) {
    b.box([0.35, 0.35, 0.15], [0, 0, 0.075], mats.darkSteel, { collide: false });
    b.cyl(0.13, 0.13, 0.02, [0, 0, 0.155], mats.blackMetal, { rot: [PI / 2, 0, 0], cast: false });
  },

  floorMarker(b, it) {
    const mat = new THREE.MeshStandardMaterial({
      map: tex.floorMarker(it.letter), transparent: true, depthWrite: false, roughness: 0.9,
      polygonOffset: true, polygonOffsetFactor: -1,
    });
    b.plane(1.3, 1.3, [0, 0.004, 0], mat, { rot: [-PI / 2, 0, 0], receive: true, noRaycast: true });
  },
};
