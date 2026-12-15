// What the team has learned so far: scanned ingredients, discovered secondary effects,
// every virus made and what it did. The Mutation Book (Phase 7) will be built on this.
import { INGREDIENTS } from '../data/ingredients.data.js';

export class Research {
  constructor() {
    this.primary = new Set();
    this.secondary = new Set();
    this.viruses = []; // { virus, results: [] }
    this.explosions = [];
    this.mutations = new Map(); // id -> { subject, virus } first time it was seen
    this.onDiscovery = null;
    this.listeners = [];
  }

  onChange(fn) { this.listeners.push(fn); }
  _changed() { for (const fn of this.listeners) fn(); }

  scanned(id) { const isNew = !this.primary.has(id); this.primary.add(id); this._changed(); return isNew; }

  brewed(virus) { this.viruses.push({ virus, results: [] }); this._changed(); }
  mutated(id, subject, virus) {
    const isNew = !this.mutations.has(id);
    if (isNew) this.mutations.set(id, { subject: subject.name, virus });
    this._changed();
    if (isNew) this.onDiscovery?.(id);
  }

  renamed() { this._changed(); }
  exploded(ids, set) { this.explosions.push({ ids: [...ids], set: { ...set } }); this._changed(); }

  /** Injecting a virus teaches you what its ingredients really do. Returns new discoveries. */
  injected(virus, target) {
    this.viruses.find((v) => v.virus.id === virus.id)?.results.push(target);
    const found = [];
    for (const id of Object.keys(virus.power)) {
      this.primary.add(id);
      if (!this.secondary.has(id)) { this.secondary.add(id); found.push(`${INGREDIENTS[id].name}: ${INGREDIENTS[id].secondary}`); }
    }
    this._changed();
    return found;
  }
}
