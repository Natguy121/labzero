// Full-screen effects drawn over the game: goo on your face, double vision, glitching.
export class ScreenFx {
  constructor() {
    const c = document.createElement('canvas');
    c.className = 'screenfx';
    document.body.appendChild(c);
    this.c = c;
    this.g = c.getContext('2d');
    this.blobs = [];
    this.double = 0; // 0..1
    this.glitch = 0;
    this.tear = 0; // set every frame by nearby Glitch Spiders
    this.web = 0;
    this.strength = 1; // accessibility.glitch
    this.t = 0;
    this.clean = true;
  }

  splat(color, n) {
    const css = `rgb(${color >> 16},${(color >> 8) & 255},${color & 255})`;
    for (let i = 0; i < n; i++) {
      const r = 0.03 + Math.random() ** 2 * 0.13;
      this.blobs.push({
        x: Math.random(), y: Math.random() * 0.95, r, css, vy: 0.004 + Math.random() * 0.03, life: 5 + Math.random() * 5, pop: 0, tail: 0,
        bits: Array.from({ length: 6 }, () => [Math.random() * 6.28, 0.6 + Math.random() * 0.8, 0.15 + Math.random() * 0.4]),
      });
    }
  }

  clear() { this.blobs = []; this.double = this.glitch = this.web = 0; }

  draw(dt, source) {
    this.t += dt;
    const gl = Math.max(this.glitch, this.tear) * this.strength;
    const active = this.blobs.length || this.double > 0.01 || gl > 0.01 || this.web > 0.01;
    if (!active) { if (!this.clean) { this.g.clearRect(0, 0, this.c.width, this.c.height); this.clean = true; } return; }
    this.clean = false;
    const W = this.c.width = innerWidth, H = this.c.height = innerHeight, g = this.g;

    if (this.double > 0.01) {
      g.globalAlpha = 0.5 * Math.min(1, this.double * 2);
      const d = this.double * W * 0.05;
      g.drawImage(source, Math.sin(this.t * 1.3) * d + d * 0.6, Math.cos(this.t * 0.9) * d * 0.5, W, H);
      g.globalAlpha = 1;
    }
    if (gl > 0.01) {
      const q = Math.floor(this.t * 12), h = (n) => { const v = Math.sin((q + 1) * 12.9 + n * 78.2) * 43758.5; return v - Math.floor(v); };
      if (h(0) < 0.2 + gl * 0.6) for (let i = 0; i < 7; i++) {
        const y = h(i + 1) * H, hh = 6 + h(i + 20) * 60;
        g.drawImage(source, 0, y / H * source.height, source.width, hh / H * source.height, (h(i + 40) - 0.5) * 150 * gl, y, W, hh);
        if (h(i + 60) < 0.4) { g.fillStyle = ['rgba(42,245,224,.28)', 'rgba(255,42,90,.25)', 'rgba(42,107,255,.28)'][i % 3]; g.fillRect(h(i + 70) * W, y, 40 + h(i + 80) * 220, hh * 0.6); }
      }
    }
    if (this.web > 0.01) { // strands across the view
      g.globalAlpha = Math.min(1, this.web * 1.5);
      const cx = W * 0.46, cy = H * 0.54, n = 13;
      for (const [col, off, lw] of [['rgba(255,40,80,.6)', -3, 2], ['rgba(40,200,255,.6)', 3, 2], ['rgba(240,248,255,.9)', 0, 2.5]]) {
        g.strokeStyle = col; g.lineWidth = lw;
        for (let i = 0; i < n; i++) { const a = i / n * 6.283 + 0.2; g.beginPath(); g.moveTo(cx + off, cy); g.lineTo(cx + off + Math.cos(a) * W, cy + Math.sin(a) * W); g.stroke(); }
        for (let r = 1; r < 7; r++) {
          const q = r * r * H * 0.02 + H * 0.05;
          g.beginPath();
          for (let i = 0; i <= n; i++) { const a = i / n * 6.283 + 0.2, b = a - 3.1416 / n; if (!i) g.moveTo(cx + off + Math.cos(a) * q, cy + Math.sin(a) * q); else g.quadraticCurveTo(cx + off + Math.cos(b) * q * 0.86, cy + Math.sin(b) * q * 0.86, cx + off + Math.cos(a) * q, cy + Math.sin(a) * q); }
          g.stroke();
        }
      }
      g.globalAlpha = 1;
    }
    for (const b of this.blobs) {
      b.life -= dt; b.pop = Math.min(1, b.pop + dt * 9); b.y += b.vy * dt; b.tail += b.vy * dt * 1.6;
      const r = b.r * H * b.pop, x = b.x * W, y = b.y * H;
      g.globalAlpha = Math.min(0.93, b.life * 0.6);
      g.fillStyle = b.css;
      g.beginPath(); g.ellipse(x, y, r, r * 1.05, 0, 0, 7); g.fill();
      for (const [a, d, s] of b.bits) { g.beginPath(); g.arc(x + Math.cos(a) * r * d, y + Math.sin(a) * r * d, r * s, 0, 7); g.fill(); }
      g.fillRect(x - r * 0.18, y - b.tail * H, r * 0.36, b.tail * H); // drip trail
      g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.4, r * 0.2, r * 0.1, -0.6, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
    this.blobs = this.blobs.filter((b) => b.life > 0);
  }
}
