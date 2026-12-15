// Physics world wrapper (cannon-es). Fixed-step simulation with
// render interpolation, collision groups and safe deferred removal.
import * as CANNON from 'cannon-es';

export const GROUP = {
  WORLD: 1,
  PLAYER: 2,
  PROP: 4,
  DEBRIS: 8,
  SUBJECT: 16,
};

export class PhysicsWorld {
  constructor(cfg) {
    this.cfg = cfg;
    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, cfg.gravity, 0) });
    world.broadphase = new CANNON.SAPBroadphase(world);
    world.allowSleep = true;
    world.solver.iterations = cfg.solverIterations;
    this.world = world;

    // Materials
    this.materials = {
      default: new CANNON.Material('default'),
      player: new CANNON.Material('player'),
      rubber: new CANNON.Material('rubber'),
    };
    const m = this.materials;
    world.defaultContactMaterial.friction = cfg.defaultFriction;
    world.defaultContactMaterial.restitution = cfg.defaultRestitution;
    world.addContactMaterial(new CANNON.ContactMaterial(m.default, m.default, {
      friction: cfg.defaultFriction, restitution: cfg.defaultRestitution,
    }));
    world.addContactMaterial(new CANNON.ContactMaterial(m.player, m.default, { friction: 0, restitution: 0 }));
    world.addContactMaterial(new CANNON.ContactMaterial(m.player, m.rubber, { friction: 0, restitution: 0.3 }));
    world.addContactMaterial(new CANNON.ContactMaterial(m.rubber, m.default, {
      friction: 0.6, restitution: cfg.rubberRestitution,
    }));
    world.addContactMaterial(new CANNON.ContactMaterial(m.rubber, m.rubber, {
      friction: 0.6, restitution: cfg.rubberRestitution,
    }));

    this.synced = new Map(); // body.id -> { body, object }
    this.fixedHandlers = [];
    this.deferred = [];

    world.addEventListener('preStep', () => {
      for (const h of this.fixedHandlers) h(cfg.fixedStep);
    });
  }

  onFixedStep(fn) { this.fixedHandlers.push(fn); }

  /** Run fn after the current physics step (safe place to remove bodies). */
  defer(fn) { this.deferred.push(fn); }

  addBody(body, object = null) {
    if (!body.material) body.material = this.materials.default;
    body.sleepSpeedLimit = this.cfg.sleepSpeedLimit;
    body.sleepTimeLimit = this.cfg.sleepTimeLimit;
    this.world.addBody(body);
    if (object) this.synced.set(body.id, { body, object });
    return body;
  }

  removeBody(body) {
    this.synced.delete(body.id);
    this.world.removeBody(body);
  }

  addStaticBox(halfExtents, position, quaternion, userData) {
    const body = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.STATIC,
      collisionFilterGroup: GROUP.WORLD,
      collisionFilterMask: GROUP.PLAYER | GROUP.PROP | GROUP.DEBRIS,
    });
    body.addShape(new CANNON.Box(new CANNON.Vec3(halfExtents[0], halfExtents[1], halfExtents[2])));
    body.position.set(position.x, position.y, position.z);
    if (quaternion) body.quaternion.set(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
    body.userData = userData || { surface: 'default' };
    return this.addBody(body);
  }

  addStaticCylinder(rTop, rBottom, height, position, quaternion, userData) {
    const body = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.STATIC,
      collisionFilterGroup: GROUP.WORLD,
      collisionFilterMask: GROUP.PLAYER | GROUP.PROP | GROUP.DEBRIS,
    });
    body.addShape(new CANNON.Cylinder(rTop, rBottom, height, 12));
    body.position.set(position.x, position.y, position.z);
    if (quaternion) body.quaternion.set(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
    body.userData = userData || { surface: 'default' };
    return this.addBody(body);
  }

  step(dt) {
    this.world.step(this.cfg.fixedStep, dt, this.cfg.maxSubSteps);
    if (this.deferred.length) {
      const list = this.deferred;
      this.deferred = [];
      for (const fn of list) fn();
    }
  }

  /** Copy interpolated body transforms to their render objects. */
  sync() {
    for (const { body, object } of this.synced.values()) {
      if (body.type === CANNON.Body.STATIC) continue;
      object.position.copy(body.interpolatedPosition);
      object.quaternion.copy(body.interpolatedQuaternion);
    }
  }

  raycast(from, to, mask) {
    const result = new CANNON.RaycastResult();
    this.world.raycastClosest(
      new CANNON.Vec3(from.x, from.y, from.z),
      new CANNON.Vec3(to.x, to.y, to.z),
      { collisionFilterMask: mask, skipBackfaces: true },
      result,
    );
    return result.hasHit ? result : null;
  }
}
