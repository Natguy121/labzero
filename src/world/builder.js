// WorldBuilder: places static meshes + matching physics colliders.
// Furniture modules build in LOCAL coordinates inside a frame
// (origin on the floor, front = +Z), so each module is reusable anywhere.
import * as THREE from 'three';

const Y = new THREE.Vector3(0, 1, 0);

function worldUV(geo, w, h, d, tile) {
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, uv.getX(idx) * dims[f][0] / tile, uv.getY(idx) * dims[f][1] / tile);
    }
  }
  uv.needsUpdate = true;
}

export class WorldBuilder {
  constructor(scene, physics, mats) {
    this.scene = scene;
    this.physics = physics;
    this.mats = mats;
    this.root = new THREE.Group();
    this.root.name = 'world';
    scene.add(this.root);
    this.frames = [{ pos: new THREE.Vector3(), quat: new THREE.Quaternion() }];
    this.interactables = [];
  }

  get frame() { return this.frames[this.frames.length - 1]; }

  /** Build inside a local frame at (x,y,z) rotated rotY around Y. */
  inFrame(x, y, z, rotY, fn) {
    const parent = this.frame;
    const pos = new THREE.Vector3(x, y, z).applyQuaternion(parent.quat).add(parent.pos);
    const quat = parent.quat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Y, rotY || 0));
    this.frames.push({ pos, quat });
    try { return fn(this); } finally { this.frames.pop(); }
  }

  /** Local position/rotation -> world. rot = [rx, ry, rz] Euler. */
  toWorld(pos, rot) {
    const f = this.frame;
    const p = new THREE.Vector3(pos[0], pos[1], pos[2]).applyQuaternion(f.quat).add(f.pos);
    const q = f.quat.clone();
    if (rot) q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])));
    return { p, q };
  }

  _place(mesh, pos, opts) {
    const { p, q } = this.toWorld(pos, opts.rot);
    mesh.position.copy(p);
    mesh.quaternion.copy(q);
    mesh.castShadow = opts.cast ?? true;
    mesh.receiveShadow = opts.receive ?? true;
    if (opts.name) mesh.name = opts.name;
    if (opts.noRaycast) mesh.raycast = () => {};
    this.root.add(mesh);
    return { p, q };
  }

  box(size, pos, mat, opts = {}) {
    const [w, h, d] = size;
    const geo = new THREE.BoxGeometry(w, h, d);
    if (opts.uv) worldUV(geo, w, h, d, opts.uv);
    const mesh = new THREE.Mesh(geo, mat);
    const { p, q } = this._place(mesh, pos, opts);
    if (opts.collide !== false) {
      this.physics.addStaticBox([w / 2, h / 2, d / 2], p, q, { surface: opts.surface || 'default' });
    }
    return mesh;
  }

  cyl(rTop, rBottom, h, pos, mat, opts = {}) {
    const geo = new THREE.CylinderGeometry(rTop, rBottom, h, opts.seg || 20, 1, opts.open || false);
    const mesh = new THREE.Mesh(geo, mat);
    const { p, q } = this._place(mesh, pos, opts);
    if (opts.collide) {
      this.physics.addStaticCylinder(rTop, rBottom, h, p, q, { surface: opts.surface || 'default' });
    }
    return mesh;
  }

  sphere(r, pos, mat, opts = {}) {
    const seg = opts.seg || 16;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.75))), mat);
    this._place(mesh, pos, opts);
    return mesh;
  }

  /** Plane facing local +Z (no collider). */
  plane(w, h, pos, mat, opts = {}) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    this._place(mesh, pos, { cast: false, ...opts });
    return mesh;
  }

  mesh(geometry, pos, mat, opts = {}) {
    const mesh = new THREE.Mesh(geometry, mat);
    this._place(mesh, pos, opts);
    return mesh;
  }

  /** Invisible static collider. */
  collider(size, pos, opts = {}) {
    const { p, q } = this.toWorld(pos, opts.rot);
    return this.physics.addStaticBox([size[0] / 2, size[1] / 2, size[2] / 2], p, q, { surface: opts.surface || 'default' });
  }

  /**
   * A wall with rectangular openings.
   * axis 'x': runs along X at z = at. axis 'z': runs along Z at x = at.
   */
  wall({ axis, at, from, to, height, thickness = 0.3, openings = [], mat, uv = 2, surface }) {
    const segs = [];
    let cursor = from;
    const ops = [...openings].sort((a, b) => a.center - b.center);
    for (const op of ops) {
      const l = op.center - op.width / 2, r = op.center + op.width / 2;
      if (l > cursor) segs.push([cursor, l, 0, height]);
      segs.push([l, r, op.height, height]); // lintel
      cursor = r;
    }
    if (to > cursor) segs.push([cursor, to, 0, height]);
    for (const [a, b, y0, y1] of segs) {
      const len = b - a, h = y1 - y0, mid = (a + b) / 2, cy = (y0 + y1) / 2;
      if (len <= 0.001 || h <= 0.001) continue;
      if (axis === 'x') this.box([len, h, thickness], [mid, cy, at], mat, { uv, cast: false, surface });
      else this.box([thickness, h, len], [at, cy, mid], mat, { uv, cast: false, surface });
    }
  }

  interactable(mesh, def) {
    def.mesh = mesh;
    mesh.userData.interactable = def;
    this.interactables.push(def);
    return def;
  }
}
