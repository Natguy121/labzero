// Small HUD readout of running mutations, plus the "new mutation" banner.
import { STAGES, MUTATIONS } from '../data/mutations.data.js';

export class Tracker {
  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'tracker';
    document.body.appendChild(this.el);
    this.banner = document.createElement('div');
    this.banner.className = 'discovery off';
    document.body.appendChild(this.banner);
    this.html = '';
    this.t = 0;
  }

  discovery(def) {
    this.banner.innerHTML = `<div class="d-top">NEW MUTATION · ${def.code}</div><div class="d-name">${def.name}</div><div class="d-sub">${def.discovered}</div>`;
    this.banner.classList.remove('off');
    this.t = 6.5;
  }

  update(dt, subjects) {
    if (this.t > 0) { this.t -= dt; if (this.t <= 0) this.banner.classList.add('off'); }
    let html = '';
    for (const s of subjects) {
      const row = (def, stage, done) => {
        const pips = STAGES.map((_, i) => `<i class="${i < stage || done ? 'full' : i === stage ? 'now' : ''}"></i>`).join('');
        html += `<div class="t-row ${s.data.id}"><b>${s.name}</b> ${done ? def.name : '???'}<div class="t-pips">${pips}</div><span>${done ? 'Stable mutation' : STAGES[stage]}</span></div>`;
      };
      for (const id of s.infection?.pending ?? []) row(MUTATIONS[id], 0, false);
      for (const m of s.mutations) row(m.def, m.stage, m.grown);
    }
    if (html !== this.html) { this.html = html; this.el.innerHTML = html; }
  }
}
