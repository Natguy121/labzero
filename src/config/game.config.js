// ============================================================
// LabZero — all tunable numbers live here.
// Change values freely; no gameplay code hard-codes these.
// ============================================================

export const CONFIG = {
  render: {
    fov: 75,
    near: 0.05,
    far: 120,
    maxPixelRatio: 2,
    shadows: true,
    shadowMapSize: 1024,
    exposure: 1.0,
    environmentIntensity: 0.35,
    glassTransmission: false, // true = refractive glass, but it blurs the subjects and costs an extra pass
  },

  physics: {
    gravity: -9.82,
    fixedStep: 1 / 60,
    maxSubSteps: 4,
    solverIterations: 12,
    defaultFriction: 0.45,
    defaultRestitution: 0.12,
    rubberRestitution: 0.72,
    sleepSpeedLimit: 0.25, // resting cylinders jitter ~0.2 rad/s; below this they sleep
    sleepTimeLimit: 0.6,
  },

  player: {
    radius: 0.32,
    height: 1.78,
    eyeHeight: 1.64,
    crouchEyeHeight: 1.05,
    mass: 70,
    walkSpeed: 3.6,
    sprintSpeed: 6.2,
    crouchSpeed: 1.7,
    groundAccel: 14,
    airAccel: 2.5,
    slipperyAccel: 1.4, // accel when standing in a spilled puddle
    jumpVelocity: 4.7,
    jumpBuffer: 0.15, // seconds a jump press is remembered
    coyoteTime: 0.1,
    mouseSensitivity: 0.0022,
    headBobAmount: 0.03,
    headBobSpeed: 9.5,
    footstepDistance: 1.9,
    spawn: { x: 0, z: 9.5, yaw: 0 },
  },

  grab: {
    reach: 2.7,
    aimAssist: 0.17, // metres around the aim point where small props still count
    holdDistance: 1.55,
    minHoldDistance: 0.85,
    maxHoldDistance: 2.4,
    scrollStep: 0.12,
    holdStiffness: 16,
    rotStiffness: 10,
    maxHoldSpeed: 14,
    maxAngularSpeed: 14,
    dropIfFurtherThan: 1.4, // held object snagged on something...
    snagDropTime: 0.4, // ...for this long (seconds) -> it slips out of your grip
    heavyMass: 12, // above this mass objects lag behind (dragging)
    maxLiftMass: 45, // above this: "needs two people" (Phase 5)
    throwMinSpeed: 3.5,
    throwMaxSpeed: 15,
    throwChargeTime: 0.75,
    rotateStep: Math.PI / 4,
  },

  breakables: {
    defaultBreakSpeed: 5.2, // impact speed (m/s) that shatters glass props
    shardCount: 9,
    shardLifetime: 7,
    maxShards: 90,
    puddleLifetime: 90,
    puddleGrowTime: 0.6,
    maxPuddles: 30,
  },

  audio: {
    masterVolume: 0.7,
    ambienceVolume: 0.06,
    impactMinSpeed: 0.9,
    impactCooldown: 0.07,
  },

  lighting: {
    labColor: 0xe6f0ff,
    chamberColor: 0xffd596,
    alarmColor: 0xff2414,
    labSpotIntensity: 28,
    chamberSpotIntensity: 65,
    chamberFillIntensity: 9,
    hemiIntensity: 0.55,
    alarmPulseSpeed: 3.2,
  },

  subjects: {
    needSpeed: 0.5, // how fast hunger / tiredness / boredom build up
    stressRecovery: 0.018, // fraction per second back toward each subject's normal
    trustRecovery: 0.002,
    stressLimit: 55, // above this, stability drops
    stabilityLoss: 0.02, // per second per stress point over the limit
    stabilityGain: 0.35, // per second while calm
    hideTrust: 22, // below this they sometimes refuse to be seen
    teamUpTrust: 30, // both below this: they gang up on the players
    teamUpCooldown: 75,
    tapSpamCount: 4, // this many glass taps...
    tapSpamWindow: 6, // ...within this many seconds is harassment
    reactCooldown: 1.6,
    hitSpeed: 2.2, // ball speed that counts as a hit
  },

  machine: {
    overheat: 100, // mix heat that makes the Virus Machine explode (see lab/virology.js)
    warningTime: 3.8, // seconds of alarm before the bang: time to hit the vent
  },

  infection: { baseDuration: 45 }, // seconds of symptoms at warm / normal dose

  mutation: {
    warning: 7, // seconds of symptoms before the body starts changing
    life: 210, // seconds a mutation lasts at normal dose (antidotes arrive in Phase 6)
    doseSize: [0.82, 1, 1.22], // small / normal / huge
    doseLife: [0.7, 1, 1.6],
    tempPace: [0.75, 1, 1.35], // cold mutations grow slowly, hot ones fast
    doubleHead: { fedTime: 70, truceTime: 75, adviceEvery: 14 },
    glitchSpider: {
      speed: 2.5, // metres per second while skittering
      dropEvery: [28, 55], // seconds between the legs failing
      phaseEvery: [30, 55], phaseTime: 2, phaseDepth: 1.45, // stepping through the glass
      webTime: 50, maxWebs: 4, webbedTime: 4,
      tearRange: 5, // screens tear within this many metres
      stableTime: 45, // calm after a power reboot
    },
  },

  power: { rebootTime: 3.4 },
  flashlight: { intensity: 130, range: 17, angle: 0.27 },

  touch: {
    lookSpeed: 2.6, // camera turn per pixel dragged, compared with a mouse
    stickRadius: 56, deadZone: 0.14, // pixels; fraction of the radius that does nothing
    runAt: 1.45, // push this many radiuses to sprint
    aimAssist: 0.26, // replaces grab.aimAssist: thumbs are less exact
    // lighter graphics on phones
    maxPixelRatio: 1.5, minPixelRatio: 0.7, shadows: false,
    targetFps: 26, // below this (some phones cap games at 30) the picture gets less sharp until it runs well
  },
  account: { saveDelay: 1.5 }, // seconds after a discovery before progress is saved

  accessibility: { shake: 1, glitch: 1 }, // 0 = off (options menu in Phase 10)

  injector: {    sway: 0.011, // radians the arm camera drifts
    ringMin: 0.01, // best / worst shot spread in radians
    ringMax: 0.13,
    ringPeriod: 1.5, // seconds per pulse of the accuracy ring
    fov: 62,
    dartSpeed: 20,
    cooperateTrust: 55, // above: walks up to the arm. Below refuseTrust: runs away
    refuseTrust: 32,
  },

  research: { scanTime: 2.6 },
  shift: { endDelay: 2.5 }, // seconds between the last tick and the next night
  stock: { restockTime: 22 }, // seconds before a used ingredient jar is replaced
  playerEffects: { duration: 12 },

  deliveries: {
    maxSnacks: 8, // snacks that can exist at once
    hatch: { x: 6, y: 1.25, z: -0.5 }, // where delivered items drop in the chamber
  },

  whiteboard: {
    resolution: [1024, 512],
    penWidth: 5,
    eraserWidth: 42,
    colors: ['#1b2230', '#c62828', '#1565c0', '#2e7d32'],
  },
};

// Key bindings (KeyboardEvent.code). Rebinding UI comes in Phase 10.
export const CONTROLS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  jump: ['Space'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  crouch: ['ControlLeft', 'KeyC'],
  interact: ['KeyE'],
  rotate: ['KeyR'],
  altUse: ['KeyQ'],
  light: ['KeyF'],
  wave: ['KeyG'],
  help: ['KeyH'],
  debug: ['F3'],
};
