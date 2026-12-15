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

  spawnPuddle(pos, color, scale = 1) {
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
    this.puddles.push({ mesh, mat, x: pos.x, y, z: pos.z, radius, age: 0 });
  }

  _removePuddle(i) {
    const p = this.puddles[i];
    this.scene.remove(p.mesh);
    p.mat.dispose();
    this.puddles.splice(i, 1);
  }

  /** True if a point on the floor is inside a puddle. */
  isSlippery(feet) {
    for (const p of this.puddles) {
      if (Math.abs(feet.y - p.y) > 0.3) continue;
      const dx = feet.x - p.x, dz = feet.z - p.z;
      const r = p.radius * Math.min(1, p.age / this.cfg.puddleGrowTime) * 0.8;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }

  update(dt) {
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.life -= dt;
      if (s.life < 1) s.mesh.scale.copy(s.base).multiplyScalar(Math.max(0.01, s.life));
      if (s.life <= 0) this._removeShard(i);
    }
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
