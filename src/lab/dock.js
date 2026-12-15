// A spot that holds one physical prop in place: machine slots, trays, the injector cradle...
// Players take docked props out by simply grabbing them.
import * as CANNON from 'cannon-es';

export class Dock {
  /** pos, quat: world transform of the docked prop's centre. onTake(prop): called when it leaves. */
  constructor({ pos, quat, onTake }) {
    this.pos = pos;
    this.quat = quat;
    this.onTake = onTake;
    this.prop = null;
    this.locked = false;
  }

  put(prop) {
    if (prop.dock) prop.dock.release();
    this.prop = prop;
    prop.dock = this;
    const b = prop.body;
    b.type = CANNON.Body.KINEMATIC;
    b.collisionResponse = false;
    b.velocity.set(0, 0, 0);
    b.angularVelocity.set(0, 0, 0);
    for (const p of [b.position, b.previousPosition, b.interpolatedPosition]) p.set(this.pos.x, this.pos.y, this.pos.z);
    const q = this.quat;
    for (const r of [b.quaternion, b.previousQuaternion, b.interpolatedQuaternion]) r.set(q.x, q.y, q.z, q.w);
    b.aabbNeedsUpdate = true;
    return prop;
  }

  /** Let go of the prop (it becomes a normal physics object again). */
  release() {
    const p = this.prop;
    if (!p) return null;
    this.prop = null;
    p.dock = null;
    p.body.type = CANNON.Body.DYNAMIC;
    p.body.collisionResponse = true;
    p.body.wakeUp();
    this.onTake?.(p);
    return p;
  }
}
