// First-person controller: capsule physics body (3 stacked spheres),
// fixed-step movement with acceleration, jump buffering, coyote time,
// crouch, sprint, head bob, footsteps and slippery puddles.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { GROUP } from '../core/physics.js';

export class PlayerController {
  constructor({ physics, camera, input, cfg, sfx, effects }) {
    this.cfg = cfg.player;
    this.physics = physics;
    this.camera = camera;
    this.input = input;
    this.sfx = sfx;
    this.effects = effects;
    const c = this.cfg, r = c.radius;

    const body = new CANNON.Body({
      mass: c.mass,
      fixedRotation: true,
      material: physics.materials.player,
      linearDamping: 0,
      allowSleep: false,
      collisionFilterGroup: GROUP.PLAYER,
      collisionFilterMask: GROUP.WORLD | GROUP.PROP,
    });
    const top = c.height - 2 * r;
    body.addShape(new CANNON.Sphere(r), new CANNON.Vec3(0, 0, 0));
    body.addShape(new CANNON.Sphere(r), new CANNON.Vec3(0, top / 2, 0));
    body.addShape(new CANNON.Sphere(r), new CANNON.Vec3(0, top, 0));
    body.position.set(c.spawn.x, r + 0.02, c.spawn.z);
    body.updateMassProperties();
    physics.addBody(body);
    this.body = body;

    this.yaw = c.spawn.yaw;
    this.pitch = 0;
    this.grounded = false;
    this.slippery = false;
    this.lastGrounded = 0;
    this.jumpBuffer = 0;
    this.eyeHeight = c.eyeHeight;
    this.bobPhase = 0;
    this.stepDist = 0;
    this.prevVy = 0;
    this.time = 0;
    this.enabled = true;
    this.shakeK = 0;
    this.mods = { speed: 1, jump: 1, web: 1 }; // temporary virus effects
    this.knockT = 0;
    this.puddle = null;

    this._fwd = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._wish = new THREE.Vector3();
    physics.onFixedStep((h) => this.fixedUpdate(h));
  }

  /** Feet position (physics, not interpolated). */
  feet() {
    const p = this.body.position;
    return { x: p.x, y: p.y - this.cfg.radius, z: p.z };
  }

  /** Eye position in physics space (no head bob). */
  eyePhysics(out) {
    const p = this.body.position;
    return out.set(p.x, p.y - this.cfg.radius + this.eyeHeight, p.z);
  }

  /** Camera shake, 0..1. */
  shake(k) { this.shakeK = Math.min(1.2, Math.max(this.shakeK, k)); }

  /** Shove the player (explosions). */
  knock(x, y, z) {
    const v = this.body.velocity;
    v.set(v.x + x, Math.max(v.y, y), v.z + z);
    this.knockT = 0.6;
  }

  fixedUpdate(h) {
    const c = this.cfg, body = this.body, v = body.velocity;
    this.time += h;

    // ground check
    const p = body.position;
    const hit = this.physics.raycast(p, { x: p.x, y: p.y - c.radius - 0.12, z: p.z }, GROUP.WORLD | GROUP.PROP);
    const wasGrounded = this.grounded;
    this.grounded = !!hit && hit.hitNormalWorld.y > 0.6 && v.y < 2.5;
    if (this.grounded) this.lastGrounded = this.time;
    if (this.grounded && !wasGrounded && this.prevVy < -3) this.sfx.land(Math.min(1, -this.prevVy / 9));
    this.prevVy = v.y;

    this.puddle = this.grounded ? this.effects.puddleAt(this.feet()) : null;
    const spill = this.puddle?.kind;
    this.slippery = spill === 'slippery';

    // wish direction
    const inp = this.input;
    let fx = 0, fz = 0;
    if (this.enabled) {
      if (inp.down('forward')) fz -= 1;
      if (inp.down('back')) fz += 1;
      if (inp.down('left')) fx -= 1;
      if (inp.down('right')) fx += 1;
      fx += inp.stick.x; fz += inp.stick.y;
    }
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    let wx = fx * cos + fz * sin;
    let wz = -fx * sin + fz * cos;
    const len = Math.hypot(wx, wz);
    if (len > 1) { wx /= len; wz /= len; }

    const crouch = this.enabled && inp.down('crouch');
    const sprint = this.enabled && (inp.down('sprint') || inp.stick.run) && !crouch && fz < 0;
    const speed = (crouch ? c.crouchSpeed : sprint ? c.sprintSpeed : c.walkSpeed) * this.mods.speed * this.mods.web * (spill === 'sticky' ? 0.3 : 1);
    let accel = this.grounded ? c.groundAccel : c.airAccel;
    if (this.slippery) accel = c.slipperyAccel;
    this.knockT = Math.max(0, this.knockT - h);
    if (this.knockT > 0) accel = 1.2;
    if (spill === 'bouncy' && v.y < 0.5) { v.y = 5.2; this.grounded = false; this.sfx.boing(this.feet()); }
    const k = Math.min(1, accel * h);
    v.x += (wx * speed - v.x) * k;
    v.z += (wz * speed - v.z) * k;

    // jump (buffered + coyote time)
    if (this.jumpBuffer > 0) {
      this.jumpBuffer -= h;
      if (this.time - this.lastGrounded <= c.coyoteTime && !crouch) {
        v.y = c.jumpVelocity * this.mods.jump * (spill === 'sticky' ? 0.5 : 1);
        this.jumpBuffer = 0;
        this.lastGrounded = -1;
        this.grounded = false;
        this.sfx.jump();
      }
    }

    // footsteps
    if (this.grounded) {
      this.stepDist += Math.hypot(v.x, v.z) * h;
      if (this.stepDist > c.footstepDistance * (sprint ? 1.25 : 1)) {
        this.stepDist = 0;
        this.sfx.footstep(this.slippery);
      }
    }
  }

  update(dt) {
    const c = this.cfg, inp = this.input;
    if (this.enabled) {
      this.yaw -= inp.mouseDX * c.mouseSensitivity;
      this.pitch -= inp.mouseDY * c.mouseSensitivity;
      this.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, this.pitch));
      if (inp.hit('jump')) this.jumpBuffer = c.jumpBuffer;
    }

    const crouch = this.enabled && inp.down('crouch');
    const targetEye = crouch ? c.crouchEyeHeight : c.eyeHeight;
    this.eyeHeight += (targetEye - this.eyeHeight) * Math.min(1, dt * 12);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  /** Call after the physics step: puts the camera at the interpolated body position. */
  placeCamera(dt) {
    const c = this.cfg;
    const v = this.body.velocity;
    const hs = Math.hypot(v.x, v.z);
    if (this.grounded && hs > 0.3) this.bobPhase += dt * c.headBobSpeed * (hs / c.walkSpeed);
    else this.bobPhase *= 0.9;
    const bob = Math.sin(this.bobPhase) * c.headBobAmount * Math.min(1, hs / c.walkSpeed);

    const ip = this.body.interpolatedPosition;
    this.camera.position.set(ip.x, ip.y - c.radius + this.eyeHeight + bob, ip.z);

    if (this.shakeK > 0.002) {
      const k = this.shakeK ** 1.3, r = () => Math.random() - 0.5;
      this.camera.position.x += r() * 0.09 * k; this.camera.position.y += r() * 0.09 * k;
      this.camera.rotation.z += r() * 0.05 * k; this.camera.rotation.x += r() * 0.03 * k;
      this.shakeK *= Math.exp(-dt * 4.5);
    }

    // safety: fell out of the world
    if (this.body.position.y < -10) this.respawn();
  }

  respawn() {
    const c = this.cfg;
    this.body.position.set(c.spawn.x, c.radius + 0.05, c.spawn.z);
    this.body.velocity.set(0, 0, 0);
    this.yaw = c.spawn.yaw; this.pitch = 0;
  }
}
