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
function labelMat(text, sub) {
  const k = text + '|' + sub;
  if (!labelMats.has(k)) labelMats.set(k, new THREE.MeshStandardMaterial({ map: tex.label(text, sub), roughness: 0.7 }));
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
