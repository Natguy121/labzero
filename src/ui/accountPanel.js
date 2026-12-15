// The account box on the start / pause screen.
export class AccountPanel {
  constructor(el, account) {
    this.el = el;
    this.account = account;
    el.innerHTML = `
      <div class="ac-row"><span class="ac-status"></span><button type="button" data-do="login">Sign in</button><button type="button" data-do="register">Create account</button><button type="button" data-do="out">Sign out</button></div>
      <form class="off">
        <label>Name <input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="16" required></label>
        <label>Password <input name="password" type="password" maxlength="128" required></label>
        <div class="ac-note"></div>
        <button type="submit"></button><button type="button" data-do="cancel">Cancel</button>
      </form>
      <div class="ac-error" role="alert"></div>`;
    this.form = el.querySelector('form');
    el.addEventListener('click', (e) => {
      const what = e.target.dataset?.do;
      if (what === 'login' || what === 'register') this.open(what);
      else if (what === 'cancel') this.close();
      else if (what === 'out') this._run(() => account.signOut());
    });
    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = this.form.username.value.trim(), pass = this.form.password.value;
      this._run(() => (this.kind === 'register' ? account.register(name, pass) : account.signIn(name, pass)));
    });
    account.onChange = () => this.draw();
    this.draw();
  }

  get isOpen() { return !this.form.classList.contains('off'); }

  open(kind) {
    this.kind = kind;
    const isNew = kind === 'register';
    this.form.password.autocomplete = isNew ? 'new-password' : 'current-password';
    this.form.querySelector('[type=submit]').textContent = isNew ? 'Create account' : 'Sign in';
    this.form.querySelector('.ac-note').textContent = isNew ? 'At least 8 characters. There is no password reset yet, so write it down. What you discovered as a guest comes with you.' : '';
    this._error('');
    this.form.classList.remove('off');
    this.draw();
    this.form.username.focus();
  }

  close() { this.form.reset(); this.form.classList.add('off'); this._error(''); this.draw(); }
  _error(t) { this.el.querySelector('.ac-error').textContent = t; }

  async _run(fn) {
    if (this.busy) return;
    this.busy = true;
    this.el.classList.add('busy');
    this._error('');
    const err = await fn();
    this.busy = false;
    this.el.classList.remove('busy');
    if (err) this._error(err); else this.close();
  }

  draw() {
    const a = this.account, show = (k, on) => this.el.querySelector(`[data-do=${k}]`).classList.toggle('off', !on);
    this.el.querySelector('.ac-status').textContent = a.user
      ? `Signed in as ${a.user}${a.saveProblem ? ' (cannot save right now, retrying)' : ''}`
      : { loading: 'Checking account...', guest: 'Playing as a guest', offline: 'Accounts are not available here. Progress is saved on this device.' }[a.state];
    show('login', a.state === 'guest' && !this.isOpen);
    show('register', a.state === 'guest' && !this.isOpen);
    show('out', !!a.user);
  }
}
