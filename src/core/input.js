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
    this.locked = false;
    this.onLockChange = null;
    this.textHandler = null; // set while the player is typing (virus names)

    window.addEventListener('keydown', (e) => {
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
      if (!this.locked) return;
      this.mouseDX += e.movementX || 0;
      this.mouseDY += e.movementY || 0;
    });
    document.addEventListener('mousedown', (e) => {
      if (!this.locked) return;
      this.buttons.add(e.button);
      this.buttonsPressed.add(e.button);
    });
    document.addEventListener('mouseup', (e) => {
      this.buttons.delete(e.button);
      this.buttonsReleased.add(e.button);
    });
    document.addEventListener('wheel', (e) => {
      if (this.locked) this.wheel += Math.sign(e.deltaY);
    }, { passive: true });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) { this.keys.clear(); this.buttons.clear(); }
      if (this.onLockChange) this.onLockChange(this.locked);
    });
  }

  requestLock() {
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
