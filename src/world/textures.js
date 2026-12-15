// Procedural canvas textures (placeholders until real art arrives).
import * as THREE from 'three';

const cache = new Map();

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function make(key, w, h, draw, { repeat = true, srgb = true } = {}) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
}

function grain(g, w, h, amount, seed) {
  const rnd = mulberry32(seed);
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * amount;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
}

export const tex = {
  // 1 texture = 1.2m x 1.2m (2x2 tiles of 60cm)
  floorTiles() {
    return make('floorTiles', 512, 512, (g, w, h) => {
      const rnd = mulberry32(11);
      const n = 2, s = w / n;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const v = 196 + Math.floor(rnd() * 14);
        g.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
        g.fillRect(x * s, y * s, s, s);
      }
      grain(g, w, h, 14, 3);
      g.fillStyle = '#8c939b';
      for (let i = 0; i <= n; i++) {
        g.fillRect(i * s - 2, 0, 4, h);
        g.fillRect(0, i * s - 2, w, 4);
      }
      g.globalAlpha = 0.06;
      for (let i = 0; i < 30; i++) {
        g.strokeStyle = '#2a2e33';
        g.lineWidth = 1 + rnd() * 3;
        g.beginPath();
        const x = rnd() * w, y = rnd() * h;
        g.moveTo(x, y);
        g.lineTo(x + (rnd() - 0.5) * 120, y + (rnd() - 0.5) * 40);
        g.stroke();
      }
      g.globalAlpha = 1;
    });
  },

  // 1 texture = 2m x 2m wall panel
  labWall() {
    return make('labWall', 512, 512, (g, w, h) => {
      g.fillStyle = '#e4e8ec';
      g.fillRect(0, 0, w, h);
      grain(g, w, h, 8, 5);
      g.fillStyle = '#b9c0c7';
      g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);
      g.fillStyle = '#f7f9fb';
      g.fillRect(0, 3, w, 2); g.fillRect(3, 0, 2, h);
      g.fillStyle = '#9aa2aa';
      for (const [x, y] of [[16, 16], [w - 16, 16], [16, h - 16], [w - 16, h - 16]]) {
        g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
      }
      // lower kick strip darker
      const grd = g.createLinearGradient(0, h - 60, 0, h);
      grd.addColorStop(0, 'rgba(0,0,0,0)');
      grd.addColorStop(1, 'rgba(60,70,80,0.08)');
      g.fillStyle = grd; g.fillRect(0, h - 60, w, 60);
    });
  },

  ceiling() {
    return make('ceiling', 512, 512, (g, w, h) => {
      g.fillStyle = '#d5d9de'; g.fillRect(0, 0, w, h);
      const rnd = mulberry32(7);
      g.fillStyle = 'rgba(90,100,110,0.25)';
      for (let i = 0; i < 2200; i++) g.fillRect(rnd() * w, rnd() * h, 2, 2);
      g.fillStyle = '#9da5ad';
      g.fillRect(0, 0, w, 6); g.fillRect(0, 0, 6, h);
      g.fillRect(w / 2 - 3, 0, 6, h); g.fillRect(0, h / 2 - 3, w, 6);
    });
  },

  // quilted padding, 1 texture = 1.2m
  padded() {
    return make('padded', 512, 512, (g, w, h) => {
      g.fillStyle = '#f3ede2'; g.fillRect(0, 0, w, h);
      const cells = 4, s = w / cells;
      for (let y = -1; y <= cells; y++) for (let x = -1; x <= cells; x++) {
        const cx = x * s + (y % 2 ? s / 2 : 0), cy = y * s * 0.5 + s / 2;
        const grd = g.createRadialGradient(cx, cy, 4, cx, cy, s * 0.62);
        grd.addColorStop(0, 'rgba(255,255,250,0.9)');
        grd.addColorStop(1, 'rgba(160,150,135,0.35)');
        g.fillStyle = grd;
        g.beginPath();
        g.moveTo(cx, cy - s * 0.5); g.lineTo(cx + s * 0.5, cy);
        g.lineTo(cx, cy + s * 0.5); g.lineTo(cx - s * 0.5, cy);
        g.closePath(); g.fill();
      }
      g.fillStyle = '#b5ab9b';
      for (let y = 0; y <= cells * 2; y++) for (let x = 0; x <= cells; x++) {
        const px = x * s + (y % 2 ? s / 2 : 0), py = y * s * 0.5;
        g.beginPath(); g.arc(px % w, py % h, 5, 0, Math.PI * 2); g.fill();
      }
      grain(g, w, h, 6, 9);
    });
  },

  rubberFloor() {
    return make('rubberFloor', 512, 512, (g, w, h) => {
      g.fillStyle = '#c9c0b2'; g.fillRect(0, 0, w, h);
      const rnd = mulberry32(21);
      for (let i = 0; i < 5000; i++) {
        const v = rnd() > 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(80,70,60,0.18)';
        g.fillStyle = v; g.fillRect(rnd() * w, rnd() * h, 2, 2);
      }
      g.fillStyle = 'rgba(110,100,90,0.5)';
      g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);
    });
  },

  hazard() {
    return make('hazard', 256, 256, (g, w, h) => {
      g.fillStyle = '#f2c200'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#16181b';
      for (let i = -4; i < 8; i++) {
        g.beginPath();
        g.moveTo(i * 64, 0); g.lineTo(i * 64 + 32, 0);
        g.lineTo(i * 64 + 32 + h, h); g.lineTo(i * 64 + h, h);
        g.closePath(); g.fill();
      }
    });
  },

  fingerprints() {
    return make('fingerprints', 1024, 512, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const rnd = mulberry32(42);
      // general smudges
      for (let i = 0; i < 70; i++) {
        const x = rnd() * w, y = h * 0.25 + rnd() * h * 0.6, r = 10 + rnd() * 40;
        const grd = g.createRadialGradient(x, y, 0, x, y, r);
        grd.addColorStop(0, `rgba(255,255,255,${0.05 + rnd() * 0.1})`);
        grd.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // handprints
      for (let i = 0; i < 9; i++) {
        const x = 40 + rnd() * (w - 80), y = h * 0.35 + rnd() * h * 0.35;
        g.save(); g.translate(x, y); g.rotate((rnd() - 0.5) * 0.6);
        g.fillStyle = 'rgba(255,255,255,0.13)';
        g.beginPath(); g.ellipse(0, 0, 11, 13, 0, 0, Math.PI * 2); g.fill();
        for (let f = 0; f < 5; f++) {
          const a = -0.9 + f * 0.42;
          g.beginPath();
          g.ellipse(Math.sin(a) * 19, -Math.cos(a) * 19 - (f === 0 ? -6 : 0), 3.2, 6.5, a, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }
      // breath fog patch
      const fx = w * 0.42, fy = h * 0.45;
      const grd = g.createRadialGradient(fx, fy, 0, fx, fy, 60);
      grd.addColorStop(0, 'rgba(255,255,255,0.16)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.fillRect(fx - 60, fy - 60, 120, 120);
    }, { repeat: false });
  },

  puddleBlob() {
    return make('puddleBlob', 256, 256, (g, w, h) => {
      // grayscale on black: used as an alphaMap (green channel)
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'lighter';
      const rnd = mulberry32(5);
      for (let i = 0; i < 14; i++) {
        const a = rnd() * Math.PI * 2, d = rnd() * 55;
        const x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d, r = 28 + rnd() * 36;
        const grd = g.createRadialGradient(x, y, r * 0.5, x, y, r);
        grd.addColorStop(0, 'rgba(255,255,255,0.9)');
        grd.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      g.globalCompositeOperation = 'source-over';
    }, { repeat: false, srgb: false });
  },

  label(text, sub = '', color = '#e8e2d0') {
    return make(`label:${text}:${sub}:${color}`, 256, 128, (g, w, h) => {
      g.fillStyle = color; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1d232b'; g.fillRect(0, 0, w, 18);
      g.fillStyle = '#ffffff'; g.font = 'bold 12px monospace';
      g.fillText('NOVA HELIX LABS', 8, 13);
      g.fillStyle = '#1d232b'; g.font = 'bold 30px monospace';
      g.fillText(text, 10, 62);
      g.font = '16px monospace'; g.fillText(sub, 10, 92);
      g.strokeStyle = '#1d232b'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
    }, { repeat: false });
  },

  // short label strip that shrinks its text to fit
  band(text) {
    return make(`band:${text}`, 512, 104, (g, w, h) => {
      g.fillStyle = '#f3efe2'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1d232b'; g.textAlign = 'center'; g.textBaseline = 'middle';
      let s = 62;
      do { g.font = `bold ${s}px sans-serif`; s -= 2; } while (g.measureText(text).width > w - 36);
      g.fillText(text, w / 2, h / 2 + 3);
    }, { repeat: false });
  },

  sign(text, { bg = '#1d232b', fg = '#f2c200', w = 512, h = 128, font = 'bold 54px monospace' } = {}) {
    return make(`sign:${text}:${bg}:${fg}:${w}x${h}`, w, h, (g) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.fillStyle = fg; g.font = font;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, w / 2, h / 2 + 2);
      g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    }, { repeat: false });
  },

  tvTestPattern() {
    return make('tvTest', 256, 160, (g, w, h) => {
      const cols = ['#e0e0e0', '#e0e000', '#00e0e0', '#00e000', '#e000e0', '#e00000', '#0000e0'];
      cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(i * w / 7, 0, w / 7 + 1, h * 0.7); });
      g.fillStyle = '#111'; g.fillRect(0, h * 0.7, w, h * 0.3);
      g.fillStyle = '#fff'; g.font = 'bold 18px monospace'; g.textAlign = 'center';
      g.fillText('CHANNEL 0', w / 2, h * 0.88);
    }, { repeat: false });
  },

  floorMarker(letter) {
    return make(`floorMarker:${letter}`, 256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.strokeStyle = 'rgba(40,40,40,0.55)'; g.lineWidth = 10;
      g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 12, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(40,40,40,0.55)'; g.font = 'bold 150px sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(letter, w / 2, h / 2 + 8);
    }, { repeat: false });
  },
};
