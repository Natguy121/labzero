// Grid pathfinding (A* + line-of-sight smoothing) for the test chamber floor.

// Floor footprint of each furniture type that blocks walking.
const FOOTPRINTS = {
  bed: { hx: 0.5, hz: 1.08 },
  chair: { hx: 0.27, hz: 0.27 },
  table: { hx: 0.55, hz: 0.55 },
};

export function chamberObstacles(layout) {
  return layout.furniture
    .filter((f) => f.z < 0 && FOOTPRINTS[f.type])
    .map((f) => ({ x: f.x, z: f.z, ...FOOTPRINTS[f.type] }));
}

export class NavGrid {
  constructor({ bounds, obstacles, cell, inflate }) {
    this.b = bounds;
    this.cell = cell;
    this.w = Math.floor((bounds.x1 - bounds.x0) / cell) + 1;
    this.h = Math.floor((bounds.z1 - bounds.z0) / cell) + 1;
    this.blocked = new Uint8Array(this.w * this.h);
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const p = this.point(i, j);
      if (obstacles.some((o) => Math.abs(p.x - o.x) < o.hx + inflate && Math.abs(p.z - o.z) < o.hz + inflate)) {
        this.blocked[j * this.w + i] = 1;
      }
    }
  }

  point(i, j) { return { x: this.b.x0 + i * this.cell, z: this.b.z0 + j * this.cell }; }

  _ij(x, z) {
    const c = (v, n) => Math.max(0, Math.min(n - 1, Math.round(v)));
    return [c((x - this.b.x0) / this.cell, this.w), c((z - this.b.z0) / this.cell, this.h)];
  }

  isFree(x, z) {
    if (x < this.b.x0 || x > this.b.x1 || z < this.b.z0 || z > this.b.z1) return false;
    const [i, j] = this._ij(x, z);
    return !this.blocked[j * this.w + i];
  }

  /** Closest walkable point to (x, z). */
  nearestFree(x, z) {
    const [ci, cj] = this._ij(x, z);
    let best = null, bd = Infinity;
    for (let r = 0; r < Math.max(this.w, this.h) && !best; r++) {
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
        if (i < 0 || j < 0 || i >= this.w || j >= this.h || this.blocked[j * this.w + i]) continue;
        const p = this.point(i, j), d = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (d < bd) { bd = d; best = p; }
      }
    }
    return best;
  }

  randomFree() {
    for (;;) {
      const i = Math.floor(Math.random() * this.w), j = Math.floor(Math.random() * this.h);
      if (!this.blocked[j * this.w + i]) return this.point(i, j);
    }
  }

  clearLine(a, b) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (this.cell * 0.15));
    for (let k = 1; k < n; k++) {
      const t = k / n;
      if (!this.isFree(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
    }
    return true;
  }

  /** Returns waypoints from a to (the closest walkable point to) b. */
  findPath(ax, az, bx, bz) {
    const start = this.nearestFree(ax, az);
    const goal = this.isFree(bx, bz) ? { x: bx, z: bz } : this.nearestFree(bx, bz);
    if (this.clearLine(start, goal)) return [goal];

    const [si, sj] = this._ij(start.x, start.z), [gi, gj] = this._ij(goal.x, goal.z);
    const W = this.w, s = sj * W + si, g = gj * W + gi;
    const cost = new Float32Array(W * this.h).fill(Infinity), from = new Int32Array(W * this.h).fill(-1);
    const open = [[0, s]];
    cost[s] = 0;
    while (open.length) {
      let m = 0;
      for (let k = 1; k < open.length; k++) if (open[k][0] < open[m][0]) m = k;
      const cur = open.splice(m, 1)[0][1];
      if (cur === g) break;
      const ci = cur % W, cj = (cur / W) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= W || j >= this.h || this.blocked[j * W + i]) continue;
        if (di && dj && (this.blocked[cj * W + i] || this.blocked[j * W + ci])) continue; // no corner cutting
        const n = j * W + i, c = cost[cur] + (di && dj ? 1.414 : 1);
        if (c < cost[n]) {
          cost[n] = c; from[n] = cur;
          open.push([c + Math.hypot(gi - i, gj - j), n]);
        }
      }
    }
    if (from[g] < 0) return null;
    const pts = [goal];
    for (let n = from[g]; n >= 0 && n !== s; n = from[n]) pts.push(this.point(n % W, (n / W) | 0));
    pts.reverse();

    // pull the string tight
    const out = [];
    let at = start, k = 0;
    while (k < pts.length) {
      let far = k;
      while (far + 1 < pts.length && this.clearLine(at, pts[far + 1])) far++;
      out.push(pts[far]);
      at = pts[far];
      k = far + 1;
    }
    return out;
  }
}
