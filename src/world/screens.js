// In-world screens drawn on canvases (the Director's order screen).
import * as THREE from 'three';

function canvasTexture(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { canvas: c, g: c.getContext('2d'), texture: t };
}

export class OrderScreen {
  constructor() {
    const { canvas, g, texture } = canvasTexture(1024, 540);
    this.canvas = canvas; this.g = g; this.texture = texture;
    this.material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
    this.timer = 0;
    this.blink = false;
    this.glitch = 0; // seconds of corruption left (glitch viruses)
    this.lines = [
      'TRAINING: MAKE A MUTATION',
      '1 Load 1-3 ingredients in the machine',
      '2 Set the controls, press MIX',
      '3 Load the vial into the injector',
      '4 Connect it to the robot arm',
      '5 Pick a volunteer. Aim well.',
      'Hint: try pure Twin Cell first.',
    ];
    this.draw();
  }

  update(dt) {
    if (this.glitch > 0) { this.glitch -= dt; this.timer += dt * 5; }
    this.timer += dt;
    if (this.timer > 0.5) { this.timer = 0; this.blink = !this.blink; this.draw(); }
  }

  draw() {
    const { g } = this;
    const W = this.canvas.width, H = this.canvas.height;
    g.fillStyle = '#07131a'; g.fillRect(0, 0, W, H);
    // scanlines
    g.fillStyle = 'rgba(40,200,180,0.05)';
    for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 2);
    // header
    g.fillStyle = '#0f2b33'; g.fillRect(0, 0, W, 64);
    g.fillStyle = '#5ff2d6'; g.font = 'bold 30px monospace';
    g.fillText('NOVA HELIX LABS  //  DIRECTOR', 24, 43);
    g.textAlign = 'right'; g.fillText('NIGHT 01', W - 24, 43); g.textAlign = 'left';
    // director silhouette box
    const bx = 24, by = 88, bw = 300, bh = 330;
    g.fillStyle = '#10222a'; g.fillRect(bx, by, bw, bh);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(120,255,230,${Math.random() * 0.08})`;
      g.fillRect(bx + Math.random() * bw, by + Math.random() * bh, 3, 2);
    }
    g.fillStyle = '#000';
    g.beginPath(); g.ellipse(bx + bw / 2, by + 130, 62, 76, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(bx + bw / 2, by + bh + 40, 150, 130, 0, Math.PI, 0); g.fill();
    g.strokeStyle = '#5ff2d6'; g.lineWidth = 3; g.strokeRect(bx, by, bw, bh);
    g.fillStyle = '#ff4d4d'; g.font = 'bold 20px monospace';
    g.fillText(this.blink ? '● REC' : '', bx + 10, by + 28);
    // text
    g.fillStyle = '#c9fff4'; g.font = '26px monospace';
    const bad = (l) => (this.glitch > 0 ? l.replace(/[a-zA-Z]/g, (c) => (Math.random() < 0.35 ? '#%&01X?'[Math.floor(Math.random() * 7)] : c)) : l);
    this.lines.forEach((l, i) => g.fillText(bad(l), 360 + (this.glitch > 0 ? (Math.random() - 0.5) * 60 : 0), 120 + i * 44));
    if (this.blink) g.fillRect(360, 120 + this.lines.length * 44 - 24, 16, 28);
    // footer
    g.fillStyle = '#0f2b33'; g.fillRect(0, H - 56, W, 56);
    g.fillStyle = '#5ff2d6'; g.font = '22px monospace';
    g.fillText('CURRENT ORDER: TRAINING   (client orders arrive in Phase 7)', 24, H - 20);
    this.texture.needsUpdate = true;
  }
}
