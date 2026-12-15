// Keeps ingredient jars in stock: when one is used or broken, a new one shows up on its
// shelf after a while. (From Phase 7 the team buys them instead.)
import { INGREDIENTS } from '../data/ingredients.data.js';

export class Stock {
  /** homes: [{ type, pos, opts }] shelf spots where ingredient jars belong */
  constructor(game, homes) {
    this.g = game;
    this.homes = homes.map((h) => ({ ...h, t: 0 }));
  }

  update(dt) {
    const all = [...this.g.props.props.values()], count = {};
    for (const p of all) if (p.def.ingredient) count[p.def.ingredient] = (count[p.def.ingredient] || 0) + 1;
    for (const h of this.homes) {
      const busy = all.some((p) => p.object.position.distanceToSquared(h.pos) < 0.02);
      if (busy || (count[h.type] || 0) >= INGREDIENTS[h.type].count) { h.t = 0; continue; }
      h.t += dt;
      if (h.t > this.g.cfg.stock.restockTime) { h.t = 0; count[h.type] = (count[h.type] || 0) + 1; this.g.props.spawn(h.type, h.pos, h.opts, false); }
    }
  }
}
