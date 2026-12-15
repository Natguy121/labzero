// Placeholder 3D models + collision shapes for each prop model key.
// Each builder returns { object: THREE.Group, shapes: [{ shape, offset? }] }.
// The group origin == physics body origin == centre of the prop.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { tex } from '../world/textures.js';

const PI = Math.PI;
const V = (x, y, z) => new CANNON.Vec3(x, y, z);

function m(geo, mat, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, cast = true } = {}) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}

const labelMats = new Map();
function labelMat(text, sub, style = 'label') {
  const k = text + '|' + sub + '|' + style;
  if (!labelMats.has(k)) labelMats.set(k, new THREE.MeshStandardMaterial({ map: tex[style](text, sub), roughness: 0.7 }));
  return labelMats.get(k);
}

export const PROP_MODELS = {
  jar(def, o, mats) {
    const r = def.radius, h = def.height, g = new THREE.Group();
    const color = o.color ?? 0x7dff4a;
    g.add(m(new THREE.CylinderGeometry(r * 0.86, r * 0.86, h * 0.66, 16), mats.liquid(color, def.glow), { y: -h / 2 + h * 0.33 + 0.008 }));
    g.add(m(new THREE.CylinderGeometry(r, r, h, 20), mats.propGlass, { cast: false }));
    g.add(m(new THREE.CylinderGeometry(r * 1.05, r * 1.05, h * 0.1, 20), mats.color(0x30353c, { metalness: 0.6, roughness: 0.35 }), { y: h / 2 - h * 0.05 + 0.003 }));
    g.add(m(new THREE.CylinderGeometry(r * 1.012, r * 1.012, h * 0.34, 20, 1, true, -0.95, 1.9),
      labelMat(o.labelText ?? 'SPECIMEN', o.sub ?? 'UNKNOWN'), { y: -h * 0.04, cast: false }));
    return { object: g, shapes: [{ shape: new CANNON.Cylinder(r, r, h, 12) }] };
  },

  // ingredient jar: something recognisable floats inside and slowly turns
  ingredient(def, o, mats) {
    const r = def.radius, h = def.height, g = new THREE.Group(), color = def.color;
    const solid = mats.color(color, { roughness: 0.3, emissive: color, emissiveIntensity: 0.55 });
    const core = new THREE.Group();
    const c = (geo, mat, t = {}) => { const x = m(geo, mat, { cast: false, ...t }); core.add(x); return x; };
    if (def.ingredient === 'twinCell') {
      for (const s of [-1, 1]) {
        c(new THREE.SphereGeometry(0.03, 16, 12), solid, { x: s * 0.021 });
        c(new THREE.SphereGeometry(0.011, 10, 8), mats.whitePlastic, { x: s * 0.021, z: 0.024 });
      }
    } else if (def.ingredient === 'spiderExtract') {
      c(new THREE.SphereGeometry(0.021, 14, 10), mats.blackMetal);
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * PI * 2;
        c(new THREE.CapsuleGeometry(0.0032, 0.036, 3, 6), mats.blackMetal, { x: Math.cos(a) * 0.034, z: Math.sin(a) * 0.034, y: 0.006, rz: -Math.cos(a), rx: Math.sin(a) });
      }
    } else if (def.ingredient === 'frogJelly') {
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4, d = 0.036 * Math.sqrt((i % 5) / 4), y = -0.04 + i * 0.0085;
        c(new THREE.SphereGeometry(0.014, 12, 8), solid, { x: Math.cos(a) * d, z: Math.sin(a) * d, y });
        c(new THREE.SphereGeometry(0.006, 8, 6), mats.blackMetal, { x: Math.cos(a) * (d + 0.01), z: Math.sin(a) * (d + 0.01), y });
      }
    } else {
      for (let i = 0; i < 13; i++) {
        const a = i * 2.1, d = 0.012 + 0.028 * ((i * 5) % 7) / 6, s = 0.009 + 0.012 * ((i * 3) % 5) / 4;
        c(new THREE.BoxGeometry(s, s, s), [solid, mats.redGlow, mats.blueGlow][i % 3], { x: Math.cos(a) * d, z: Math.sin(a) * d, y: -0.045 + i * 0.0072, ry: a });
      }
    }
    core.position.y = -h * 0.12;
    g.add(core);
    const liquid = m(new THREE.CylinderGeometry(r * 0.88, r * 0.88, h * 0.68, 20).translate(0, h * 0.34, 0), mats.clearLiquid(color), { y: -h / 2 + 0.006, cast: false });
    liquid.renderOrder = 1;
    g.add(liquid);
    const glass = m(new THREE.CylinderGeometry(r, r, h, 20), mats.propGlass, { cast: false });
    glass.renderOrder = 2;
    g.add(glass);
    g.add(m(new THREE.CylinderGeometry(r * 1.05, r * 1.05, h * 0.11, 20), mats.color(color, { metalness: 0.2, roughness: 0.4 }), { y: h / 2 - h * 0.05 + 0.003 }));
    g.add(m(new THREE.CylinderGeometry(r * 1.015, r * 1.015, h * 0.22, 20, 1, true, -1.15, 2.3), labelMat(def.label.toUpperCase(), '', 'band'), { y: h * 0.27, cast: false }));
    g.userData.drain = (k) => { liquid.scale.y = Math.max(0.01, k); core.scale.setScalar(Math.max(0.01, k)); };
    g.userData.idle = (t) => { core.rotation.y = t * 0.6; core.position.y = -h * 0.12 + Math.sin(t * 1.4 + def.mass * 9) * 0.006; };
    return { object: g, shapes: [{ shape: new CANNON.Cylinder(r, r, h, 12) }] };
  },

  vial(def, o, mats) {
    const r = def.radius, h = def.height, g = new THREE.Group(), color = o.color ?? 0xffffff;
    g.add(m(new THREE.CylinderGeometry(r * 0.82, r * 0.82, h * 0.72, 18), mats.liquid(color, 0.8)));
    g.add(m(new THREE.CylinderGeometry(r, r, h * 0.8, 20), mats.propGlass, { cast: false }));
    for (const s of [-1, 1]) g.add(m(new THREE.CylinderGeometry(r * 1.1, r * 1.1, h * 0.13, 20), mats.steel, { y: s * h * 0.435 }));
    const label = m(new THREE.CylinderGeometry(r * 1.03, r * 1.03, h * 0.36, 20, 1, true, -1.3, 2.6), labelMat(o.labelText ?? 'VIRUS', '', 'band'), { cast: false });
    g.add(label);
    g.userData.setLabel = (text) => { label.material = labelMat(text, '', 'band'); };
    return { object: g, shapes: [{ shape: new CANNON.Cylinder(r, r, h, 10) }] };
  },

  flashlight(def, o, mats) {
    const [w, h, d] = def.size, g = new THREE.Group();
    const x = (geo, mat, t) => { const q = m(geo, mat, t); g.add(q); return q; };
    x(new THREE.CylinderGeometry(0.022, 0.022, 0.17, 18), mats.yellow, { rx: PI / 2, z: -0.035 });
    x(new THREE.CylinderGeometry(0.036, 0.024, 0.07, 20), mats.blackMetal, { rx: PI / 2, z: 0.08 });
    x(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 18), mats.blackMetal, { rx: PI / 2, z: -0.125 });
    x(new THREE.BoxGeometry(0.014, 0.008, 0.03), mats.red, { y: 0.024, z: 0.0 });
    const lens = x(new THREE.CircleGeometry(0.031, 20), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d6, emissiveIntensity: 0, roughness: 0.1 }), { z: 0.1165, cast: false });
    g.userData.setLit = (on) => { lens.material.emissiveIntensity = on ? 4 : 0; };
    return { object: g, shapes: [{ shape: new CANNON.Box(V(w / 2, h / 2, d / 2)) }] };
  },

  injector(def, o, mats) {
    const [w, h, d] = def.size, g = new THREE.Group();
    const x = (geo, mat, t) => { const q = m(geo, mat, t); g.add(q); return q; };
    x(new THREE.CylinderGeometry(0.036, 0.042, 0.2, 18), mats.whitePlastic, { rz: PI / 2, y: 0.035 });
    x(new THREE.CylinderGeometry(0.013, 0.02, 0.12, 14), mats.steel, { rz: -PI / 2, x: 0.15, y: 0.035 });
    x(new THREE.SphereGeometry(0.018, 12, 10), mats.red, { x: 0.21, y: 0.035 });
    x(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 16), mats.yellow, { rz: PI / 2, x: -0.11, y: 0.035 });
    x(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 10), mats.steel, { rz: PI / 2, x: -0.15, y: 0.035 });
    x(new THREE.CylinderGeometry(0.028, 0.028, 0.014, 16), mats.steel, { rz: PI / 2, x: -0.188, y: 0.035 });
    x(new THREE.BoxGeometry(0.045, 0.12, 0.036), mats.blackMetal, { x: -0.045, y: -0.045, rz: -0.25 });
    const cup = x(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 16), mats.propGlass, { x: 0.02, y: 0.1, cast: false });
    cup.renderOrder = 2;
    const vial = x(new THREE.CylinderGeometry(0.023, 0.023, 0.08, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.8 }), { x: 0.02, y: 0.1 });
    g.userData.setVial = (color) => { vial.visible = color != null; if (color != null) { vial.material.color.set(color); vial.material.emissive.set(color); } };
    g.userData.setVial(null);
    return { object: g, shapes: [{ shape: new CANNON.Box(V(w / 2, h / 2, d / 2)) }] };
  },

  beaker(def, o, mats) {
    const r = def.radius, h = def.height, g = new THREE.Group();
    const color = o.color ?? 0x3ad6ff;
    g.add(m(new THREE.CylinderGeometry(r * 0.9, r * 0.9, h * 0.55, 14), mats.liquid(color, def.glow), { y: -h / 2 + h * 0.275 + 0.006 }));
    g.add(m(new THREE.CylinderGeometry(r * 1.04, r, h, 18, 1, true), mats.propGlass, { cast: false }));
    g.add(m(new THREE.CylinderGeometry(r, r, 0.006, 18), mats.propGlass, { y: -h / 2 + 0.003, cast: false }));
    for (let i = 1; i <= 3; i++) {
      g.add(m(new THREE.BoxGeometry(r * 0.5, 0.003, 0.002), mats.whitePlastic, { y: -h / 2 + i * h * 0.22, z: r * 1.01, cast: false }));
    }
    return { object: g, shapes: [{ shape: new CANNON.Cylinder(r, r, h, 10) }] };
  },

  flask(def, o, mats) {
    const r = def.radius, h = def.height, g = new THREE.Group();
    const color = o.color ?? 0xb6ff3a;
    const bodyH = h * 0.7;
    g.add(m(new THREE.CylinderGeometry(r * 0.45, r * 0.92, bodyH * 0.6, 16), mats.liquid(color, def.glow), { y: -h / 2 + bodyH * 0.3 + 0.006 }));
    g.add(m(new THREE.CylinderGeometry(r * 0.3, r, bodyH, 18, 1, true), mats.propGlass, { y: -h / 2 + bodyH / 2, cast: false }));
    g.add(m(new THREE.CylinderGeometry(r * 0.3, r * 0.3, h - bodyH, 12, 1, true), mats.propGlass, { y: h / 2 - (h - bodyH) / 2, cast: false }));
    return { object: g, shapes: [{ shape: new CANNON.Cylinder(r * 0.35, r, h, 10) }] };
  },

  mug(def, o, mats) {
    const r = def.radius, h = def.height, g = new THREE.Group();
    const ceramic = mats.color(o.mugColor ?? 0xf2f2f2, { roughness: 0.25 });
    g.add(m(new THREE.CylinderGeometry(r, r * 0.92, h, 18), ceramic));
    g.add(m(new THREE.CylinderGeometry(r * 0.86, r * 0.86, 0.004, 16), mats.color(0x3b2212, { roughness: 0.1 }), { y: h / 2 - 0.012, cast: false }));
    g.add(m(new THREE.TorusGeometry(r * 0.55, r * 0.14, 8, 14), ceramic, { x: r * 1.05, rz: PI / 2, ry: PI / 2 }));
    g.add(m(new THREE.CylinderGeometry(r * 1.005, r * 1.005, h * 0.4, 18, 1, true, -0.6, 1.2), labelMat('#1 BOSS', 'MUG'), { cast: false }));
    return { object: g, shapes: [{ shape: new CANNON.Cylinder(r, r, h, 10) }] };
  },

  crate(def, o, mats) {
    const [w, h, d] = def.size, g = new THREE.Group();
    g.add(m(new THREE.BoxGeometry(w, h, d), mats.cardboard));
    g.add(m(new THREE.BoxGeometry(w * 0.2, 0.004, d * 1.002), mats.tape, { y: h / 2 + 0.001, cast: false }));
    g.add(m(new THREE.PlaneGeometry(w * 0.45, h * 0.35), labelMat('FRAGILE', 'THIS SIDE UP'), { z: d / 2 + 0.002, cast: false }));
    return { object: g, shapes: [{ shape: new CANNON.Box(V(w / 2, h / 2, d / 2)) }] };
  },

  ball(def, o, mats) {
    const r = def.radius, g = new THREE.Group();
    g.add(m(new THREE.SphereGeometry(r, 24, 16), mats.color(0xd8432f, { roughness: 0.55 })));
    g.add(m(new THREE.TorusGeometry(r * 1.0, r * 0.08, 6, 28), mats.color(0xf2f2f2, { roughness: 0.55 }), { rx: PI / 2, cast: false }));
    return { object: g, shapes: [{ shape: new CANNON.Sphere(r) }] };
  },

  extinguisher(def, o, mats) {
    const r = def.radius, h = def.height, g = new THREE.Group();
    const bodyH = h * 0.8;
    g.add(m(new THREE.CylinderGeometry(r, r, bodyH, 18), mats.red, { y: -h / 2 + bodyH / 2 }));
    g.add(m(new THREE.SphereGeometry(r, 16, 8, 0, PI * 2, 0, PI / 2), mats.red, { y: -h / 2 + bodyH }));
    g.add(m(new THREE.CylinderGeometry(r * 0.3, r * 0.35, h * 0.1, 10), mats.blackMetal, { y: h / 2 - h * 0.09 }));
    g.add(m(new THREE.BoxGeometry(0.03, 0.02, 0.14), mats.blackMetal, { y: h / 2 - 0.02, z: 0.03 }));
    g.add(m(new THREE.CylinderGeometry(0.012, 0.012, bodyH * 0.8, 6), mats.blackMetal, { x: r + 0.01, y: -0.05 }));
    g.add(m(new THREE.PlaneGeometry(r * 1.2, r * 1.4), labelMat('FIRE', 'EXTINGUISHER'), { z: r + 0.002, y: -0.05, cast: false }));
    return { object: g, shapes: [{ shape: new CANNON.Cylinder(r, r, h, 10) }] };
  },

  stool(def, o, mats) {
    const h = def.height, g = new THREE.Group();
    g.add(m(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 20), mats.color(0x2b3138, { roughness: 0.6 }), { y: h / 2 - 0.025 }));
    g.add(m(new THREE.CylinderGeometry(0.025, 0.025, h - 0.08, 8), mats.steel));
    g.add(m(new THREE.CylinderGeometry(0.2, 0.22, 0.03, 20), mats.steel, { y: -h / 2 + 0.015 }));
    g.add(m(new THREE.TorusGeometry(0.13, 0.01, 6, 20), mats.steel, { y: -0.08, rx: PI / 2, cast: false }));
    return {
      object: g,
      shapes: [
        { shape: new CANNON.Cylinder(0.18, 0.18, 0.05, 10), offset: V(0, h / 2 - 0.025, 0) },
        { shape: new CANNON.Cylinder(0.03, 0.03, h - 0.08, 6) },
        { shape: new CANNON.Cylinder(0.21, 0.21, 0.03, 10), offset: V(0, -h / 2 + 0.015, 0) },
      ],
    };
  },

  clipboard(def, o, mats) {
    const [w, h, d] = def.size, g = new THREE.Group();
    g.add(m(new THREE.BoxGeometry(w, 0.012, d), mats.wood));
    g.add(m(new THREE.PlaneGeometry(w * 0.9, d * 0.82), labelMat('REPORT', 'night 1 - ok?'), { y: 0.007, z: 0.01, rx: -PI / 2, cast: false }));
    g.add(m(new THREE.BoxGeometry(w * 0.4, 0.02, 0.04), mats.steel, { y: 0.01, z: -d / 2 + 0.03 }));
    return { object: g, shapes: [{ shape: new CANNON.Box(V(w / 2, h / 2, d / 2)) }] };
  },

  wrench(def, o, mats) {
    const [w, h, d] = def.size, g = new THREE.Group();
    g.add(m(new THREE.BoxGeometry(0.035, 0.015, d * 0.78), mats.steel, { z: 0.03 }));
    g.add(m(new THREE.TorusGeometry(0.03, 0.012, 6, 12, PI * 1.4), mats.steel, { z: -d / 2 + 0.04, rx: PI / 2, rz: PI * 0.8 }));
    g.add(m(new THREE.BoxGeometry(0.04, 0.02, 0.1), mats.red, { z: d / 2 - 0.06 }));
    return { object: g, shapes: [{ shape: new CANNON.Box(V(w / 2, h / 2, d / 2)) }] };
  },

  toolbox(def, o, mats) {
    const [w, h, d] = def.size, g = new THREE.Group();
    g.add(m(new THREE.BoxGeometry(w, h, d), mats.red));
    g.add(m(new THREE.BoxGeometry(w * 1.01, 0.02, d * 1.01), mats.darkSteel, { y: h * 0.2, cast: false }));
    g.add(m(new THREE.BoxGeometry(w * 0.5, 0.025, 0.025), mats.blackMetal, { y: h / 2 + 0.05 }));
    g.add(m(new THREE.BoxGeometry(0.025, 0.05, 0.025), mats.blackMetal, { x: -w * 0.24, y: h / 2 + 0.025 }));
    g.add(m(new THREE.BoxGeometry(0.025, 0.05, 0.025), mats.blackMetal, { x: w * 0.24, y: h / 2 + 0.025 }));
    return { object: g, shapes: [{ shape: new CANNON.Box(V(w / 2, h / 2, d / 2)) }] };
  },

  cone(def, o, mats) {
    const h = def.height, g = new THREE.Group();
    g.add(m(new THREE.CylinderGeometry(0.025, 0.15, h - 0.03, 18), mats.orange, { y: 0.015 }));
    g.add(m(new THREE.CylinderGeometry(0.07, 0.1, 0.07, 18), mats.fabricWhite, { y: 0.05, cast: false }));
    g.add(m(new THREE.BoxGeometry(0.34, 0.03, 0.34), mats.blackMetal, { y: -h / 2 + 0.015 }));
    return {
      object: g,
      shapes: [
        { shape: new CANNON.Cylinder(0.03, 0.15, h - 0.03, 10), offset: V(0, 0.015, 0) },
        { shape: new CANNON.Box(V(0.17, 0.015, 0.17)), offset: V(0, -h / 2 + 0.015, 0) },
      ],
    };
  },

  duck(def, o, mats) {
    const r = def.radius, g = new THREE.Group();
    const yellow = mats.color(0xffd21f, { roughness: 0.35 });
    const body = m(new THREE.SphereGeometry(r, 18, 12), yellow); body.scale.set(1, 0.75, 1.25);
    g.add(body);
    g.add(m(new THREE.SphereGeometry(r * 0.62, 16, 12), yellow, { y: r * 0.72, z: r * 0.55 }));
    g.add(m(new THREE.BoxGeometry(r * 0.5, r * 0.15, r * 0.5), mats.orange, { y: r * 0.65, z: r * 1.1 }));
    g.add(m(new THREE.SphereGeometry(r * 0.09, 8, 6), mats.blackMetal, { x: r * 0.3, y: r * 0.85, z: r * 0.9, cast: false }));
    g.add(m(new THREE.SphereGeometry(r * 0.09, 8, 6), mats.blackMetal, { x: -r * 0.3, y: r * 0.85, z: r * 0.9, cast: false }));
    return { object: g, shapes: [{ shape: new CANNON.Sphere(r) }] };
  },

  sandwich(def, o, mats) {
    const [w, h] = def.size, g = new THREE.Group();
    const bread = mats.color(0xd9a760, { roughness: 0.9 });
    // two bread triangles with filling between
    const tri = (t, mat, y, k) => {
      const s = new THREE.Shape();
      s.moveTo(-w / 2 * k, -w / 2 * k); s.lineTo(w / 2 * k, -w / 2 * k); s.lineTo(-w / 2 * k, w / 2 * k); s.closePath();
      g.add(m(new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 }), mat, { y, rx: -PI / 2 }));
    };
    tri(0.016, bread, -h / 2 + 0.004, 1);
    tri(0.006, mats.color(0x5fae3a, { roughness: 0.8 }), -0.012, 1.08);
    tri(0.006, mats.color(0xe0564a, { roughness: 0.6 }), -0.002, 0.98);
    tri(0.005, mats.color(0xffcf3a, { roughness: 0.6 }), 0.008, 1.05);
    tri(0.016, bread, 0.018, 1);
    return { object: g, shapes: [{ shape: new CANNON.Box(V(w / 2, h / 2, w / 2)) }] };
  },

  donut(def, o, mats) {
    const r = def.radius, g = new THREE.Group();
    g.add(m(new THREE.TorusGeometry(r * 0.62, r * 0.36, 14, 28), mats.color(0xc98a45, { roughness: 0.8 }), { rx: PI / 2 }));
    const ice = m(new THREE.TorusGeometry(r * 0.62, r * 0.37, 14, 28), mats.color(0xff7fb8, { roughness: 0.25 }), { rx: PI / 2, y: 0.007 });
    ice.scale.z = 0.85; g.add(ice);
    const cols = [0xffffff, 0xffe14a, 0x5fd0ff, 0x8aff7a];
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, d = r * (0.5 + 0.25 * ((i * 7) % 5) / 4);
      g.add(m(new THREE.CapsuleGeometry(0.0022, 0.008, 3, 6), mats.color(cols[i % 4]), { x: Math.cos(a) * d, z: Math.sin(a) * d, y: r * 0.37 + 0.003, rz: PI / 2, ry: i * 1.7, cast: false }));
    }
    return { object: g, shapes: [{ shape: new CANNON.Cylinder(r, r, def.height, 12) }] };
  },

  banana(def, o, mats) {
    const [w, h, d] = def.size, g = new THREE.Group();
    const peel = mats.color(0xffd93b, { roughness: 0.55 }), tip = mats.color(0x5a4420, { roughness: 0.8 });
    const R = 0.11, arc = 1.75;
    g.add(m(new THREE.TorusGeometry(R, 0.021, 10, 22, arc), peel, { rx: PI / 2, rz: -PI / 2 - arc / 2 + PI, z: R * 0.8 }));
    for (const k of [-1, 1]) {
      const a = k * arc / 2;
      g.add(m(new THREE.SphereGeometry(0.0205, 10, 8), k > 0 ? tip : peel, { x: Math.sin(a) * R, z: R * 0.8 - Math.cos(a) * R }));
    }
    return { object: g, shapes: [{ shape: new CANNON.Box(V(w / 2, h / 2, d / 2)) }] };
  },

  broccoli(def, o, mats) {
    const h = def.height, g = new THREE.Group();
    g.add(m(new THREE.CylinderGeometry(0.017, 0.022, h * 0.6, 10), mats.color(0xa7cf7a, { roughness: 0.8 }), { y: -h * 0.2 }));
    const top = mats.color(0x3f8f35, { roughness: 1 });
    for (const [x, y, z, r] of [[0, 0.05, 0, 0.038], [0.034, 0.03, 0.01, 0.03], [-0.032, 0.032, 0.012, 0.03], [0.004, 0.03, -0.034, 0.03], [0.0, 0.028, 0.036, 0.028]]) {
      g.add(m(new THREE.IcosahedronGeometry(r, 1), top, { x, y, z }));
    }
    return { object: g, shapes: [{ shape: new CANNON.Cylinder(def.radius, 0.025, h, 10) }] };
  },

  gasTank(def, o, mats) {
    const r = def.radius, h = def.height, g = new THREE.Group();
    g.add(m(new THREE.CylinderGeometry(r, r, h - r, 20), mats.yellow, { y: -r / 2 }));
    g.add(m(new THREE.SphereGeometry(r, 20, 10, 0, PI * 2, 0, PI / 2), mats.yellow, { y: h / 2 - r }));
    g.add(m(new THREE.CylinderGeometry(r * 1.01, r * 1.01, 0.18, 20, 1, true), mats.hazard, { y: 0.1, cast: false }));
    g.add(m(new THREE.CylinderGeometry(0.04, 0.05, 0.12, 10), mats.steel, { y: h / 2 + 0.04 }));
    g.add(m(new THREE.TorusGeometry(0.06, 0.012, 6, 14), mats.steel, { y: h / 2 + 0.1, rx: PI / 2 }));
    return { object: g, shapes: [{ shape: new CANNON.Cylinder(r, r, h, 12) }] };
  },
};
