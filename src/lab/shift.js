// The current night: counts tasks, ticks them off and moves on to the next night.
// Progress is kept in research.shift, so it is saved with everything else.
import { nightData } from '../data/nights.data.js';

const two = (n) => String(n).padStart(2, '0');

export class Shift {
  constructor(game) {
    this.g = game;
    this.wait = 0;
    this.fresh = null; // task that was just ticked (plays the animation)
    this.el = document.createElement('div');
    this.el.className = 'tasks';
    game.hud.root.appendChild(this.el);
    this.title = game.hud.overlay.querySelector('.night');
    game.events.on('*', (data, type) => this.onEvent(type, data));
    game.research.onChange(() => this.draw());
    this.draw();
  }

  get night() { return this.g.research.shift.night; }
  get data() { return nightData(this.night); }
  count(t) { return Math.min(t.count ?? 1, this.g.research.shift.done[t.id] ?? 0); }
  isDone(t) { return this.count(t) >= (t.count ?? 1); }
  get complete() { return this.data.tasks.every((t) => this.isDone(t)); }

  onEvent(type, data) {
    for (const t of this.data.tasks) {
      if (t.on !== type || this.isDone(t) || (t.test && !t.test(data))) continue;
      const n = this.count(t) + 1;
      if (n >= (t.count ?? 1)) { this.fresh = t.id; this.g.sfx.ding(this.g.camera.position); }
      this.g.research.taskDone(t.id, n);
      this.fresh = null;
    }
  }

  update(dt) {
    if (!this.complete) { this.wait = 0; return; }
    const g = this.g;
    if (!g.input.locked || g.mode || g.screens.naming || g.tracker.t > 0) return; // let other big moments finish first
    this.wait += dt;
    if (this.wait < g.cfg.shift.endDelay) return;
    this.wait = 0;
    const old = this.night;
    g.research.nextNight();
    g.tracker.announce(`NIGHT ${old} COMPLETE`, `NIGHT ${this.night}`, 'New tasks are on the screen.');
    g.sfx.powerUp();
  }

  draw() {
    const { night, data } = this;
    const rows = data.tasks.map((t) => ({ id: t.id, done: this.isDone(t), text: t.text + (t.count > 1 ? ` (${this.count(t)}/${t.count})` : '') }));
    this.el.innerHTML = `<b>${this.complete ? `NIGHT ${night} COMPLETE` : `NIGHT ${night}`}</b>`
      + rows.map((r) => `<div class="${r.done ? 'done' : ''} ${r.id === this.fresh ? 'fresh' : ''}"><i>${r.done ? '✓' : ''}</i>${r.text}</div>`).join('');
    this.title.textContent = `NIGHT ${two(night)} · ${data.title}`;
    this.g.orderScreen.setNight({ night: two(night), title: data.title, hint: data.hint, rows, complete: this.complete });
  }
}
