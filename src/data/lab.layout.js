// Map layout data for the Main Lab + Test Chamber.
// Coordinates: +X right, +Y up, Z toward the player spawn. The glass wall sits at z = 0.
// Main Lab: x[-8,8] z[0,12]. Test Chamber: x[-8,8] z[-9,0]. Ceiling height 4m.
const PI = Math.PI;

const DOOR = { width: 1.4, height: 2.45 };

export const LAB_LAYOUT = {
  height: 4,

  floors: [
    { x: [-8.3, 8.3], z: [0, 12.3], mat: 'labFloor', uv: 1.2 },
    { x: [-8.3, 8.3], z: [-9.3, 0], mat: 'chamberFloor', uv: 1.2 },
  ],
  ceilings: [
    { x: [-8.3, 8.3], z: [0, 12.3], mat: 'labCeiling', uv: 2.4 },
    { x: [-8.3, 8.3], z: [-9.3, 0], mat: 'chamberWall', uv: 1.2 },
  ],

  walls: [
    // Main Lab
    { axis: 'x', at: 12.15, from: -8.3, to: 8.3, mat: 'labWall', openings: [{ center: -5, ...DOOR }] },
    { axis: 'z', at: -8.15, from: 0, to: 12, mat: 'labWall', openings: [{ center: 10.3, ...DOOR }] },
    { axis: 'z', at: 8.15, from: 0, to: 12, mat: 'labWall', openings: [{ center: 10.3, ...DOOR }, { center: 1.6, ...DOOR }] },
    // Test Chamber
    { axis: 'x', at: -9.15, from: -8.3, to: 8.3, mat: 'chamberWall', uv: 1.2 },
    { axis: 'z', at: -8.15, from: -9, to: 0, mat: 'chamberWall', uv: 1.2 },
    { axis: 'z', at: 8.15, from: -9, to: 0, mat: 'chamberWall', uv: 1.2, openings: [{ center: -1.6, ...DOOR }] },
  ],

  glassWall: { width: 16, height: 4, panels: 4 },

  furniture: [
    // ---- Main Lab
    { type: 'shelfUnit', x: -7.77, z: 3.3, rotY: PI / 2, fill: 'shelfA' },
    { type: 'shelfUnit', x: -7.77, z: 5.7, rotY: PI / 2, fill: 'shelfB' },
    { type: 'fridge', x: -7.59, z: 7.9, rotY: PI / 2, fill: 'fridge' },
    { type: 'emergencyPanel', x: -8, y: 1.35, z: 1.3, rotY: PI / 2 },
    { type: 'virusMachine', x: 0, z: 5.0, rotY: 0 },
    { type: 'labBench', x: 7.57, z: 5.6, rotY: -PI / 2, length: 4.6 },
    { type: 'centrifuge', x: 7.6, y: 0.94, z: 3.9, rotY: -PI / 2 },
    { type: 'microscope', x: 7.65, y: 0.94, z: 5.1, rotY: -PI / 2 },
    { type: 'computer', x: 7.7, y: 0.94, z: 6.8, rotY: -PI / 2 },
    { type: 'labBench', x: -3.0, z: 9.4, rotY: 0, length: 2.6 },
    { type: 'injectorStation', x: 3.4, z: 0.95, rotY: 0 },
    { type: 'armConsole', x: 1.3, z: 0.95, rotY: 0 },
    { type: 'subjectConsole', x: -3.8, z: 0.95, rotY: 0 },
    { type: 'snackMachine', x: -3.0, z: 11.62, rotY: PI },
    { type: 'orderScreen', x: 0, y: 2.45, z: 12, rotY: PI },
    { type: 'whiteboard', x: 4.5, y: 1.55, z: 12, rotY: PI },
    { type: 'door', x: -5, z: 12, rotY: PI, label: 'STORAGE' },
    { type: 'door', x: -8, z: 10.3, rotY: PI / 2, label: 'SECURITY' },
    { type: 'door', x: 8, z: 10.3, rotY: -PI / 2, label: 'GENERATOR' },
    { type: 'door', x: 8, z: 1.6, rotY: -PI / 2, label: 'AIRLOCK', color: 0xb58a12 },
    { type: 'powerPanel', x: 8, y: 1.45, z: 2.82, rotY: -PI / 2 },
    { type: 'wallVent', x: -8, y: 3.3, z: 8.9, rotY: PI / 2 },
    { type: 'sign', x: 0, y: 3.75, z: 12, rotY: PI, text: 'NOVA HELIX LABS', w: 3, h: 0.36, style: { bg: '#e4e8ec', fg: '#1d232b' } },

    // ---- Test Chamber
    { type: 'door', x: 8, z: -1.6, rotY: -PI / 2, label: 'AIRLOCK', color: 0xb58a12 },
    { type: 'bed', x: -7.48, z: -6.9, rotY: 0 },
    { type: 'bed', x: 7.48, z: -6.9, rotY: 0 },
    { type: 'chair', x: -2.4, z: -2.8, rotY: 0.4 },
    { type: 'chair', x: 2.4, z: -2.8, rotY: -0.4 },
    { type: 'table', x: 0, z: -5.6 },
    { type: 'mirror', x: -8, y: 1.55, z: -3.6, rotY: PI / 2 },
    { type: 'tv', x: 0, y: 2.2, z: -9, rotY: 0 },
    { type: 'sign', x: 0, y: 3.35, z: -9, rotY: 0, text: 'TEST CHAMBER 01', w: 2.6, h: 0.42 },
    { type: 'cctv', x: -7.85, y: 4, z: -8.85, rotY: PI / 4 },
    { type: 'cctv', x: 7.85, y: 4, z: -8.85, rotY: -PI / 4 },
    { type: 'cctv', x: 0, y: 4, z: -0.4, rotY: PI },
    { type: 'gasVent', x: -3, y: 4, z: -5 },
    { type: 'gasVent', x: 3, y: 4, z: -5 },
    { type: 'speaker', x: 8, y: 3.2, z: -5, rotY: -PI / 2 },
    { type: 'floorMarker', x: -3.2, z: -6, letter: 'A' },
    { type: 'floorMarker', x: 3.2, z: -6, letter: 'B' },
  ],

  ceilingLights: [
    ...[-4.5, -1.5, 1.5, 4.5].flatMap((x) => [2.5, 6, 9.5].map((z) => ({ x, z }))),
    ...[-4, 0, 4].flatMap((x) => [-2.5, -6.5].map((z) => ({ x, z, warm: true }))),
  ],

  // Loose physics props: [type, x, y, z, extra opts]
  props: [
    // bench by the window
    ['beaker', -3.8, 1.05, 9.3, { color: 0x3ad6ff }],
    ['beaker', -3.5, 1.05, 9.5, { color: 0xff5ad1 }],
    ['flask', -3.1, 1.06, 9.2, { color: 0xb6ff3a }],
    ['mug', -2.6, 1.0, 9.5, {}],
    ['clipboard', -2.1, 0.97, 9.3, {}],
    ['duck', -1.9, 1.02, 9.6, {}],
    ['donut', -2.35, 0.98, 9.65, {}],
    // right bench
    ['beaker', 7.35, 1.05, 5.8, { color: 0xffa630 }],
    ['injector', 3.4, 1.04, 0.95, {}], // docks itself at the injector station
    ['wrench', 7.5, 0.97, 4.6, {}],
    ['flashlight', 7.35, 0.99, 3.5, { rotY: -2.2 }],
    // floor stuff
    ['crate', 6.6, 0.2, 11.3, {}],
    ['crate', 6.0, 0.2, 11.4, { rotY: 0.3 }],
    ['crate', 6.3, 0.6, 11.35, { rotY: -0.2 }],
    ['smallCrate', 5.4, 0.15, 11.5, {}],
    ['toolbox', 7.3, 0.12, 9.0, {}],
    ['extinguisher', -7.6, 0.33, 1.9, {}],
    ['stool', -2.2, 0.33, 8.4, {}],
    ['stool', 6.6, 0.33, 5.0, {}],
    ['cone', 4.75, 0.25, 0.9, {}],
    ['cone', -1.6, 0.25, 2.2, {}],
    ['gasTank', -6.9, 0.66, 11.3, {}],
    ['bigJar', -6.2, 0.2, 11.4, { color: 0x6dff8a, labelText: 'SPEC-XL', sub: '??? DO NOT OPEN' }],
    // chamber
    ['ball', 1.0, 0.3, -5.0, {}],
  ],

  // Shelf fill presets (row index 0 = bottom board).
  fills: {
    shelfA: [
      null,
      { items: ['twinCell', 'twinCell', 'twinCell', null, 'spiderExtract', 'spiderExtract', 'spiderExtract'] },
      { items: ['frogJelly', 'frogJelly', 'frogJelly'] },
      { type: 'jar', colors: [0x6dd3ff, 0xfff27a, 0xb6ff3a, 0xb6ff3a] },
    ],
    fridge: [
      { type: 'beaker', colors: [0x9fe8ff, 0x9fe8ff], spacing: 3 },
      { items: [null, 'glitchGoo', 'glitchGoo'] }, // rare: kept cold
      { type: 'jar', colors: [0xbfefff, 0xffffff] },
    ],
    shelfB: [
      { type: 'smallCrate', colors: [null, null, null], spacing: 2 },
      { type: 'jar', colors: [0x9a6bff, 0x9a6bff, 0x30ffb0, 0xffb0e0, 0xffb0e0, 0x7dff4a, 0x2a2a2a] },
      { type: 'beaker', colors: [0x3ad6ff, 0xff5ad1, 0xffe14a, 0x7dff4a, 0xff8a2a] },
      { type: 'jar', colors: [0xff3b3b, 0x111111, 0x6dd3ff] },
    ],
  },
};
