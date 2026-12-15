// Touch controls for phones and tablets. Left thumb: move. Right side: drag to look.
// The action buttons are built from the same "[E] Grab" hints the desktop version shows,
// so anything new that has a hint automatically gets a button.
const div = (cls, parent) => { const e = document.createElement('div'); e.className = cls; parent.appendChild(e); return e; };

// hint token -> button(s)
const ACTIONS = {
  E: [{ id: 'e', key: 'KeyE' }],
  Q: [{ id: 'q', key: 'KeyQ' }],
  F: [{ id: 'f', key: 'KeyF' }],
  R: [{ id: 'r', key: 'KeyR' }],
  LMB: [{ id: 'lmb', button: 0 }],
  RMB: [{ id: 'rmb', button: 2 }],
  'RMB toggle': [{ id: 'rmb', button: 2, toggle: true }],
  Wheel: [{ id: 'near', wheel: 1, label: 'Closer' }, { id: 'far', wheel: -1, label: 'Farther' }],
};
const ALIAS = { 'E / RMB': 'E', 'LMB hold': 'LMB' };

/** "[E] Grab Duck   [Q] Aim" -> { text, actions }. text = whatever isn't a button. */
export function parseHint(hint) {
  const actions = [], text = [hint.split('[')[0].trim()];
  for (const [, token, rest] of hint.matchAll(/\[([^\]]+)\]\s*([^[]*)/g)) {
    const [label, ...extra] = rest.trim().split(/\s{3,}/);
    text.push(...extra);
    for (const a of ACTIONS[ALIAS[token] ?? token] ?? []) actions.push({ ...a, label: a.label ?? label });
  }
  return { text: text.filter(Boolean).join(' '), actions };
}

export class TouchControls {
  constructor({ input, hud, cfg }) {
    this.input = input;
    this.hud = hud;
    this.cfg = cfg.touch;
    this.pointers = new Map(); // pointerId -> { kind: 'look' | 'stick' | 'button', ... }
    this.buttons = new Map(); // id -> { el, action, held }
    this.hint = null;
    this.inMode = false;

    const root = this.root = div('touchpad off', document.body);
    this.stickEl = div('stick', root);
    this.knob = div('knob', this.stickEl);
    this.column = div('t-actions', root);
    this.fixed = div('t-fixed', root);
    this.top = div('t-top', root);
    this._button({ id: 'jump', key: 'Space', label: 'Jump' }, this.fixed);
    this._button({ id: 'crouch', key: 'KeyC', label: 'Crouch', toggle: true }, this.fixed);
    this._button({ id: 'wave', key: 'KeyG', label: 'Wave' }, this.top);
    this._button({ id: 'pause', pause: true, label: 'Pause' }, this.top);
    div('turn', root).textContent = 'Turn your phone sideways to play';

    root.addEventListener('pointerdown', (e) => this._down(e));
    root.addEventListener('pointermove', (e) => this._move(e));
    for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, (e) => this._up(e));
    // no scrolling, zooming or fake mouse clicks while playing
    for (const t of ['touchstart', 'touchmove', 'touchend']) root.addEventListener(t, (e) => e.preventDefault(), { passive: false });
    document.addEventListener('visibilitychange', () => { if (document.hidden && input.touch) input.releaseLock(); });
  }

  _button(action, parent) {
    const el = div('t-btn', parent);
    el.dataset.id = action.id;
    el.textContent = action.label;
    const b = { el, action, held: false };
    this.buttons.set(action.id, b);
    return b;
  }

  _set(b, on) {
    if (b.held === on) return;
    b.held = on;
    b.el.classList.toggle('on', on);
    const a = b.action, inp = this.input;
    if (a.key) inp.setKey(a.key, on);
    else if (a.button !== undefined) inp.setButton(a.button, on);
    else if (a.wheel && on) inp.wheel += a.wheel * 2;
  }

  _down(e) {
    const el = e.target.closest('.t-btn');
    if (el) {
      const b = this.buttons.get(el.dataset.id);
      if (!b) return;
      if (b.action.pause) { this.input.releaseLock(); return; }
      this._set(b, b.action.toggle ? !b.held : true);
      this.pointers.set(e.pointerId, { kind: 'button', b, x: e.clientX, y: e.clientY });
      return;
    }
    const stick = !this.inMode && e.clientX < innerWidth * 0.42 && ![...this.pointers.values()].some((p) => p.kind === 'stick');
    this.pointers.set(e.pointerId, { kind: stick ? 'stick' : 'look', x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY });
    if (stick) {
      this.stickEl.style.left = `${e.clientX}px`; this.stickEl.style.top = `${e.clientY}px`;
      this.stickEl.classList.add('on');
      this._stick(0, 0);
    }
  }

  _move(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    if (p.kind === 'stick') { this._stick(e.clientX - p.ox, e.clientY - p.oy); return; }
    // dragging a held button also turns the camera, so you can aim while charging a throw
    this.input.mouseDX += (e.clientX - p.x) * this.cfg.lookSpeed;
    this.input.mouseDY += (e.clientY - p.y) * this.cfg.lookSpeed;
    p.x = e.clientX; p.y = e.clientY;
  }

  _up(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    this.pointers.delete(e.pointerId);
    if (p.kind === 'stick') { this.stickEl.classList.remove('on'); this._stick(0, 0); }
    if (p.kind === 'button') {
      if (!p.b.action.toggle) this._set(p.b, false);
      this._sync(); // its hint may have gone while it was held
    }
  }

  _stick(dx, dy) {
    const R = this.cfg.stickRadius, d = Math.hypot(dx, dy), k = d > R ? R / d : 1, s = this.input.stick;
    const dead = d < R * this.cfg.deadZone;
    s.x = dead ? 0 : (dx * k) / R;
    s.y = dead ? 0 : (dy * k) / R;
    s.run = d > R * this.cfg.runAt;
    this.knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    this.stickEl.classList.toggle('run', s.run);
  }

  /** Let go of everything (pause, naming, leaving a view). */
  reset() {
    this.pointers.clear();
    for (const b of this.buttons.values()) this._set(b, false);
    this._stick(0, 0);
    this.stickEl.classList.remove('on');
  }

  /** Called once per frame. modeHint = hint of a full-screen view (microscope, arm camera) or null. */
  update(visible, modeHint) {
    if (visible !== this.visible) {
      this.visible = visible;
      this.hint = null; // rebuild the buttons
      this.root.classList.toggle('off', !visible);
      if (!visible) this.reset();
    }
    if (!visible) return;
    if ((modeHint !== null) !== this.inMode) {
      this.inMode = modeHint !== null;
      this.reset();
      this.root.classList.toggle('in-mode', this.inMode);
    }
    const hint = modeHint ?? this.hud.rawHint;
    if (hint === this.hint) return;
    this.hint = hint;
    this._sync();
  }

  _sync() {
    const { text, actions } = parseHint(this.hint ?? '');
    if (!this.inMode) this.hud.hint.textContent = text;
    const want = new Set(actions.map((a) => a.id));
    const pressed = new Set([...this.pointers.values()].filter((p) => p.kind === 'button').map((p) => p.b));
    for (const [id, b] of this.buttons) {
      if (b.el.parentNode !== this.column || want.has(id) || pressed.has(b)) continue; // a held button stays until let go
      this._set(b, false);
      b.el.remove();
      this.buttons.delete(id);
    }
    actions.forEach((a, i) => {
      const b = this.buttons.get(a.id) ?? this._button(a, this.column);
      if (!pressed.has(b)) b.action = a;
      b.el.textContent = a.label;
      b.el.style.order = i;
    });
  }
}
