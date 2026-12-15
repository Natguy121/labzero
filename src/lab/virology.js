// The rules of virus crafting. Pure functions, no graphics: the future multiplayer
// server can run exactly the same code.
import { INGREDIENTS, CLASHES, SETTINGS, SIDE_EFFECTS } from '../data/ingredients.data.js';
import { CONFIG } from '../config/game.config.js';

const ORDER_POWER = [1, 0.65, 0.4, 0.3]; // the first ingredient is the strongest
const ORDER_HEAT = [1, 0.8, 0.6, 0.5];
const ENDINGS = ['itis', 'pox', ' flu', 'osis'];

/** How hot the mix gets. Over CONFIG.machine.overheat it explodes. */
export function mixHeat(ids, set) {
  let heat = 0;
  ids.forEach((id, i) => { heat += INGREDIENTS[id].volatility * ORDER_HEAT[i]; });
  const unique = [...new Set(ids)].sort();
  heat -= (ids.length - unique.length) * 8; // repeats are calmer
  for (let i = 0; i < unique.length; i++) for (let j = i + 1; j < unique.length; j++) heat += CLASHES[`${unique[i]}+${unique[j]}`] || 0;
  for (const k of ['temp', 'spin', 'dose']) heat += SETTINGS[k].heat[set[k]];
  return Math.max(5, Math.round(heat));
}

export function mixColor(ids) {
  let r = 0, g = 0, b = 0, w = 0;
  ids.forEach((id, i) => {
    const c = INGREDIENTS[id].color, k = ORDER_POWER[i];
    r += ((c >> 16) & 255) * k; g += ((c >> 8) & 255) * k; b += (c & 255) * k; w += k;
  });
  return (Math.round(r / w) << 16) | (Math.round(g / w) << 8) | Math.round(b / w);
}

let serial = 1;

/** Returns { ok, heat, virus } - ok false means the machine explodes. */
export function brew(ids, set, rnd = Math.random) {
  const heat = mixHeat(ids, set);
  if (heat >= CONFIG.machine.overheat) return { ok: false, heat };

  const power = {};
  ids.forEach((id, i) => { power[id] = (power[id] || 0) + ORDER_POWER[i] * SETTINGS.dose.power[set.dose]; });

  let n = SETTINGS.spin.sideEffects[set.spin];
  n = Math.floor(n) + (rnd() < n % 1 ? 1 : 0);
  const pool = Object.keys(SIDE_EFFECTS), side = [];
  while (n-- > 0 && pool.length) side.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);

  const [first, second] = Object.keys(power);
  const name = INGREDIENTS[first].words[0] + (second ? INGREDIENTS[second].words[1] : '') + ENDINGS[Math.floor(rnd() * ENDINGS.length)];
  return {
    ok: true, heat,
    virus: {
      id: serial++,
      name,
      ingredients: [...ids],
      settings: { ...set },
      power, // ingredient id -> strength
      side,
      color: mixColor(ids),
      stability: Math.max(5, Math.min(100, Math.round(105 - heat * 0.75))),
      onset: SETTINGS.temp.onset[set.temp],
      duration: CONFIG.infection.baseDuration * SETTINGS.temp.time[set.temp] * SETTINGS.dose.time[set.dose],
      speed: SETTINGS.temp.speed[set.temp],
      seed: Math.floor(rnd() * 1e6),
    },
  };
}

export const describeSettings = (s) => ['temp', 'spin', 'dose'].map((k) => SETTINGS[k].options[s[k]]).join(' / ');
