// Player accounts. Talks to the accounts part of the local server (server/LabServer.cs)
// and keeps research progress saved. Guests are saved in this browser instead.
const GUEST_KEY = 'labzero.guest';

async function api(path, body, keepalive = false) {
  const r = await fetch(`/api/${path}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive } : undefined);
  let data = null;
  try { data = await r.json(); } catch { /* not our server */ }
  return { status: r.status, data };
}

export class Account {
  constructor(research, saveDelay) {
    this.research = research;
    this.delay = saveDelay * 1000;
    this.user = null;
    this.rev = 0;
    this.state = 'loading'; // loading | guest | user | offline (no accounts server)
    this.saveProblem = false;
    this.onChange = null;
    this.dirty = false;
    this.queue = Promise.resolve(); // one request at a time, in order
    this.loadGuest();
    research.onChange(() => { if (this.applying) return; this.dirty = true; clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), this.delay); });
    const now = () => { if (this.dirty) this.flush(true); };
    addEventListener('pagehide', now);
    document.addEventListener('visibilitychange', () => { if (document.hidden) now(); });
  }

  async start() {
    try {
      const { status, data } = await api('me');
      if (status !== 200 || !data || !('user' in data)) throw new Error('no accounts here');
      if (data.user) {
        const early = this.dirty ? this.research.toJSON() : null; // things found before the server answered
        this._signedIn(data);
        if (early) { this._apply(() => this.research.merge(early)); this.flush(); }
      } else this._state('guest');
    } catch { this._state('offline'); }
  }

  _state(s) { this.state = s; this.onChange?.(); }
  _apply(fn) { this.applying = true; try { fn(); } finally { this.applying = false; } }

  _signedIn(data) {
    this.user = data.user; this.rev = data.rev;
    this.dirty = false;
    this._apply(() => this.research.load(data.save));
    this.saveProblem = false;
    this._state('user');
  }

  loadGuest() {
    let save = null;
    try { save = JSON.parse(localStorage.getItem(GUEST_KEY)); } catch { /* blocked or damaged: start fresh */ }
    this._apply(() => this.research.load(save));
  }

  /** Returns an error message, or null when it worked. */
  async signIn(name, password) { return this._enter('login', name, password); }

  /** New accounts keep what you discovered as a guest. */
  async register(name, password) {
    const mine = this.research.toJSON();
    const err = await this._enter('register', name, password);
    if (err) return err;
    this._apply(() => this.research.load(mine));
    this.dirty = true;
    await this.flush();
    if (!this.dirty) try { localStorage.removeItem(GUEST_KEY); } catch { /* nothing to clear */ }
    return null;
  }

  async _enter(path, name, password) {
    await this.flush(); // keep the guest's progress before switching
    try {
      const { status, data } = await api(path, { name, password });
      if (status !== 200) return data?.error ?? 'The server had a problem. Try again.';
      this._signedIn(data);
      return null;
    } catch { return 'Could not reach the server.'; }
  }

  /** Returns an error message, or null when it worked. */
  async signOut() {
    await this.flush();
    if (this.dirty) return 'Your progress is not saved yet. Check the connection and try again.';
    try { if ((await api('logout', {})).status !== 200) throw new Error(); } catch { return 'Could not reach the server.'; }
    this._toGuest();
    return null;
  }

  _toGuest() { this.user = null; this.rev = 0; this.saveProblem = false; this.loadGuest(); this._state('guest'); }

  flush(leaving = false) {
    clearTimeout(this.timer);
    this.queue = this.queue.then(() => this._save(leaving)).catch(() => {});
    return this.queue;
  }

  async _save(leaving) {
    if (!this.dirty || this.state === 'loading') return;
    if (!this.user) {
      try { localStorage.setItem(GUEST_KEY, JSON.stringify(this.research.toJSON())); } catch { /* private mode */ }
      this.dirty = false;
      return;
    }
    this.dirty = false;
    try {
      for (let i = 0; i < 4; i++) {
        const { status, data } = await api('save', { rev: this.rev, save: this.research.toJSON() }, leaving);
        if (status === 200) { this.rev = data.rev; this._problem(false); return; }
        if (status === 409) { this.rev = data.rev; this._apply(() => this.research.merge(data.save)); continue; } // another device saved: combine both
        if (status === 401) { // signed out elsewhere: keep the progress on this device
          this.user = null;
          try { localStorage.setItem(GUEST_KEY, JSON.stringify(this.research.toJSON())); } catch { /* private mode */ }
          this._state('guest');
          return;
        }
        break;
      }
      throw new Error('save failed');
    } catch {
      this.dirty = true;
      this._problem(true);
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.flush(), 10000);
    }
  }

  _problem(on) { if (on !== this.saveProblem) { this.saveProblem = on; this.onChange?.(); } }
}
