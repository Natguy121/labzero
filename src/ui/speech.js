// Speech bubbles that follow the subjects' heads (DOM, so text stays sharp through the glass).
import * as THREE from 'three';

const _v = new THREE.Vector3();

export class Speech {
  constructor(camera) {
    this.camera = camera;
    this.bubbles = new Map();
    this.root = document.createElement('div');
    this.root.className = 'speech-layer';
    document.body.appendChild(this.root);
  }

  say(subject, text, duration, style = '') {
    let b = this.bubbles.get(subject);
    if (!b) {
      const el = document.createElement('div');
      this.root.appendChild(el);
      b = { el };
      this.bubbles.set(subject, b);
    }
    b.el.className = `bubble ${subject.data.id} ${style}`;
    b.el.textContent = text;
    b.t = duration;
  }

  update(dt) {
    const w = window.innerWidth, h = window.innerHeight;
    const boxes = [];
    for (const [s, b] of this.bubbles) {
      b.t -= dt;
      s.headWorld(_v);
      _v.y += s.asleep ? 0.3 : 0.34;
      const dist = _v.distanceTo(this.camera.position);
      _v.project(this.camera);
      const show = b.t > 0 && _v.z < 1 && Math.abs(_v.x) < 1.15 && Math.abs(_v.y) < 1.3;
      b.el.style.display = show ? '' : 'none';
      if (!show) continue;
      const scale = Math.max(0.72, Math.min(1.15, 5 / dist));
      const bw = b.el.offsetWidth * scale, bh = b.el.offsetHeight * scale;
      const x = Math.max(bw / 2 + 8, Math.min(w - bw / 2 - 8, (_v.x * 0.5 + 0.5) * w));
      let y = Math.max(bh + 12, (-_v.y * 0.5 + 0.5) * h);
      // stack instead of overlapping
      for (const o of boxes) if (Math.abs(o.x - x) < (o.bw + bw) / 2 && Math.abs(o.y - y) < bh + 6) y = o.y - o.bh - 8 > bh ? o.y - o.bh - 8 : o.y + bh + 14;
      boxes.push({ x, y, bw, bh });
      b.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%) scale(${scale})`;
      b.el.style.opacity = Math.min(1, b.t * 3);
    }
  }
}
