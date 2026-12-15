// Grab / carry / rotate / drop / charged throw for physics props,
// plus "use" for interactables (buttons, doors, whiteboard...).
// Held objects are steered by velocity (not teleported), so they still
// collide with the world: you can knock things over while carrying.
import * as THREE from 'three';
import { GROUP } from '../core/physics.js';

const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);

export class GrabSystem {
  constructor(game) {
    this.game = game;
    this.cfg = game.cfg.grab;
    this.camera = game.camera;
    this.input = game.input;
    this.player = game.player;
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = this.cfg.reach;
    this.center = new THREE.Vector2(0, 0);
    this.hover = null; // { prop } | { interactable, hit }
    this.held = null;
    this.holdDist = this.cfg.holdDistance;
    this.relQuat = new THREE.Quaternion();
    this.rotOffset = 0;
    this.charging = false;
    this.charge = 0;
    this.activeUse = null;
    this.viewDir = new THREE.Vector3(0, 0, -1);
    this.eye = new THREE.Vector3();
    game.physics.onFixedStep((h) => this.fixedUpdate(h));
  }

  _findHover() {
    this.raycaster.setFromCamera(this.center, this.camera);
    const hits = this.raycaster.intersectObjects(this.game.scene.children, true);
    let blockedAt = Infinity;
    for (const hit of hits) {
      // decorations flush on top of an interactable (door windows, labels) don't block it
      if (hit.distance > blockedAt + 0.08) return null;
      let o = hit.object, owner = null;
      while (o) {
        if (o.userData.prop) { owner = { prop: o.userData.prop }; break; }
        if (o.userData.interactable) { owner = { interactable: o.userData.interactable }; break; }
        o = o.parent;
      }
      if (owner?.prop && owner.prop === this.held) continue; // look through what we carry
      // aim assist: small props lying right next to where you're looking
      if (!owner && !this.held && blockedAt === Infinity) {
        let best = null, bd = this.cfg.aimAssist;
        for (const p of this.game.props.props.values()) {
          const d = hit.point.distanceTo(p.object.position);
          if (d < bd) { bd = d; best = p; }
        }
        if (best) return { prop: best, hit };
      }
      if (!owner) { blockedAt = Math.min(blockedAt, hit.distance); continue; } // walls, glass etc. block the ray
      if (owner.interactable?.range && hit.distance > owner.interactable.range) return null;
      owner.hit = hit;
      return owner;
    }
    return null;
  }

  update(dt) {
    const inp = this.input, hud = this.game.hud;
    this.camera.getWorldDirection(this.viewDir);
    this.hover = this.input.locked ? this._findHover() : null;

    if (this.held && this.held.broken) this.release(false);

    if (this.held) {
      const p = this.held;
      // some machines accept what you're carrying (delivery hatch)
      // ...either the machine itself, a prop that takes other props, or whatever a docked prop sits in
      const hv = this.hover;
      let insert = null;
      for (const c of [hv?.interactable, hv?.prop, hv?.prop?.dock?.host]) {
        const text = c?.canInsert?.(this.game, p);
        if (text) { insert = { target: c, text }; break; }
      }
      if (insert && inp.hit('interact')) { insert.target.onInsert(this.game, p); }
      else if (inp.hit('interact') || inp.mouseHit(2)) { this.release(true); }
      else {
        if (inp.wheel) {
          this.holdDist = THREE.MathUtils.clamp(this.holdDist - inp.wheel * this.cfg.scrollStep,
            this.cfg.minHoldDistance, this.cfg.maxHoldDistance);
        }
        if (inp.hit('rotate')) this.rotOffset += this.cfg.rotateStep;
        if (inp.mouseHit(0)) { this.charging = true; this.charge = 0; }
        if (this.charging) {
          this.charge = Math.min(1, this.charge + dt / this.cfg.throwChargeTime);
          if (!inp.mouseDown(0)) this.throw();
        }
      }
      hud.setHeld(this.held ? p.label ?? p.def.label : null);
      hud.setCharge(this.charging ? this.charge : 0);
      hud.setHint(this.held && insert ? `[E] ${insert.text}` : this.held ? (p.hint ? p.hint + '   ' : '') + '[LMB hold] Throw   [E / RMB] Drop   [Wheel] Distance   [R] Rotate' : '');
      hud.setCrosshair(this.held ? 'holding' : 'idle');
      return;
    }

    hud.setHeld(null);
    hud.setCharge(0);

    // continuous-use interactables (whiteboard)
    const h = this.hover;
    if (this.activeUse && (!h || h.interactable !== this.activeUse || (!inp.mouseDown(0) && !inp.mouseDown(2)))) {
      this.activeUse.onRelease?.(this.game);
      this.activeUse = null;
    }

    if (h?.prop) {
      const tooHeavy = h.prop.def.mass > this.cfg.maxLiftMass;
      const name = h.prop.label ?? h.prop.def.label, dock = h.prop.dock;
      const canAim = h.prop.virus && dock?.host?.label === 'Robot Arm';
      hud.setHint(tooHeavy ? `${name} — too heavy` : `[E] ${dock ? 'Take' : 'Grab'} ${name}${canAim ? '   [Q] Take aim' : ''}`);
      if (canAim && inp.hit('altUse')) { dock.host.onUse(this.game); return; }
      hud.setCrosshair(tooHeavy ? 'blocked' : 'grab');
      if (inp.hit('interact') || inp.mouseHit(0)) {
        if (tooHeavy) {
          this.game.sfx.denied();
          hud.toast(h.prop.def.heavyHint || 'Too heavy to lift alone.');
        } else if (dock?.locked) this.game.sfx.denied();
        else this.grab(h.prop);
      }
    } else if (h?.interactable) {
      const it = h.interactable;
      hud.setHint(typeof it.hint === 'function' ? it.hint() : it.hint);
      hud.setCrosshair('use');
      if (inp.hit('interact') && it.onUse) it.onUse(this.game);
      if (it.onKey) for (const a of ['altUse']) if (inp.hit(a)) it.onKey(this.game, a);
      if (inp.mouseDown(0) && it.onPrimaryHold) { it.onPrimaryHold(this.game, h.hit); this.activeUse = it; }
      else if (inp.mouseDown(2) && it.onSecondaryHold) { it.onSecondaryHold(this.game, h.hit); this.activeUse = it; }
    } else {
      hud.setHint('');
      hud.setCrosshair('idle');
    }
  }

  grab(prop) {
    const body = prop.body;
    prop.dock?.release();
    prop.held = true;
    this.held = prop;
    this.snagTime = 0;
    this.charging = false;
    this.charge = 0;
    this.rotOffset = 0;
    body.collisionFilterMask = GROUP.WORLD | GROUP.PROP; // don't collide with the holder
    body.wakeUp();
    // keep the object's current orientation relative to the player's yaw
    _q.setFromAxisAngle(Y, this.player.yaw).invert();
    this.relQuat.copy(_q.multiply(_q2.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w)));
    // pick a hold distance close to where it was grabbed
    this.player.eyePhysics(this.eye);
    const d = this.eye.distanceTo(_v.set(body.position.x, body.position.y, body.position.z));
    this.holdDist = THREE.MathUtils.clamp(d, this.cfg.minHoldDistance, this.cfg.holdDistance);
    this.game.sfx.pickup();
    this.game.onGrab?.(prop);
  }

  release(playSound) {
    const prop = this.held;
    if (!prop) return;
    prop.held = false;
    prop.body.collisionFilterMask = GROUP.WORLD | GROUP.PLAYER | GROUP.PROP | GROUP.SUBJECT;
    this.held = null;
    this.charging = false;
    this.charge = 0;
    if (playSound) this.game.sfx.drop();
    return prop;
  }

  throw() {
    const prop = this.held;
    const power = this.charge;
    this.release(false);
    if (!prop || prop.broken) return;
    const c = this.cfg;
    const massK = 1 / Math.max(1, Math.sqrt(prop.def.mass / 1.5));
    const speed = THREE.MathUtils.lerp(c.throwMinSpeed, c.throwMaxSpeed, power) * massK;
    const pv = this.player.body.velocity;
    const d = this.viewDir;
    prop.body.velocity.set(pv.x + d.x * speed, pv.y * 0.5 + d.y * speed + 0.6, pv.z + d.z * speed);
    prop.body.angularVelocity.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
    this.game.sfx.throw(power);
  }

  fixedUpdate(h) {
    const prop = this.held;
    if (!prop) return;
    const c = this.cfg, body = prop.body;
    this.camera.getWorldDirection(this.viewDir);
    this.player.eyePhysics(this.eye);
    const tool = prop.def.tool, yaw = this.player.yaw;
    const target = _v.copy(this.viewDir).multiplyScalar(tool ? 0.6 : this.holdDist).add(this.eye);
    if (tool) { target.x += Math.cos(yaw) * 0.25; target.z -= Math.sin(yaw) * 0.25; target.y -= 0.22; }
    const dx = target.x - body.position.x, dy = target.y - body.position.y, dz = target.z - body.position.z;
    const dist = Math.hypot(dx, dy, dz);
    // only drop if it stays snagged (fast mouse flicks shouldn't drop things)
    if (dist > c.dropIfFurtherThan + this.holdDist * 0.5) {
      this.snagTime = (this.snagTime || 0) + h;
      if (this.snagTime > c.snagDropTime) { this.release(true); return; }
    } else this.snagTime = 0;

    // heavy objects lag behind
    const heavyK = prop.def.mass > c.heavyMass ? c.heavyMass / prop.def.mass : 1;
    const k = c.holdStiffness * heavyK;
    const pv = this.player.body.velocity;
    let vx = pv.x + dx * k, vy = dy * k, vz = pv.z + dz * k;
    const sp = Math.hypot(vx, vy, vz);
    if (sp > c.maxHoldSpeed) { const s = c.maxHoldSpeed / sp; vx *= s; vy *= s; vz *= s; }
    body.velocity.set(vx, vy, vz);

    // rotation: follow player yaw + user rotate offset
    if (tool) _q.copy(this.camera.quaternion).multiply(_q2.setFromAxisAngle(Y, Math.PI)); // points where you look
    else _q.setFromAxisAngle(Y, yaw + this.rotOffset).multiply(this.relQuat);
    _q2.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
    const err = _q.multiply(_q2.invert());
    if (err.w < 0) { err.x = -err.x; err.y = -err.y; err.z = -err.z; err.w = -err.w; }
    const angle = 2 * Math.acos(Math.min(1, err.w));
    const s = Math.sqrt(1 - err.w * err.w);
    if (s > 1e-4) {
      let w = angle * c.rotStiffness * heavyK;
      w = Math.min(w, c.maxAngularSpeed);
      body.angularVelocity.set(err.x / s * w, err.y / s * w, err.z / s * w);
    } else body.angularVelocity.set(0, 0, 0);
    body.wakeUp();
  }
}
