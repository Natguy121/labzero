// In-world screens drawn on canvases (order screen, analysis computer).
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
    this.lines = [
      'INCOMING TRANSMISSION . . .',
      '',
      'Welcome, new hires.',
      'Your first client order arrives soon.',
      'Familiarize yourselves with the lab.',
      'Do NOT tap the glass.',
    ];
    this.draw();
  }

  update(dt) {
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
    g.fillStyle = '#c9fff4'; g.font = '28px monospace';
    this.lines.forEach((l, i) => g.fillText(l, 360, 120 + i * 44));
    if (this.blink) g.fillRect(360, 120 + this.lines.length * 44 - 24, 16, 28);
    // footer
    g.fillStyle = '#0f2b33'; g.fillRect(0, H - 56, W, 56);
    g.fillStyle = '#5ff2d6'; g.font = '22px monospace';
    g.fillText('CURRENT ORDER: —   (orders arrive in a later build)', 24, H - 20);
    this.texture.needsUpdate = true;
  }
}

export function analysisScreenMaterial() {
  const { g, canvas, texture } = canvasTexture(512, 320);
  const W = canvas.width, H = canvas.height;
  g.fillStyle = '#0a1420'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#1e3a5a'; g.fillRect(0, 0, W, 34);
  g.fillStyle = '#9fd3ff'; g.font = 'bold 18px monospace';
  g.fillText('ANALYSIS v0.1', 12, 23);
  g.font = '16px monospace';
  ['> scanner ........ OFFLINE', '> sample db ...... 0 entries', '> antidote calc .. LOCKED', '', '> insert sample to analyze_']
    .forEach((l, i) => g.fillText(l, 16, 70 + i * 26));
  g.strokeStyle = '#3a7bd5'; g.lineWidth = 2;
  g.beginPath();
  for (let x = 0; x < W; x += 4) {
    const y = H - 50 + Math.sin(x * 0.05) * 12 + Math.sin(x * 0.13) * 6;
    if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
  texture.needsUpdate = true;
  return new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
}
