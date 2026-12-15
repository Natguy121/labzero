// Short, silly effects when a virus gets on a player (explosions, broken vials;
// stray shots from teammates once multiplayer exists).
const EFFECTS = {
  twinCell: { text: 'You are seeing double.', set(g, k) { g.screenFx.double = k; } },
  spiderExtract: { text: 'Your legs feel... numerous. You are very fast.', set(g, k) { g.player.mods.speed = 1 + 0.75 * k; } },
  frogJelly: { text: 'Ribbit. Your knees are springs.', set(g, k) { g.player.mods.jump = 1 + 0.75 * k; } },
  webbed: { text: 'You are webbed! Wriggle free...', set(g, k) { g.player.mods.web = k > 0 ? 0.22 : 1; g.screenFx.web = k; } },
  glitchGoo: { text: 'Y0ur v!sion.exe has st0pped w0rking.', set(g, k) { g.screenFx.glitch = k; } },
};

export class PlayerEffects {
  constructor(game) { this.g = game; this.active = new Map(); }

  infect(id, time = this.g.cfg.playerEffects.duration) {
    const e = EFFECTS[id];
    if (!e) return;
    if (!this.active.has(id) && time > 2) this.g.hud.toast(e.text);
    this.active.set(id, Math.max(time, this.active.get(id) || 0));
  }

  web(time) { this.infect('webbed', time); }

  clear() { for (const id of this.active.keys()) EFFECTS[id].set(this.g, 0); this.active.clear(); }

  update(dt) {
    for (const [id, left] of this.active) {
      const t = left - dt;
      if (t <= 0) { EFFECTS[id].set(this.g, 0); this.active.delete(id); } else { EFFECTS[id].set(this.g, Math.min(1, t / 1.5)); this.active.set(id, t); }
    }
  }
}
