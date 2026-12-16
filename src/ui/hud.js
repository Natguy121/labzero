// Minimal sci-fi HUD (DOM overlay). Detailed info lives on in-world screens.
const CONTROLS_TABLE = [
  ['WASD', 'Move'],
  ['Mouse', 'Look'],
  ['Shift', 'Sprint'],
  ['Space', 'Jump'],
  ['Ctrl / C', 'Crouch'],
  ['E / LMB', 'Grab · use'],
  ['LMB (hold)', 'Charge throw'],
  ['E / RMB', 'Drop'],
  ['Wheel · R', 'Hold distance · rotate'],
  ['G', 'Wave at the subjects'],
  ['Q', 'Second option (when shown)'],
  ['F', 'Flashlight on / off (while holding it)'],
  ['H', 'Controls'],
  ['P', 'Reset props (debug)'],
  ['F3', 'Debug info'],
];

const TOUCH_TABLE = [
  ['Left thumb', 'Move (push far to sprint)'],
  ['Drag right side', 'Look around'],
  ['Buttons', 'Appear for whatever you look at'],
  ['Hold Throw', 'Charge, then let go'],
];
const rows = (t) => `<table>${t.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>`;

export class Hud {
  constructor() {
    const el = (cls, parent, tag = 'div') => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      parent.appendChild(e);
      return e;
    };
    this.root = el('hud', document.body);
    this.crosshair = el('crosshair', this.root);
    this.hint = el('hint', this.root);
    this.held = el('held', this.root);
    this.chargeBox = el('charge', this.root);
    this.chargeBar = el('', this.chargeBox);
    this.toasts = el('toasts', this.root);
    this.tag = el('tag', this.root);
    this.tag.textContent = 'LABZERO · PHASE 4 PROTOTYPE';
    this.fps = el('fps', this.root);
    this.debug = el('debug', this.root);
    this.help = el('help', this.root);
    this.help.innerHTML = CONTROLS_TABLE.map(([k, v]) => `<b>${k}</b>${v}`).join('<br>');

    this.overlay = el('overlay', document.body);
    this.overlay.innerHTML = `
      <div class="panel">
        <h1>LABZERO</h1>
        <h2>NOVA HELIX LABS · <span class="night"></span></h2>
        <div class="go"><span class="for-mouse">CLICK</span><span class="for-touch">TAP</span> TO ENTER THE LAB</div>
        <div class="account"></div>
        <div class="for-mouse">${rows(CONTROLS_TABLE)}</div>
        <div class="for-touch">${rows(TOUCH_TABLE)}<button type="button" class="reset">Reset the lab</button></div>
        <div class="small">Phase 4 build — real mutations. Start with a pure Twin Cell virus. Tasks and steps are on the big screen behind you.<span class="for-mouse"><br>Esc to pause.</span></div>
      </div>`;

    this._hint = ''; this._held = ''; this._cross = '';
    this._fpsAcc = 0; this._fpsFrames = 0;
  }

  get rawHint() { return this._hint; }
  setHint(t) { if (t !== this._hint) { this._hint = t; this.hint.textContent = t; } }
  setHeld(t) { t = t || ''; if (t !== this._held) { this._held = t; this.held.textContent = t; } }
  setCrosshair(state) { if (state !== this._cross) { this._cross = state; this.crosshair.className = 'crosshair ' + state; } }
  setCharge(k) {
    this.chargeBox.classList.toggle('on', k > 0);
    this.chargeBar.style.width = `${Math.round(k * 100)}%`;
  }

  toast(msg, ms = 3200) {
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    this.toasts.appendChild(t);
    setTimeout(() => t.classList.add('out'), ms);
    setTimeout(() => t.remove(), ms + 450);
  }

  showOverlay(show) { this.overlay.classList.toggle('hidden', !show); }
  toggleHelp() { this.help.classList.toggle('on'); }
  toggleDebug() { this.debug.classList.toggle('on'); }
  get debugOn() { return this.debug.classList.contains('on'); }

  tickFps(dt) {
    this._fpsAcc += dt; this._fpsFrames++;
    if (this._fpsAcc >= 0.5) {
      this.fps.textContent = `${Math.round(this._fpsFrames / this._fpsAcc)} FPS`;
      this._fpsAcc = 0; this._fpsFrames = 0;
    }
  }
}
