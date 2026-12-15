// Poses and gestures as pure functions of time. They return target joint values for SubjectRig;
// the rig blends toward them, so any pose can follow any other.
//
// BASE:     whole-body state (stand, walk, sit, lie...)
// GESTURES: layered on top; { dur, pose(t, k) } where k fades 0..1..0 over the gesture
// EMOTIONS: face targets
import { REST } from './subjectRig.js';

const sin = Math.sin, cos = Math.cos, max = Math.max;

export const BASE = {
  stand: (t, s) => {
    const b = sin(t * 1.7 + s.seed), w = sin(t * 0.45 + s.seed);
    return { spineX: 0.015 * b, spineZ: 0.02 * w, shLx: 0.03 * b, shRx: 0.03 * b, shLz: 0.13 + 0.015 * b, shRz: 0.13 + 0.015 * b, thLz: 0.05, thRz: 0.05 };
  },

  walk: (t, s) => {
    const a = s.walkPhase, k = Math.min(1, s.speed / s.data.walkSpeed), run = max(0, (s.speed - s.data.walkSpeed) / (s.data.runSpeed - s.data.walkSpeed));
    const A = (0.42 + 0.3 * run) * k;
    const heavy = s.data.look.belly ? 1 : 0;
    return {
      thL: -A * sin(a), thR: A * sin(a),
      knL: 0.08 + (0.75 + 0.6 * run) * k * max(0, cos(a)), knR: 0.08 + (0.75 + 0.6 * run) * k * max(0, -cos(a)),
      shLx: A * 0.85 * sin(a), shRx: -A * 0.85 * sin(a), elL: -0.25 - 1.1 * run, elR: -0.25 - 1.1 * run,
      shLz: 0.12 + 0.1 * heavy, shRz: 0.12 + 0.1 * heavy,
      spineX: 0.04 + 0.2 * run, spineY: 0.1 * sin(a) * k, spineZ: (0.03 + 0.05 * heavy) * cos(a) * k,
    };
  },

  sit: (t, s) => {
    const b = sin(t * 1.5 + s.seed), L = s.data.look;
    return {
      hipY: 0.48 + L.thighR[0] * 0.75, thL: -1.5, thR: -1.5, knL: 1.5, knR: 1.5, thLz: 0.12 + 0.12 * (L.belly ? 1 : 0), thRz: 0.12 + 0.12 * (L.belly ? 1 : 0),
      spineX: -0.04 + 0.015 * b, shLx: -0.5, shRx: -0.5, elL: -0.75, elR: -0.75, shLz: 0.1, shRz: 0.1,
    };
  },

  lie: (t, s) => {
    const b = sin(t * 1.1 + s.seed);
    return { hipY: s.data.look.thigh + s.data.look.shin + s.data.look.foot, spineX: 0.02 * b, headX: 0.14, shLx: -0.45 + 0.03 * b, shRx: -0.45 + 0.03 * b, elL: -0.95, elR: -0.95, inL: 0.9, inR: 0.9, shLz: 0.2, shRz: 0.2, ftL: 0.5, ftR: 0.5, thLz: 0.08, thRz: 0.08 };
  },

  cower: (t) => {
    const j = sin(t * 34) * 0.02;
    return { thL: -1.25, knL: 2.0, thR: -1.15, knR: 1.9, spineX: 0.65 + j, headX: 0.3, shLx: -2.3, shRx: -2.3, elL: -2.0, elR: -2.0, shLz: 0.25 + j, shRz: 0.25 - j, gripL: 0.1, gripR: 0.1 };
  },

  // flat on the face
  fall: () => ({ shLx: -2.5, shRx: -2.3, shLz: 0.5, shRz: 0.5, elL: -0.3, elR: -0.5, headX: -0.35, thLz: 0.2, thRz: 0.15, knL: 0.35, knR: 0.1, gripL: 0, gripR: 0 }),

  dance: (t, s) => {
    const q = t * Math.PI * 2 * (s.musicBpm / 60) / 2, big = s.data.look.belly ? 1 : 0.6;
    return {
      thL: -0.3 - 0.3 * big * max(0, sin(q)), knL: 0.55 + 0.5 * big * max(0, sin(q)), thR: -0.3 - 0.3 * big * max(0, -sin(q)), knR: 0.55 + 0.5 * big * max(0, -sin(q)),
      spineZ: 0.2 * big * sin(q), spineY: 0.3 * big * cos(q), headZ: -0.15 * sin(q), headX: 0.1 * sin(q * 2),
      shLx: -1.3 * big - 0.7 * sin(q), shRx: -1.3 * big + 0.7 * sin(q), elL: -1.5, elR: -1.5, shLz: 0.5 * big, shRz: 0.5 * big, gripL: 0.8, gripR: 0.8,
    };
  },
};

export const GESTURES = {
  wave: { dur: 2.2, pose: (t) => ({ shRx: -2.75, shRz: 0.35 + 0.28 * sin(t * 11), elR: -0.35, gripR: 0, spineZ: 0.05 }) },
  smallWave: { dur: 1.5, pose: (t) => ({ shRx: -0.75, shRz: 0.15, elR: -1.95, gripR: 0.3 + 0.3 * sin(t * 13) }) },
  point: { dur: 2.4, pose: (t) => ({ shRx: -1.5 + 0.03 * sin(t * 6), shRz: 0.02, elR: -0.06, gripR: 1, point: 1, spineX: 0.06 }) },
  knock: { dur: 1.7, pose: (t) => ({ shRx: -1.35, shRz: 0.1, elR: -1.0 + 0.45 * max(0, sin(t * 13)) * (t < 1.35 ? 1 : 0), gripR: 1, spineX: 0.08 }) },
  shrug: { dur: 1.6, pose: () => ({ shLx: -0.35, shRx: -0.35, shLz: 0.5, shRz: 0.5, elL: -1.5, elR: -1.5, gripL: 0, gripR: 0, headZ: 0.16, spineX: -0.04 }) },
  armsCrossed: { dur: 4.5, pose: (t) => ({ shLx: -0.6, shRx: -0.75, shLz: 0.12, shRz: 0.12, elL: -1.5, elR: -1.5, inL: 1.2, inR: 1.25, gripL: 0.6, gripR: 0.6, spineX: -0.05, headX: -0.04, ftR: t > 1 ? -0.16 * max(0, sin(t * 9)) : 0 }) },
  facepalm: { dur: 2.4, pose: () => ({ shRx: -1.45, shRz: 0.1, elR: -2.1, inR: 0.5, gripR: 0.1, headX: 0.4, spineX: 0.1, shLz: 0.1 }) },
  coverEars: { dur: 2.6, pose: () => ({ shLx: -1.65, shRx: -1.65, shLz: 0.65, shRz: 0.65, elL: -2.45, elR: -2.45, gripL: 0.1, gripR: 0.1, headX: 0.25, spineX: 0.22 }) },
  startle: { dur: 1.1, pose: (t) => ({ shLx: -1.5, shRx: -1.5, shLz: 0.75, shRz: 0.75, elL: -1.3, elR: -1.3, gripL: 0, gripR: 0, spineX: -0.22, headX: -0.1, thL: -0.35, knL: 0.8 - Math.min(0.6, t), knR: 0.25 }) },
  laugh: { dur: 2.4, pose: (t) => ({ spineX: 0.2 + 0.07 * sin(t * 17), headX: -0.22, shLx: -0.1, shRx: -0.1, shLz: 0.25, shRz: 0.25, elL: -1.3, elR: -1.3, inL: 1.05, inR: 1.05 }) },
  stretch: { dur: 3.4, pose: (t) => ({ shLx: -2.95, shRx: -2.95, shLz: 0.22, shRz: 0.22, elL: -0.15, elR: -0.15, gripL: 0, gripR: 0, spineX: -0.13, spineZ: 0.2 * sin(t * 1.9), headX: -0.22 }) },
  shoulder: { dur: 2.6, pose: (t) => ({ shLx: -1.0, shLz: 0.05, elL: -1.75 + 0.1 * sin(t * 9), inL: 0.95, gripL: 0.2, spineZ: 0.06, headZ: -0.12 }) },
  phew: { dur: 1.8, pose: (t) => ({ shRx: -1.75, shRz: 0.1, elR: -2.0, inR: 0.7 - 0.6 * Math.min(1, t), gripR: 0.1, spineX: 0.06 }) },
  rubBelly: { dur: 2.6, pose: (t) => ({ shRx: -0.05 + 0.1 * cos(t * 7), shRz: 0.2, elR: -1.25 + 0.12 * cos(t * 7), inR: 0.95 + 0.15 * sin(t * 7), gripR: 0.1 }) },
  eat: { dur: 99, pose: (t) => { const u = (t % 1.25) / 1.25, up = u < 0.45 ? 1 : 0; return { shRx: -0.75 - 0.45 * up, shRz: 0.08, elR: -1.35 - 0.75 * up, inR: 0.2 + 0.35 * up, gripR: 0.7, headX: 0.12 * up }; } },
  hold: { dur: 99, pose: () => ({ shRx: -0.55, shRz: 0.02, elR: -1.35, gripR: 0.7 }) },
  pickUp: { dur: 0.9, pose: () => ({ spineX: 0.95, thL: -0.95, knL: 1.5, thR: -0.75, knR: 1.3, shRx: -1.15, elR: -0.1, headX: -0.2 }) },
  kick: { dur: 0.75, pose: (t) => (t < 0.28 ? { thR: 0.7, knR: 1.0, spineX: 0.08, shLx: -0.6 } : { thR: -1.05, knR: 0.1, spineX: -0.14, shLx: 0.5, shRx: -0.5 }) },
  notes: { dur: 4, pose: (t) => ({ shLx: -0.8, shLz: 0.1, elL: -1.4, inL: 0.5, gripL: 0.1, shRx: -0.8 + 0.04 * sin(t * 15), shRz: 0.1 + 0.04 * cos(t * 12), elR: -1.55, inR: 0.55, gripR: 0.9, headX: t % 2 < 1.2 ? 0.35 : 0 }) },
};

export const EMOTIONS = {
  neutral: { smile: 0.15 },
  happy: { smile: 1.1, browY: 0.5, width: 1.2 },
  smirk: { smile: 0.55, browY: 0.15, browTilt: -0.2, lid: 0.22, width: 0.95 },
  sad: { smile: -0.85, browTilt: -0.95, browY: 0.2, lid: 0.16, width: 0.85 },
  annoyed: { smile: -0.4, browTilt: 0.65, browY: -0.5, lid: 0.28, width: 0.85 },
  angry: { smile: -0.95, browTilt: 1.15, browY: -0.8, lid: 0.12, width: 0.95 },
  scared: { smile: -0.6, open: 0.75, browY: 1.5, browTilt: -0.7, width: 0.8 },
  worried: { smile: -0.4, browTilt: -0.8, browY: 0.5, width: 0.8 },
  surprised: { open: 0.6, browY: 1.5, width: 0.6 },
  laughing: { smile: 1.3, open: 0.8, browY: 0.7, lid: 0.45, width: 1.3 },
  sleepy: { smile: 0.1, lid: 0.45 },
  asleep: { smile: 0.2, lid: 1, open: 0.12, width: 0.7 },
};

/** Layer a gesture over a base pose with fade weight k. */
export function layer(base, over, k) {
  const out = { ...base };
  for (const key in over) out[key] = (base[key] ?? REST[key]) * (1 - k) + over[key] * k;
  return out;
}
