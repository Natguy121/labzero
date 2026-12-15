// Spawns grabbable physics props from data, handles impacts, sounds and breaking.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { GROUP } from '../core/physics.js';
import { PROP_TYPES } from '../data/props.data.js';
import { PROP_MODELS } from './propModels.js';

export class PropSystem {
  constructor({ scene, physics, mats, sfx, effects, cfg, events }) {
    this.events = events;
    this.scene = scene;
    this.physics = physics;
    this.mats = mats;
    this.sfx = sfx;
    this.effects = effects;
    this.cfg = cfg;
    this.types = PROP_TYPES;
    this.props = new Map();
    this.nextId = 1;
    this.spawnLog = []; // for reset
    this.onBreak = null;
    this.onSpawn = null;
  }

  spawn(typeId, pos, opts = {}, log = true) {
    const def = this.types[typeId];
    if (!def) { console.warn('Unknown prop type', typeId); return null; }
    const build = PROP_MODELS[def.model];
    const { object, shapes } = build(def, opts, this.mats);

    const body = new CANNON.Body({
      mass: def.mass,
      material: def.bouncy ? this.physics.materials.rubber : this.physics.materials.default,
      collisionFilterGroup: GROUP.PROP,
      collisionFilterMask: GROUP.WORLD | GROUP.PLAYER | GROUP.PROP | GROUP.SUBJECT,
      linearDamping: 0.02,
      angularDamping: def.angularDamping ?? 0.12,
    });
    for (const s of shapes) body.addShape(s.shape, s.offset, s.quat);
    body.position.set(pos.x, pos.y, pos.z);
    if (opts.rotY) body.quaternion.setFromEuler(0, opts.rotY, 0);

    const prop = {
      id: this.nextId++, typeId, def, opts, object, body,
      held: false, broken: false, lastSound: 0,
      color: opts.color ?? def.color ?? 0x88ffcc,
    };
    object.userData.prop = prop;
    object.position.copy(body.position);
    object.quaternion.copy(body.quaternion);
    body.userData = { prop, surface: def.surface };
    body.addEventListener('collide', (e) => this._onCollide(prop, e));

    this.physics.addBody(body, object);
    this.scene.add(object);
    this.props.set(prop.id, prop);
    if (opts.virus) prop.label = opts.virus.name;
    this.onSpawn?.(prop);
    if (log) this.spawnLog.push([typeId, { ...pos }, opts]);
    return prop;
  }

  _onCollide(prop, e) {
    if (prop.broken || prop.dock) return;
    const speed = Math.abs(e.contact.getImpactVelocityAlongNormal());
    const now = performance.now() / 1000;
    const other = e.body;
    const otherSurface = other.userData?.surface;
    const a = this.cfg.audio;

    if (speed > a.impactMinSpeed && now - prop.lastSound > a.impactCooldown) {
      prop.lastSound = now;
      const p = prop.body.position;
      this.sfx.impact(prop.def.surface, speed, p);
      if (otherSurface === 'glassWall') {
        this.sfx.glassWall(speed, p);
        // only hits from the lab side count as "someone threw that"
        if (p.z > 0 && speed > 3) this.events.emit('glassHit', { x: p.x, pos: { x: p.x, y: p.y, z: p.z }, speed });
      }
    }

    const breakSpeed = prop.def.breakSpeed ?? this.cfg.breakables.defaultBreakSpeed;
    if (prop.def.breakable && !prop.held && speed > breakSpeed) {
      prop.broken = true;
      this.physics.defer(() => this.breakProp(prop));
    }
  }

  breakProp(prop) {
    const pos = new THREE.Vector3().copy(prop.body.position);
    const vel = new THREE.Vector3().copy(prop.body.velocity);
    this.remove(prop);
    const shardColor = prop.def.surface === 'ceramic' ? 0xf2f2f2 : 0xdff4ff;
    const count = Math.round(this.cfg.breakables.shardCount * (prop.def.puddleScale ?? 1));
    this.effects.spawnShards(pos, shardColor, count, vel, prop.def.surface === 'glass');
    if (prop.def.liquid) this.effects.spawnPuddle(pos, prop.color, prop.def.puddleScale ?? 1, prop.def.spill);
    this.sfx.shatter(pos, prop.def.surface);
    if (prop.def.liquid) this.sfx.splash(pos);
    this.events.emit('jarBroken', { x: pos.x, pos, prop });
    if (this.onBreak) this.onBreak(prop);
  }

  remove(prop) {
    const d = prop.dock;
    if (d) { d.prop = null; prop.dock = null; d.onTake?.(prop); }
    this.physics.removeBody(prop.body);
    this.scene.remove(prop.object);
    prop.object.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    this.props.delete(prop.id);
  }

  /** Debug: remove everything and respawn the original layout. */
  resetAll() {
    for (const p of [...this.props.values()]) this.remove(p);
    for (const [type, pos, opts] of this.spawnLog) this.spawn(type, pos, opts, false);
  }
}
