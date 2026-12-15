// LabZero — entry point. Wires systems together and runs the game loop.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CONFIG } from './config/game.config.js';
import { PhysicsWorld } from './core/physics.js';
import { Input } from './core/input.js';
import { createMaterials } from './world/materials.js';
import { buildLab, spawnLayoutProps } from './world/labBuilder.js';
import { LightingRig } from './world/lighting.js';
import { OrderScreen } from './world/screens.js';
import { Whiteboard } from './world/whiteboard.js';
import { Effects } from './world/effects.js';
import { PropSystem } from './props/propSystem.js';
import { PlayerController } from './player/playerController.js';
import { GrabSystem } from './player/grabSystem.js';
import { Hud } from './ui/hud.js';
import { Sfx } from './audio/sfx.js';
import { LAB_LAYOUT } from './data/lab.layout.js';

function boot() {
  const cfg = CONFIG;
  const canvas = document.getElementById('game');

  // ---------- renderer / scene / camera
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, cfg.render.maxPixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = cfg.render.exposure;
  renderer.shadowMap.enabled = cfg.render.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05080b);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = cfg.render.environmentIntensity;

  const camera = new THREE.PerspectiveCamera(cfg.render.fov, window.innerWidth / window.innerHeight, cfg.render.near, cfg.render.far);
  scene.add(camera);

  // ---------- systems
  const physics = new PhysicsWorld(cfg.physics);
  const input = new Input(canvas);
  const hud = new Hud();
  const sfx = new Sfx(cfg);
  const mats = createMaterials(cfg);
  const lighting = new LightingRig(scene, cfg, mats);
  const orderScreen = new OrderScreen();
  const whiteboard = new Whiteboard(cfg.whiteboard);
  const effects = new Effects({ scene, physics, cfg });

  const lab = buildLab(scene, physics, mats, LAB_LAYOUT, { orderScreen, whiteboard });
  const props = new PropSystem({ scene, physics, mats, sfx, effects, cfg });
  spawnLayoutProps(LAB_LAYOUT, lab, props);

  const game = { cfg, renderer, scene, camera, physics, input, hud, sfx, mats, lighting, effects, props, lab, whiteboard };
  game.player = new PlayerController({ physics, camera, input, cfg, sfx, effects });
  game.grab = new GrabSystem(game);
  props.onBreak = (prop) => { if (game.grab.held === prop) game.grab.release(false); };

  // ---------- pointer lock / pause
  hud.overlay.addEventListener('click', () => { sfx.unlock(); input.requestLock(); });
  input.onLockChange = (locked) => {
    hud.showOverlay(!locked);
    if (!locked && game.grab.held) game.grab.release(false);
  };

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // expose for debugging in the console
  window.labzero = game;

  // ---------- loop
  const clock = new THREE.Clock();
  function frame() {
    tick(Math.min(clock.getDelta(), 0.1));
    requestAnimationFrame(frame);
  }

  // One game update + render. Exposed as labzero.tick(dt) for automated tests.
  function tick(dt) {
    if (input.hit('help')) hud.toggleHelp();
    if (input.hit('debug')) hud.toggleDebug();
    if (input.pressed.has('KeyP')) {
      game.grab.release(false);
      props.resetAll();
      effects.clearAll();
      hud.toast('Props reset.');
    }

    game.player.enabled = input.locked;
    game.player.update(dt); // reads mouse look + jump presses before physics
    physics.step(dt);
    physics.sync();
    game.player.placeCamera(dt);
    game.grab.update(dt);

    lighting.update(dt);
    orderScreen.update(dt);
    whiteboard.update();
    effects.update(dt);
    sfx.setListener(camera);

    hud.tickFps(dt);
    if (hud.debugOn) {
      const p = game.player.body.position;
      hud.debug.textContent =
        `pos ${p.x.toFixed(2)} ${p.y.toFixed(2)} ${p.z.toFixed(2)}\n` +
        `grounded ${game.player.grounded}  slippery ${game.player.slippery}\n` +
        `bodies ${physics.world.bodies.length}  props ${props.props.size}\n` +
        `draw calls ${renderer.info.render.calls}  tris ${renderer.info.render.triangles}`;
    }

    renderer.render(scene, camera);
    input.endFrame();
  }
  game.tick = tick;

  document.getElementById('loading').remove();
  hud.showOverlay(true);
  requestAnimationFrame(frame);
}

try {
  boot();
} catch (err) {
  console.error(err);
  const l = document.getElementById('loading');
  if (l) { l.classList.add('error'); l.textContent = 'LabZero failed to start:\n' + err.message; }
}
