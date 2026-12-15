// Full-screen views: microscope eyepiece, arm-camera aiming, and the virus naming label.
const div = (cls, parent, html = '') => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; parent.appendChild(e); return e; };

export class Screens {
  constructor(input) {
    this.input = input;
    this.scopeEl = div('scope off', document.body, '<div class="scope-title"></div><div class="scope-info"></div><div class="scope-exit">[E] Leave the microscope</div>');
    this.aimEl = div('aim off', document.body, '<div class="aim-top"></div><div class="aim-ring"></div><div class="aim-dot"></div><div class="aim-target"></div><div class="aim-result"></div><div class="aim-help">Fire when the ring is small &nbsp; [LMB] Fire &nbsp; [RMB] Steady &nbsp; [E] Leave</div>');
    this.nameEl = div('namer off', document.body, '<div class="sticker"><div class="st-head">NOVA HELIX LABS · NEW VIRUS</div><div class="st-name"></div><div class="st-foot">Type a name, then press Enter</div></div>');
    this.naming = null;
  }

  scope(on, title = '', info = '') {
    this.scopeEl.classList.toggle('off', !on);
    this.scopeEl.children[0].textContent = title;
    this.scopeEl.children[1].textContent = info;
  }
  scopeBlur(px) { this.scopeEl.style.backdropFilter = px > 0.3 ? `blur(${px}px)` : ''; }

  aim(on, name = '') {
    this.aimEl.classList.toggle('off', !on);
    document.body.classList.toggle('aiming', on);
    this.aimEl.children[0].textContent = `ARM CAM 01  ·  LOADED: ${name}`;
    this.aimResult('', false);
  }
  aimRing(angle, fov, target, good) {
    const r = innerHeight / 2 / Math.tan((fov * Math.PI) / 360) * Math.tan(angle);
    const ring = this.aimEl.children[1];
    ring.style.width = ring.style.height = `${Math.max(8, r * 2)}px`;
    ring.classList.toggle('good', good);
    ring.classList.toggle('locked', !!target);
    this.aimEl.children[3].textContent = target;
  }
  aimResult(text, good) { const e = this.aimEl.children[4]; e.textContent = text; e.classList.toggle('good', good); }

  /** Type a name on the printed label. done(name) is called on Enter. */
  promptName(initial, done) {
    let text = initial, fresh = true;
    const show = () => { this.nameEl.querySelector('.st-name').innerHTML = ''; const s = document.createElement('span'); s.textContent = text; s.className = fresh ? 'sel' : ''; this.nameEl.querySelector('.st-name').append(s); };
    if (this.input.touch) return this._promptTouch(initial, done);
    this.nameEl.querySelector('.st-foot').textContent = 'Type a name, then press Enter';
    const finish = () => { this.naming = null; this.input.textHandler = null; this.nameEl.classList.add('off'); done(text.trim() || initial); };
    this.naming = { finish };
    this.nameEl.classList.remove('off');
    show();
    this.input.textHandler = (e) => {
      if (e.key === 'Enter') return finish();
      if (e.key === 'Backspace') { text = fresh ? '' : text.slice(0, -1); fresh = false; } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
        if (fresh) text = '';
        fresh = false;
        if (text.length < 20) text += e.key;
      }
      show();
    };
  }

  /** Same label with a real text field, so phones open their keyboard when it's tapped. */
  _promptTouch(initial, done) {
    const box = this.nameEl.querySelector('.st-name'), foot = this.nameEl.querySelector('.st-foot');
    const field = document.createElement('input'), ok = document.createElement('button');
    field.maxLength = 20; field.value = initial; field.autocomplete = 'off'; field.enterKeyHint = 'done'; field.setAttribute('aria-label', 'Virus name');
    ok.type = 'button'; ok.textContent = 'Print label';
    const finish = () => { if (!this.naming) return; this.naming = null; field.blur(); this.nameEl.classList.add('off'); done(field.value.trim() || initial); };
    field.addEventListener('focus', () => field.select());
    field.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(); });
    ok.addEventListener('click', finish);
    box.replaceChildren(field);
    foot.replaceChildren(ok);
    this.naming = { finish };
    this.nameEl.classList.remove('off');
  }
}
