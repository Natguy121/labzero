// Keyboard + mouse input with pointer lock. Actions are resolved
// through the CONTROLS binding table so keys can be rebound later.
import { CONTROLS } from '../config/game.config.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.released = new Set();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
    this.buttons = new Set();
    this.buttonsPressed = new Set();
    this.buttonsReleased = new Set();
    this.locked = false; // true while the player is in control (mouse captured, or playing by touch)
    this.touch = false; // playing with touch controls
    this.stick = { x: 0, y: 0, run: false }; // on-screen joystick
    this.onLockChange = null;
    this.textHandler = null; // set while the player is typing (virus names)

    const inForm = (e) => e.target.closest?.('input, textarea, button'); // typing in a real form field
    window.addEventListener('keydown', (e) => {
      if (inForm(e)) return;
      if (this.textHandler) { e.preventDefault(); this.textHandler(e); return; }
      if (e.code === 'Tab' || e.code === 'F3' || e.code === 'Space') e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      this.released.add(e.code);
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.buttons.clear(); });

    document.addEventListener('mousemove', (e) => {
      if (!this.locked || this.touch) return;
      this.mouseDX += e.movementX || 0;
      this.mouseDY += e.movementY || 0;
    });
    document.addEventListener('mousedown', (e) => {
      if (!this.locked || this.touch) return;
      this.buttons.add(e.button);
      this.buttonsPressed.add(e.button);
    });
    document.addEventListener('mouseup', (e) => {
      if (this.touch) return;
      this.buttons.delete(e.button);
      this.buttonsReleased.add(e.button);
    });
    document.addEventListener('wheel', (e) => {
      if (this.locked) this.wheel += Math.sign(e.deltaY);
    }, { passive: true });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      if (!this.touch) this._setLocked(document.pointerLockElement === this.canvas);
    });
  }

  _setLocked(on) {
    this.locked = on;
    if (!on) { this.keys.clear(); this.buttons.clear(); }
    if (this.onLockChange) this.onLockChange(on);
  }

  releaseLock() {
    if (this.touch) { if (this.locked) this._setLocked(false); } else document.exitPointerLock();
  }

  // on-screen buttons act as keys and mouse buttons
  setKey(code, on) {
    if (on) { this.pressed.add(code); this.keys.add(code); } else if (this.keys.delete(code)) this.released.add(code);
  }
  setButton(b, on) {
    if (on) { this.buttonsPressed.add(b); this.buttons.add(b); } else if (this.buttons.delete(b)) this.buttonsReleased.add(b);
  }

  requestLock() {
    document.activeElement?.blur(); // or keys would go to the last menu button
    if (this.touch) {
      this._setLocked(true);
      // full screen and landscape where the phone allows it (iPhones don't)
      document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
      return;
    }
    const p = this.canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  }

  down(action) { return CONTROLS[action].some((c) => this.keys.has(c)); }
  hit(action) { return CONTROLS[action].some((c) => this.pressed.has(c)); }

  mouseDown(b) { return this.buttons.has(b); }
  mouseHit(b) { return this.buttonsPressed.has(b); }
  mouseUp(b) { return this.buttonsReleased.has(b); }

  endFrame() {
    this.pressed.clear();
    this.released.clear();
    this.buttonsPressed.clear();
    this.buttonsReleased.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
  }
}
