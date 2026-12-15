// The virus as a small animated creature. Its shape hints at what it does:
// each ingredient contributes a recognisable feature, scaled by its strength.
// Used under the microscope and floating in the Virus Machine's tank.
import * as THREE from 'three';
import { INGREDIENTS } from '../data/ingredients.data.js';

function rng(seed) {
  let s = seed || 1;
  return () => { s = (s * 16807) % 2147483647; return (s & 0xfffff) / 0xfffff; };
}

/** @param v a virus, or { power: {id: 1}, color, speed, seed } for a raw ingredient sample */
export function buildCreature(v) {
  const root = new THREE.Group(), core = new THREE.Group();
  root.add(core);
  const rnd = rng(v.seed + 7), anim = [];
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.35, emissive: color, emissiveIntensity: 0.25, ...o });
  const add = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.raycast = () => {}; parent.add(o); return o; };
  const body = mat(v.color), white = mat(0xffffff, { emissiveIntensity: 0.1, roughness: 0.15 }), black = mat(0x101015, { emissiveIntensity: 0, roughness: 0.1 });
  const P = v.power, speed = v.speed ?? 1, size = 0.8 + 0.25 * ((v.settings?.dose ?? 1));

  // lumpy wobbling cell body
  const blob = (parent, r, x = 0) => {
    const geo = new THREE.SphereGeometry(r, 44, 30), base = geo.attributes.position.clone(), a = rnd() * 9, b = rnd() * 9;
    const o = add(parent, geo, body, x);
    anim.push((t) => {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const X = base.getX(i), Y = base.getY(i), Z = base.getZ(i);
        const k = 1 + 0.07 * Math.sin(X / r * 3 + t * 2.2 * speed + a) + 0.06 * Math.sin(Y / r * 4 - t * 1.7 * speed + b);
        p.setXYZ(i, X * k, Y * k, Z * k);
      }
      p.needsUpdate = true;
      geo.computeVertexNormals();
    });
    return o;
  };
  const eye = (parent, x, y, z, r) => {
    const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
    add(g, new THREE.SphereGeometry(r, 18, 14), white);
    const pu = add(g, new THREE.SphereGeometry(r * 0.5, 14, 10), black, 0, 0, r * 0.7);
    const ph = rnd() * 6;
    anim.push((t) => {
      pu.position.x = Math.sin(t * 0.9 * speed + ph) * r * 0.25;
      g.scale.y = (t * 0.6 + ph) % 2.4 < 0.1 ? 0.1 : 1;
    });
    return g;
  };

  const twin = P.twinCell || 0, spider = P.spiderExtract || 0, frog = P.frogJelly || 0, glitch = P.glitchGoo || 0;
  const centers = twin ? [-0.42, 0.42] : [0];
  for (const [i, x] of centers.entries()) {
    const part = new THREE.Group();
    core.add(part);
    const r = twin ? 0.52 : 0.68;
    blob(part, r, x);
    if (twin) anim.push((t) => { part.rotation.z = Math.sin(t * 1.4 * speed + i * Math.PI) * 0.16; });
    const er = r * (frog ? 0.3 : 0.2), ey = frog ? r * 0.82 : r * 0.28;
    if (spider > 0.3 && !frog) for (const [ex, yy, k] of [[-0.3, 0.3, 1], [0.3, 0.3, 1], [-0.12, 0.52, 0.6], [0.12, 0.52, 0.6], [-0.5, 0.5, 0.5], [0.5, 0.5, 0.5]]) eye(part, x + ex * r, yy * r, r * 0.86, er * k * 0.8);
    else for (const s of [-1, 1]) eye(part, x + s * r * 0.4, ey, r * (frog ? 0.5 : 0.88), er);
    const mouth = add(part, new THREE.TorusGeometry(r * (frog ? 0.42 : 0.2), 0.026, 8, 20, Math.PI), black, x, -r * 0.12, r * 1.04);
    mouth.rotation.z = Math.PI;
  }
  if (twin) add(core, new THREE.SphereGeometry(0.2, 16, 12), body);

  if (spider) {
    const legMat = mat(INGREDIENTS.spiderExtract.color, { emissiveIntensity: 0.15 });
    for (let i = 0; i < 8; i++) {
      const s = i < 4 ? 1 : -1, a = -0.75 + (i % 4) * 0.5, L = 0.42 + 0.2 * spider;
      const hip = new THREE.Group();
      hip.position.set(s * (twin ? 0.82 : 0.55), a * 0.35, -0.05);
      hip.rotation.z = s * (a * 0.9 + 0.5) ; core.add(hip);
      const up = add(hip, new THREE.CapsuleGeometry(0.035, L, 4, 8), legMat, s * L / 2, 0, 0); up.rotation.z = Math.PI / 2;
      const knee = new THREE.Group(); knee.position.x = s * L; hip.add(knee);
      const lo = add(knee, new THREE.CapsuleGeometry(0.024, L * 1.1, 4, 8), legMat, s * L * 0.5, -L * 0.28, 0); lo.rotation.z = Math.PI / 2 - s * 0.55;
      knee.rotation.z = -s * 0.7;
      const base = hip.rotation.z, ph = i * 1.9;
      anim.push((t) => { hip.rotation.z = base + Math.sin(t * 7 * speed + ph) * 0.2; hip.rotation.y = Math.cos(t * 7 * speed + ph) * 0.3; });
    }
  }
  if (frog) {
    const fm = mat(INGREDIENTS.frogJelly.color);
    for (const s of [-1, 1]) {
      const leg = new THREE.Group(); leg.position.set(s * 0.62, -0.42, 0); core.add(leg);
      const th = add(leg, new THREE.SphereGeometry(0.24, 16, 12), fm); th.scale.set(1, 0.75, 1.25);
      for (let k = -1; k <= 1; k++) { const toe = add(leg, new THREE.SphereGeometry(0.085, 10, 8), fm, k * 0.12, -0.2, 0.3); toe.scale.set(0.7, 0.4, 1.6); }
    }
    const sac = add(core, new THREE.SphereGeometry(0.26, 18, 14), mat(0xd8ffb0), 0, -0.4, 0.42);
    anim.push((t) => {
      const h = (t * 0.55 * speed) % 1, up = h < 0.4 ? Math.sin(h / 0.4 * Math.PI) : 0;
      core.position.y = up * 0.45 * Math.min(1.2, frog); core.scale.y = 1 - (h > 0.85 ? (h - 0.85) * 1.6 : 0);
      sac.scale.setScalar(0.7 + 0.45 * Math.max(0, Math.sin(t * 2.6)));
    });
  }
  if (glitch) {
    const cubes = [], n = Math.round(12 + glitch * 14);
    const cols = [INGREDIENTS.glitchGoo.color, 0xff2a5a, 0x2a6bff, v.color];
    for (let i = 0; i < n; i++) {
      const s = 0.05 + rnd() * 0.1;
      const c = add(core, new THREE.BoxGeometry(s, s, s), mat(cols[i % 4], { emissiveIntensity: 0.7 }));
      cubes.push({ c, a: rnd() * 6.3, b: rnd() * 3 - 1.5, r: 0.72 + rnd() * 0.4 });
    }
    anim.push((t) => {
      const q = Math.floor(t * 9) / 9; // stepped time: the creature drops frames
      for (const { c, a, b, r } of cubes) {
        c.position.set(Math.cos(a + q * 0.8) * r, Math.sin(b + Math.sin(q * 1.3 + a) * 0.4) * r * 0.8, Math.sin(a + q * 0.8) * r);
        c.visible = Math.sin(q * 31 + a * 17) > -0.5;
      }
      core.position.x = Math.sin(q * 47) > 0.8 ? 0.14 * Math.sin(q * 90) : 0;
    });
  }
  if (v.settings?.temp === 0) for (let i = 0; i < 9; i++) { // frosty spikes
    const a = rnd() * 6.3, b = rnd() * 2 - 1, c = Math.sqrt(1 - b * b), d = new THREE.Vector3(Math.cos(a) * c, b, Math.sin(a) * c * 0.8 - 0.1);
    const s = add(core, new THREE.ConeGeometry(0.05, 0.24, 6), mat(0xcdf3ff, { roughness: 0.1 }));
    s.position.copy(d).multiplyScalar(twin ? 0.62 : 0.72); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  }

  root.scale.setScalar(size);
  root.userData.update = (t) => { for (const f of anim) f(t); core.rotation.y = Math.sin(t * 0.5 * speed) * 0.45; };
  root.userData.dispose = () => root.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  root.userData.update(0);
  return root;
}
