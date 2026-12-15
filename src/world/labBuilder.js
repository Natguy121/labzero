// Builds the map from data/lab.layout.js using the furniture registry.
import { WorldBuilder } from './builder.js';
import { FURNITURE } from './furniture.js';
import { buildGlassWall } from './glassWall.js';

export function buildLab(scene, physics, mats, layout, ctx) {
  const b = new WorldBuilder(scene, physics, mats);
  const H = layout.height;

  for (const f of layout.floors) {
    const w = f.x[1] - f.x[0], d = f.z[1] - f.z[0];
    b.box([w, 0.2, d], [(f.x[0] + f.x[1]) / 2, -0.1, (f.z[0] + f.z[1]) / 2], mats[f.mat], { uv: f.uv, cast: false, surface: 'floor' });
  }
  for (const c of layout.ceilings) {
    const w = c.x[1] - c.x[0], d = c.z[1] - c.z[0];
    b.box([w, 0.2, d], [(c.x[0] + c.x[1]) / 2, H + 0.1, (c.z[0] + c.z[1]) / 2], mats[c.mat], { uv: c.uv, cast: false });
  }
  for (const w of layout.walls) {
    b.wall({ ...w, height: H, mat: mats[w.mat], uv: w.uv ?? 2 });
  }

  const glass = buildGlassWall(b, mats, layout.glassWall);

  const results = [];
  for (const item of layout.furniture) {
    const fn = FURNITURE[item.type];
    if (!fn) { console.warn('Unknown furniture type', item.type); continue; }
    const out = b.inFrame(item.x, item.y ?? 0, item.z, item.rotY ?? 0, () => fn(b, item, { mats, ...ctx })) || {};
    results.push({ item, ...out });
  }

  for (const l of layout.ceilingLights) {
    b.inFrame(l.x, H, l.z, 0, () => FURNITURE.ceilingLight(b, l, { mats }));
  }

  return { builder: b, interactables: b.interactables, furniture: results, glass };
}

/** Spawn props listed in the layout + shelf fills. */
export function spawnLayoutProps(layout, lab, props) {
  for (const [type, x, y, z, opts] of layout.props) props.spawn(type, { x, y, z }, opts);

  let n = 1;
  for (const { item, slots } of lab.furniture) {
    if (!item.fill || !slots) continue;
    const fill = layout.fills[item.fill];
    fill.forEach((row, r) => {
      if (!row) return;
      const step = row.spacing ?? 1;
      row.colors.forEach((color, i) => {
        const slot = slots[r][i * step];
        if (!slot) return;
        const def = props.types[row.type];
        const half = def.height ? def.height / 2 : (def.size ? def.size[1] / 2 : 0.1);
        const label = `SPEC-${String(n++).padStart(2, '0')}`;
        props.spawn(row.type, { x: slot.x, y: slot.y + half + 0.01, z: slot.z },
          { color: color ?? undefined, labelText: label, rotY: item.rotY ?? 0 });
      });
    });
  }
}
