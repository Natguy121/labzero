// Whiteboard players can draw on (canvas texture painted via raycast UVs).
import * as THREE from 'three';

export class Whiteboard {
  constructor(cfg) {
    this.cfg = cfg;
    const [w, h] = cfg.resolution;
    this.canvas = document.createElement('canvas');
    this.canvas.width = w; this.canvas.height = h;
    this.g = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.material = new THREE.MeshStandardMaterial({
      map: this.texture, roughness: 0.25, metalness: 0,
      emissive: 0xffffff, emissiveMap: this.texture, emissiveIntensity: 0.3,
    });
    this.colorIndex = 0;
    this.last = null;
    this.dirty = false;
    this.clear();
    this.writeIntro();
  }

  get color() { return this.cfg.colors[this.colorIndex]; }
  nextColor() { this.colorIndex = (this.colorIndex + 1) % this.cfg.colors.length; return this.color; }

  clear() {
    const { g, canvas } = this;
    g.fillStyle = '#f7f8f6'; g.fillRect(0, 0, canvas.width, canvas.height);
    this.dirty = true;
  }

  writeIntro() {
    const g = this.g;
    g.fillStyle = '#1b2230'; g.font = 'italic 34px "Comic Sans MS", cursive';
    g.fillText('NIGHT 1 — TO DO:', 40, 70);
    g.font = 'italic 26px "Comic Sans MS", cursive';
    g.fillText('[ ] learn where everything is', 50, 120);
    g.fillText('[ ] do NOT break the glass', 50, 160);
    g.fillText('[ ] who keeps moving the jars??', 50, 200);
    g.fillStyle = '#c62828';
    g.fillText('SUBLEVEL 0 = OFF LIMITS', 50, 260);
    g.strokeStyle = '#1565c0'; g.lineWidth = 4;
    g.beginPath(); g.arc(820, 140, 60, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(800, 125, 8, 0, Math.PI * 2); g.arc(840, 125, 8, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(820, 160, 25, 0.2, Math.PI - 0.2); g.stroke();
    g.fillStyle = '#2e7d32'; g.font = '20px monospace';
    g.fillText('E: grab   LMB: draw   RMB: erase   Q: pen colour', 40, 470);
    this.dirty = true;
  }

  stroke(uv, erase) {
    const x = uv.x * this.canvas.width, y = (1 - uv.y) * this.canvas.height;
    const g = this.g;
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = erase ? '#f7f8f6' : this.color;
    g.lineWidth = erase ? this.cfg.eraserWidth : this.cfg.penWidth;
    g.beginPath();
    if (this.last && this.last.erase === erase) g.moveTo(this.last.x, this.last.y);
    else g.moveTo(x - 0.1, y);
    g.lineTo(x, y);
    g.stroke();
    this.last = { x, y, erase };
    this.dirty = true;
  }

  endStroke() { this.last = null; }

  update() {
    if (this.dirty) { this.texture.needsUpdate = true; this.dirty = false; }
  }
}
