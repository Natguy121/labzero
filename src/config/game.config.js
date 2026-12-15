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
    glassTransmission: true, // false = cheaper transparent glass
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
  penColor: ['KeyQ'],
  help: ['KeyH'],
  debug: ['F3'],
};
