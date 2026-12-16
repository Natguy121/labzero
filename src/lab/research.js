// What the team has learned so far: scanned ingredients, discovered secondary effects,
// every virus made and what it did. The Mutation Book (Phase 7) will be built on this.
import { INGREDIENTS, SETTINGS } from '../data/ingredients.data.js';
import { MUTATIONS } from '../data/mutations.data.js';
import { nightData } from '../data/nights.data.js';

const KEEP = 40; // viruses and explosions remembered in a save
const list = (x) => (Array.isArray(x) ? x : []);
const known = (id) => typeof id === 'string' && Object.hasOwn(INGREDIENTS, id);
// virus ids restart every session, so saved viruses are recognised by what they are made of
const keyOf = (v) => `${v.seed}|${v.ingredients.join('+')}|${v.stability}`;

/** A saved virus, or null if it doesn't fit this version of the game. */
function readVirus(v) {
  const num = (x, d) => (Number.isFinite(x) ? x : d);
  if (!v || !list(v.ingredients).length || !v.ingredients.every(known) || !v.settings) return null;
  if (!['temp', 'spin', 'dose'].every((k) => SETTINGS[k].options[v.settings[k]] !== undefined)) return null;
  return { name: String(v.name).slice(0, 20), ingredients: v.ingredients.slice(0, 4), settings: v.settings, color: num(v.color, 0xffffff), stability: num(v.stability, 50), seed: num(v.seed, 0) };
}

export class Research {
  constructor() {
    this.primary = new Set();
    this.secondary = new Set();
    this.viruses = []; // { virus, results: [] }
    this.explosions = [];
    this.mutations = new Map(); // id -> { subject, virus } first time it was seen
    this.shift = { night: 1, done: {} }; // tonight's tasks: id -> times done (lab/shift.js)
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

  taskDone(id, count) { this.shift.done[id] = count; this._changed(); }
  nextNight() { this.shift = { night: this.shift.night + 1, done: {} }; this._changed(); }

  // ---------- saving (accounts and guests)
  toJSON() {
    return {
      version: 1,
      primary: [...this.primary],
      secondary: [...this.secondary],
      mutations: [...this.mutations].map(([id, m]) => ({ id, subject: m.subject, virus: m.virus.name })),
      viruses: this.viruses.slice(-KEEP).map(({ virus, results }) => ({ virus: readVirus(virus), results: results.slice(-8) })).filter((v) => v.virus),
      explosions: this.explosions.slice(-KEEP),
      shift: { night: this.shift.night, done: { ...this.shift.done } },
    };
  }

  /** Replace everything with a save (null = start from nothing). */
  load(save) {
    this.primary.clear(); this.secondary.clear(); this.mutations.clear();
    this.viruses = []; this.explosions = []; this.shift = { night: 1, done: {} };
    this.merge(save);
  }

  /** Add a save to what is already known: nothing discovered on either side is lost. */
  merge(save) {
    const s = save && typeof save === 'object' ? save : {};
    for (const id of list(s.primary)) if (known(id)) this.primary.add(id);
    for (const id of list(s.secondary)) if (known(id)) this.secondary.add(id);
    for (const m of list(s.mutations)) {
      if (m && Object.hasOwn(MUTATIONS, m.id) && !this.mutations.has(m.id)) this.mutations.set(m.id, { subject: String(m.subject), virus: { name: String(m.virus) } });
    }
    const here = new Map(this.viruses.map((v) => [keyOf(v.virus), v]));
    const older = [];
    for (const e of list(s.viruses)) {
      const virus = readVirus(e?.virus);
      if (!virus) continue;
      const results = list(e.results).map(String), mine = here.get(keyOf(virus));
      if (mine) { if (results.length > mine.results.length) mine.results = results; } else older.push({ virus: { ...virus, id: `saved-${keyOf(virus)}`, power: {}, side: [] }, results });
    }
    this.viruses = [...older, ...this.viruses];
    const night = s.shift?.night;
    if (Number.isInteger(night) && night >= this.shift.night && night < 1e4) { // the furthest night wins
      if (night > this.shift.night) this.shift = { night, done: {} };
      for (const t of nightData(night).tasks) {
        const n = s.shift.done?.[t.id];
        if (Number.isInteger(n) && n > (this.shift.done[t.id] ?? 0)) this.shift.done[t.id] = n;
      }
    }
    const booms = list(s.explosions);
    if (booms.length > this.explosions.length) this.explosions = booms.slice(-KEEP);
    this._changed();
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
