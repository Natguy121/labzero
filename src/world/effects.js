// Breakage effects: physics shards + liquid puddles (slippery hazard).
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { GROUP } from '../core/physics.js';
import { tex } from './textures.js';

export class Effects {
  constructor({ scene, physics, cfg }) {
    this.scene = scene;
    this.physics = physics;
    this.cfg = cfg.breakables;
    this.shards = [];
    this.puddles = [];
    this.puffs = [];
    this.bits = [];
    this.shardGeo = new THREE.BoxGeometry(1, 1, 1);
    this.shardMats = new Map();
    this.puddleGeo = new THREE.CircleGeometry(1, 28);
    this.puddleTex = tex.puddleBlob();
  }

  _shardMat(color, glass) {
    const key = color + ':' + glass;
    if (!this.shardMats.has(key)) {
      this.shardMats.set(key, glass
        ? new THREE.MeshPhysicalMaterial({ color, roughness: 0.05, transparent: true, opacity: 0.55, clearcoat: 1, envMapIntensity: 2 })
        : new THREE.MeshStandardMaterial({ color, roughness: 0.3 }));
    }
    return this.shardMats.get(key);
  }

  spawnShards(pos, color, count, vel, glass = true) {
    const mat = this._shardMat(color, glass);
    for (let i = 0; i < count; i++) {
      if (this.shards.length >= this.cfg.maxShards) this._removeShard(0);
      const sx = 0.02 + Math.random() * 0.05, sz = 0.02 + Math.random() * 0.05, sy = 0.008;
      const mesh = new THREE.Mesh(this.shardGeo, mat);
      mesh.scale.set(sx, sy, sz);
      mesh.castShadow = false;
      mesh.raycast = () => {};
      const body = new CANNON.Body({
        mass: 0.02,
        collisionFilterGroup: GROUP.DEBRIS,
        collisionFilterMask: GROUP.WORLD,
        linearDamping: 0.15,
        angularDamping: 0.2,
      });
      body.addShape(new CANNON.Box(new CANNON.Vec3(sx / 2, 0.01, sz / 2)));
      body.position.set(pos.x + (Math.random() - 0.5) * 0.1, pos.y + Math.random() * 0.08, pos.z + (Math.random() - 0.5) * 0.1);
      body.velocity.set(
        vel.x * 0.35 + (Math.random() - 0.5) * 3.2,
        Math.abs(vel.y) * 0.2 + 1 + Math.random() * 2.2,
        vel.z * 0.35 + (Math.random() - 0.5) * 3.2,
      );
      body.angularVelocity.set((Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20);
      this.physics.addBody(body, mesh);
      this.scene.add(mesh);
      this.shards.push({ mesh, body, life: this.cfg.shardLifetime * (0.8 + Math.random() * 0.4), base: mesh.scale.clone() });
    }
  }

  _removeShard(i) {
    const s = this.shards[i];
    this.physics.removeBody(s.body);
    this.scene.remove(s.mesh);
    this.shards.splice(i, 1);
  }

  /** Little solid bits that fly out, fall and shrink. shape: 'cube' | 'ball' */
  burst(pos, { colors, n = 20, speed = 2.5, size = 0.03, shape = 'ball' }) {
    this.bitGeo ||= { cube: new THREE.BoxGeometry(1, 1, 1), ball: new THREE.SphereGeometry(0.6, 8, 6) };
    this.bitMat ||= new Map();
    for (let i = 0; i < n; i++) {
      const color = colors[i % colors.length];
      if (!this.bitMat.has(color)) this.bitMat.set(color, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.5 }));
      const m = new THREE.Mesh(this.bitGeo[shape], this.bitMat.get(color));
      m.position.copy(pos); m.raycast = () => {};
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.25, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      this.scene.add(m);
      this.bits.push({ m, v, t: 0, life: 0.5 + Math.random() * 0.7, s: size * (0.5 + Math.random()), spin: Math.random() * 12 });
    }
  }

  /** Small soft puffs that rise and fade. */
  steam(pos, color, n = 14) {
    this.puffGeo ||= new THREE.SphereGeometry(1, 10, 8);
    const r = () => Math.random() - 0.5;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.puffGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false }));
      m.position.set(pos.x + r() * 0.3, pos.y + r() * 0.3, pos.z + r() * 0.3);
      m.raycast = () => {};
      this.scene.add(m);
      this.puffs.push({ m, v: new THREE.Vector3(r() * 1.6, 0.4 + Math.random() * 1.2, r() * 1.6), t: 0, life: 0.7 + Math.random() * 0.8, r: 0.05 + Math.random() * 0.12 });
    }
  }

  /** Blobs of goo flying everywhere, leaving puddles. */
  gooBurst(pos, color, n = 30) {
    this.gooGeo ||= new THREE.SphereGeometry(1, 12, 9);
    const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.12 });
    for (let i = 0; i < n; i++) {
      const r = 0.025 + Math.random() * 0.06, a = Math.random() * 6.283, s = 1.5 + Math.random() * 4;
      const mesh = new THREE.Mesh(this.gooGeo, mat);
      mesh.scale.setScalar(r); mesh.castShadow = true; mesh.raycast = () => {};
      const body = new CANNON.Body({ mass: 0.05, collisionFilterGroup: GROUP.DEBRIS, collisionFilterMask: GROUP.WORLD, linearDamping: 0.1, angularDamping: 0.6 });
      body.addShape(new CANNON.Sphere(r * 0.8));
      body.position.set(pos.x + Math.cos(a) * 0.5, pos.y + 0.3, pos.z + Math.sin(a) * 0.5);
      body.velocity.set(Math.cos(a) * s, 1.5 + Math.random() * 4.5, Math.sin(a) * s);
      this.physics.addBody(body, mesh);
      this.scene.add(mesh);
      this.shards.push({ mesh, body, life: 4 + Math.random() * 4, base: mesh.scale.clone() });
    }
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785 + Math.random() * 0.5, d = 1.1 + Math.random() * 1.5;
      this.spawnPuddle({ x: pos.x + Math.cos(a) * d, y: pos.y, z: pos.z + Math.sin(a) * d }, color, 0.9 + Math.random() * 0.8);
    }
  }

  /** kind: slippery | sticky | bouncy | glitch */
  spawnPuddle(pos, color, scale = 1, kind = 'slippery') {
    const hit = this.physics.raycast(pos, { x: pos.x, y: pos.y - 8, z: pos.z }, GROUP.WORLD);
    if (!hit || hit.hitNormalWorld.y < 0.6) return;
    if (this.puddles.length >= this.cfg.maxPuddles) this._removePuddle(0);
    const mat = new THREE.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: 0.35, roughness: 0.06, metalness: 0.1,
      alphaMap: this.puddleTex, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2 - (this.puddles.length % 8), polygonOffsetUnits: -2,
    });
    const mesh = new THREE.Mesh(this.puddleGeo, mat);
    mesh.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2);
    const y = hit.hitPointWorld.y + 0.003;
    mesh.position.set(pos.x, y, pos.z);
    const radius = (0.32 + Math.random() * 0.14) * scale;
    mesh.scale.setScalar(0.05);
    mesh.receiveShadow = true;
    mesh.raycast = () => {};
    this.scene.add(mesh);
    this.puddles.push({ mesh, mat, x: pos.x, y, z: pos.z, radius, age: 0, kind });
  }

  _removePuddle(i) {
    const p = this.puddles[i];
    this.scene.remove(p.mesh);
    p.mat.dispose();
    this.puddles.splice(i, 1);
  }

  /** The puddle a point on the floor is standing in, or null. */
  puddleAt(feet) {
    for (const p of this.puddles) {
      if (Math.abs(feet.y - p.y) > 0.3) continue;
      const dx = feet.x - p.x, dz = feet.z - p.z;
      const r = p.radius * Math.min(1, p.age / this.cfg.puddleGrowTime) * 0.8;
      if (dx * dx + dz * dz < r * r) return p;
    }
    return null;
  }

  update(dt) {
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.life -= dt;
      if (s.life < 1) s.mesh.scale.copy(s.base).multiplyScalar(Math.max(0.01, s.life));
      if (s.life <= 0) this._removeShard(i);
    }
    for (const p of this.bits) {
      p.t += dt; p.v.y -= 6 * dt;
      p.m.position.addScaledVector(p.v, dt);
      if (p.m.position.y < 0.02) { p.m.position.y = 0.02; p.v.set(p.v.x * 0.6, Math.abs(p.v.y) * 0.3, p.v.z * 0.6); }
      p.m.rotation.x += p.spin * dt; p.m.rotation.y += p.spin * 0.7 * dt;
      p.m.scale.setScalar(p.s * Math.max(0.001, 1 - (p.t / p.life) ** 2));
      if (p.t >= p.life) this.scene.remove(p.m);
    }
    this.bits = this.bits.filter((p) => p.t < p.life);
    for (const p of this.puffs) {
      p.t += dt;
      const k = p.t / p.life;
      p.m.position.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - dt * 1.5);
      p.m.scale.setScalar(p.r * (0.5 + k * 2)); p.m.material.opacity = 0.5 * Math.max(0, 1 - k);
      if (k >= 1) { this.scene.remove(p.m); p.m.material.dispose(); }
    }
    this.puffs = this.puffs.filter((p) => p.t < p.life);
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const p = this.puddles[i];
      p.age += dt;
      const grow = Math.min(1, p.age / this.cfg.puddleGrowTime);
      p.mesh.scale.setScalar(p.radius * (1 - Math.pow(1 - grow, 3)));
      const left = this.cfg.puddleLifetime - p.age;
      if (left < 3) p.mat.opacity = Math.max(0, left / 3);
      if (left <= 0) this._removePuddle(i);
    }
  }

  clearAll() {
    while (this.shards.length) this._removeShard(0);
    while (this.puddles.length) this._removePuddle(0);
  }
}
