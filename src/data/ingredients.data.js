// Virus ingredients. Add one here and it becomes a physical jar, a machine input,
// a scan result and a microscope creature feature. Its effect on a subject lives in
// subjects/infections.js under the same id.
//
// primary    shown after scanning; secondary is only learned by injecting it
// volatility heat it adds to the mix; clash = extra heat when mixed with another ingredient
// spill      hazard when the jar breaks: slippery | sticky | bouncy | glitch
// words      [start, end] used to generate virus names
// count      how many the lab keeps in stock

export const INGREDIENTS = {
  twinCell: {
    name: 'Twin Cell', rarity: 'Common', color: 0xff6fb0, mass: 0.7, volatility: 14,
    primary: 'Copies body parts', secondary: 'Says everything twice',
    spill: 'slippery', words: ['Twin', 'copy'], count: 3, note: 'Two cells. Then four. Please count them.',
  },
  spiderExtract: {
    name: 'Spider Extract', rarity: 'Common', color: 0x8a5cff, mass: 0.6, volatility: 20,
    primary: 'Legs, webs and climbing', secondary: 'Cannot sit still',
    spill: 'sticky', words: ['Skitter', 'leg'], count: 3, note: 'Do not ask how it was extracted.',
  },
  frogJelly: {
    name: 'Frog Jelly', rarity: 'Common', color: 0x62d83a, mass: 0.9, volatility: 16,
    primary: 'Jumping and a sticky tongue', secondary: 'Explosive hiccups',
    spill: 'bouncy', words: ['Croak', 'hop'], count: 3, note: 'Wobbles when nobody is looking.',
  },
  glitchGoo: {
    name: 'Glitch Goo', rarity: 'Rare', color: 0x2af5e0, mass: 1.1, volatility: 34,
    primary: 'Digital corruption of the body', secondary: 'Nearby electronics go wrong',
    spill: 'glitch', words: ['Glitch', 'bug'], count: 2, note: 'This text was different yesterday.',
  },
};

// order-independent pairs that react badly (extra heat)
export const CLASHES = {
  'frogJelly+glitchGoo': 45,
  'frogJelly+spiderExtract': 18, // frogs eat spiders
};

export const SETTINGS = {
  temp: { label: 'Temperature', options: ['cold', 'warm', 'hot'], heat: [-15, 0, 25], onset: [9, 5, 2], time: [1.35, 1, 0.75], speed: [0.6, 1, 1.6] },
  spin: { label: 'Spin', options: ['slow', 'medium', 'fast'], heat: [0, 6, 16], mixTime: [8, 6, 4.2], sideEffects: [0, 0.2, 1.5] },
  dose: { label: 'Dose', options: ['small', 'normal', 'huge'], heat: [-6, 0, 16], power: [0.6, 1, 1.6], time: [0.7, 1, 1.5] },
};

// random extras from fast spinning
export const SIDE_EFFECTS = {
  giggles: 'Uncontrollable giggles',
  squeaky: 'Squeaky voice',
  blue: 'Blue skin',
  dizzy: 'Dizzy walking',
};
