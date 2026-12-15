// Grabbable physics prop definitions. Add a new prop by adding an entry here
// (and a model in props/propModels.js if it needs a new shape).
//
// surface: drives impact sounds + break debris (glass, ceramic, metal, plastic, cardboard, rubber, squeak)
// breakable: shatters when an impact exceeds breakSpeed (m/s; defaults to config)
// food / toy: can be sent to the subjects through the delivery hatch
// liquid: spills a puddle (a slippery hazard) when broken

import { INGREDIENTS } from './ingredients.data.js';

export const PROP_TYPES = {
  jar: {
    label: 'Specimen Jar', model: 'jar', mass: 0.7, surface: 'glass',
    breakable: true, liquid: true, radius: 0.075, height: 0.21, glow: 0.7,
  },
  bigJar: {
    label: 'Large Specimen Jar', model: 'jar', mass: 3.0, surface: 'glass',
    breakable: true, breakSpeed: 4.5, liquid: true, radius: 0.13, height: 0.36, glow: 0.9, puddleScale: 1.8,
  },
  beaker: {
    label: 'Beaker', model: 'beaker', mass: 0.4, surface: 'glass',
    breakable: true, liquid: true, radius: 0.06, height: 0.15, glow: 0.6,
  },
  flask: {
    label: 'Flask', model: 'flask', mass: 0.5, surface: 'glass',
    breakable: true, liquid: true, radius: 0.08, height: 0.2, glow: 0.6,
  },
  mug: {
    label: 'Coffee Mug', model: 'mug', mass: 0.35, surface: 'ceramic',
    breakable: true, breakSpeed: 6.5, liquid: true, color: 0x4a2c17, glow: 0, radius: 0.045, height: 0.1,
  },
  crate: { label: 'Cardboard Box', model: 'crate', mass: 1.6, surface: 'cardboard', size: [0.5, 0.38, 0.42] },
  smallCrate: { label: 'Supply Box', model: 'crate', mass: 0.8, surface: 'cardboard', size: [0.32, 0.26, 0.3] },
  ball: { label: 'Rubber Ball', model: 'ball', mass: 0.3, surface: 'rubber', radius: 0.13, bouncy: true, toy: true, angularDamping: 0.35 },
  extinguisher: { label: 'Fire Extinguisher', model: 'extinguisher', mass: 6, surface: 'metal', radius: 0.08, height: 0.62 },
  stool: { label: 'Lab Stool', model: 'stool', mass: 4, surface: 'metal', height: 0.65 },
  clipboard: { label: 'Clipboard', model: 'clipboard', mass: 0.3, surface: 'plastic', size: [0.23, 0.03, 0.32] },
  wrench: { label: 'Wrench', model: 'wrench', mass: 0.9, surface: 'metal', size: [0.07, 0.03, 0.34] },
  toolbox: { label: 'Toolbox', model: 'toolbox', mass: 5, surface: 'metal', size: [0.5, 0.24, 0.22] },
  cone: { label: 'Safety Cone', model: 'cone', mass: 0.8, surface: 'plastic', height: 0.5 },
  duck: { label: 'Rubber Duck', model: 'duck', mass: 0.15, surface: 'squeak', radius: 0.07, bouncy: true, toy: true, angularDamping: 0.75 },
  sandwich: { label: 'Sandwich', model: 'sandwich', mass: 0.3, surface: 'cardboard', size: [0.16, 0.07, 0.16], food: 'sandwich' },
  donut: { label: 'Donut', model: 'donut', mass: 0.15, surface: 'rubber', radius: 0.075, height: 0.05, food: 'donut' },
  banana: { label: 'Banana', model: 'banana', mass: 0.18, surface: 'rubber', size: [0.2, 0.05, 0.08], food: 'banana' },
  broccoli: { label: 'Broccoli', model: 'broccoli', mass: 0.2, surface: 'rubber', radius: 0.05, height: 0.15, food: 'broccoli' },
  gasTank: {
    label: 'Gas Tank', model: 'gasTank', mass: 80, surface: 'metal', radius: 0.22, height: 1.3,
    heavyHint: 'Too heavy to lift alone. (Two-person carrying arrives with multiplayer)',
  },
  vial: {
    label: 'Virus Vial', model: 'vial', mass: 0.35, surface: 'glass',
    breakable: true, breakSpeed: 5.8, liquid: true, radius: 0.04, height: 0.17, glow: 0.9,
  },
  flashlight: { label: 'Flashlight', model: 'flashlight', mass: 0.5, surface: 'plastic', size: [0.07, 0.07, 0.26], tool: true },
  injector: { label: 'Injector', model: 'injector', mass: 1.3, surface: 'metal', size: [0.4, 0.2, 0.08] },
};

// every virus ingredient is also a physical jar
for (const [id, d] of Object.entries(INGREDIENTS)) {
  PROP_TYPES[id] = {
    label: d.name, model: 'ingredient', ingredient: id, mass: d.mass, surface: 'glass', color: d.color, spill: d.spill,
    breakable: true, liquid: true, radius: 0.075, height: 0.21, glow: 0.55,
  };
}
