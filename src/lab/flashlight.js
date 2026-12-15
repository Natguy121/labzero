// The flashlight: a tool prop with a real beam. `shining` tells others where it points
// (the Glitch Spider freezes in it). Batteries arrive with the other tools in Phase 6.
import * as THREE from 'three';

const _f = new THREE.Vector3();

export class Flashlight {
  constructor(game) {
    this.g = game;
    this.prop = null;
    this.on = false;
    const c = game.cfg.flashlight;
    // always in the scene (intensity 0 when off) so switching it never recompiles shaders
    this.light = new THREE.SpotLight(0xfff2d6, 0, c.range, c.angle, 0.45, 1.4);
    game.scene.add(this.light, this.light.target);
    const geo = new THREE.ConeGeometry(Math.tan(c.angle) * 5, 5, 28, 1, true).translate(0, -2.5, 0).rotateX(-Math.PI / 2);
    this.cone = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xfff2d6, transparent: true, opacity: 0.035, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.cone.raycast = () => {};
    this.cone.visible = false;
    game.scene.add(this.cone);
    this.shining = null;
    this.dir = new THREE.Vector3(0, 0, -1);
  }

  attach(prop) { this.prop = prop; this.set(false, true); }

  set(on, quiet) {
    this.on = on;
    if (this.prop) { this.prop.hint = on ? '[F] Light off' : '[F] Light on'; this.prop.object.userData.setLit(on); }
    if (!quiet) this.g.sfx.button();
  }

  update(held, toggle) {
    const p = this.prop, c = this.g.cfg.flashlight;
    if (!p || !this.g.props.props.has(p.id)) { this.light.intensity = 0; this.cone.visible = false; this.shining = null; return; }
    if (toggle && held === p) this.set(!this.on);
    this.light.intensity = this.on ? c.intensity : 0;
    this.cone.visible = this.on;
    if (!this.on) { this.shining = null; return; }
    const o = p.object;
    if (held === p) this.g.camera.getWorldDirection(this.dir);
    else this.dir.set(0, 0, 1).applyQuaternion(o.quaternion);
    this.light.position.copy(o.position).addScaledVector(this.dir, 0.14);
    // the beam meets the crosshair instead of running parallel to it
    if (held === p) _f.copy(this.g.camera.position).addScaledVector(this.dir, 7); else _f.copy(this.light.position).addScaledVector(this.dir, 5);
    this.light.target.position.copy(_f);
    this.light.target.updateMatrixWorld();
    this.cone.position.copy(this.light.position);
    this.cone.lookAt(_f);
    this.shining = { pos: this.light.position, dir: _f.sub(this.light.position).normalize().clone(), range: c.range, angle: c.angle };
  }
}
