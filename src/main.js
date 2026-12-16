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
import { Events } from './core/events.js';
import { Music } from './audio/music.js';
import { Speech } from './ui/speech.js';
import { SubjectSystem } from './subjects/subjectSystem.js';
import { INTERCOM_LINES } from './data/intercom.data.js';
import { Screens } from './ui/screens.js';
import { ScreenFx } from './ui/screenFx.js';
import { PlayerEffects } from './player/playerEffects.js';
import { Research } from './lab/research.js';
import { Shift } from './lab/shift.js';
import { Stock } from './lab/stock.js';
import { setupInjector } from './lab/injector.js';
import { Flashlight } from './lab/flashlight.js';
import { Tracker } from './ui/tracker.js';
import { MUTATIONS } from './data/mutations.data.js';
import { TouchControls } from './ui/touch.js';
import { Account } from './core/account.js';
import { AccountPanel } from './ui/accountPanel.js';
import { LAB_LAYOUT } from './data/lab.layout.js';

function boot() {
  const cfg = CONFIG;
  const canvas = document.getElementById('game');

  // phones and tablets: lighter graphics, easier aiming
  const phone = matchMedia('(pointer: coarse)').matches;
  if (phone) {
    cfg.render.maxPixelRatio = cfg.touch.maxPixelRatio;
    cfg.render.shadows = cfg.touch.shadows;
    cfg.grab.aimAssist = cfg.touch.aimAssist;
  }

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
  const setTouch = (on) => { input.touch = on; document.body.classList.toggle('touch', on); };
  setTouch(phone);
  const hud = new Hud();
  const sfx = new Sfx(cfg);
  const mats = createMaterials(cfg);
  const lighting = new LightingRig(scene, cfg, mats);
  const orderScreen = new OrderScreen();
  const whiteboard = new Whiteboard(cfg.whiteboard);
  const effects = new Effects({ scene, physics, cfg });

  const lab = buildLab(scene, physics, mats, LAB_LAYOUT, { orderScreen, whiteboard });
  const events = new Events();
  const props = new PropSystem({ scene, physics, mats, sfx, effects, cfg, events });
  const eq = lab.equipment; // machine, fridge, computer, injectorStation, arm
  const game = { cfg, renderer, scene, camera, physics, input, hud, sfx, mats, lighting, effects, props, lab, whiteboard, events, orderScreen };
  props.onSpawn = (p) => { if (p.typeId === 'injector') { setupInjector(p, eq.injectorStation); game.injector = p; } if (p.typeId === 'flashlight') game.flashlight.attach(p); };
  game.flashlight = new Flashlight(game);
  const homes = spawnLayoutProps(LAB_LAYOUT, lab, props);
  game.mode = null; // full-screen mode (microscope, arm camera): { update, render?, exit }
  game.screens = new Screens(input);
  game.screenFx = new ScreenFx();
  game.research = new Research();
  game.playerEffects = new PlayerEffects(game);
  game.screenFx.strength = cfg.accessibility.glitch;
  game.tracker = new Tracker();
  game.research.onDiscovery = (id) => { game.tracker.discovery(MUTATIONS[id]); sfx.ding(camera.position); };
  // camera shake that gets weaker with distance
  game.shake = (pos, k) => game.player.shake(k * cfg.accessibility.shake * Math.max(0.15, 1 - camera.position.distanceTo(pos) / 13));
  game.stock = new Stock(game, homes);
  eq.computer.attach(game);
  game.shift = new Shift(game);
  game.account = new Account(game.research, cfg.account.saveDelay);
  game.accountPanel = new AccountPanel(hud.overlay.querySelector('.account'), game.account);
  game.account.start();
  game.touch = new TouchControls(game);

  game.music = new Music(sfx, { x: 7.8, y: 3.2, z: -5 });
  game.speech = new Speech(camera);
  game.pickLine = (kind) => { const l = INTERCOM_LINES[kind]; return `You, over the intercom: \"${l[Math.floor(Math.random() * l.length)]}\"`; };
  game.player = new PlayerController({ physics, camera, input, cfg, sfx, effects });
  game.grab = new GrabSystem(game);
  game.subjects = new SubjectSystem(game, LAB_LAYOUT);
  // the first time someone picks up a fresh vial they get to name it
  game.onGrab = (prop) => {
    const v = prop.opts.virus;
    if (!v || v.named) return;
    v.named = true;
    game.screens.promptName(v.name, (name) => {
      v.name = prop.label = name;
      prop.object.userData.setLabel?.(name);
      game.research.renamed();
      sfx.ding(prop.body.position);
    });
  };
  // a virus vial breaking at your feet gets on you
  events.on('jarBroken', ({ pos, prop }) => {
    const p = game.player.body.position, virus = prop.opts.virus;
    if (!virus || Math.hypot(p.x - pos.x, p.z - pos.z) > 1.6) return;
    virus.ingredients.forEach((id) => game.playerEffects.infect(id));
    game.screenFx.splat(virus.color, 8);
  });
  props.onBreak = (prop) => { if (game.grab.held === prop) game.grab.release(false); };

  // ---------- pointer lock / pause
  // whichever you start with, finger or mouse, decides the controls
  // (phones always get touch controls: they can't capture a mouse)
  let finger = phone;
  hud.overlay.addEventListener('pointerdown', (e) => { finger = phone || e.pointerType !== 'mouse'; });
  hud.overlay.addEventListener('click', (e) => {
    if (e.target.closest('.account')) return;
    if (e.target.closest('.reset')) { resetLab(); return; }
    if (game.accountPanel.isOpen && !e.target.closest('.go')) return; // a stray click shouldn't lose what you typed
    setTouch(finger);
    try { sfx.unlock(); } catch (err) { console.warn('No sound:', err); } // sound trouble must never keep you out
    input.requestLock();
  });
  input.onLockChange = (locked) => {
    hud.showOverlay(!locked);
    if (!locked) { game.screens.naming?.finish(); game.mode?.exit(); }
    if (!locked && game.grab.held) game.grab.release(false);
  };

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // expose for debugging in the console
  window.labzero = game;

  function resetLab() {
    game.grab.release(false);
    game.mode?.exit();
    props.resetAll();
    eq.machine.reset(game); eq.computer.reset(); eq.power.reset(game);
    for (const s of game.subjects.subjects) s.cureAll();
    game.screenFx.clear(); game.playerEffects.clear();
    effects.clearAll();
    hud.toast('Props reset.');
  }

  // phones that can't keep up get a slightly less sharp picture
  let slowT = 0, slowN = 0;
  function adaptQuality(dt) {
    if (!phone || !input.locked || document.hidden) { slowT = slowN = 0; return; }
    slowT += dt; slowN++;
    if (slowT < 2) return;
    const fps = slowN / slowT, now = renderer.getPixelRatio();
    slowT = slowN = 0;
    if (fps < cfg.touch.targetFps && now > cfg.touch.minPixelRatio) renderer.setPixelRatio(Math.max(cfg.touch.minPixelRatio, now * 0.85));
  }

  // ---------- loop
  const clock = new THREE.Clock();
  function frame() {
    const dt = clock.getDelta();
    adaptQuality(dt);
    tick(Math.min(dt, 0.1));
    requestAnimationFrame(frame);
  }

  // One game update + render. Exposed as labzero.tick(dt) for automated tests.
  // render = false skips drawing, for fast long-running tests.
  function tick(dt, render = true) {
    if (input.hit('help')) hud.toggleHelp();
    if (input.hit('debug')) hud.toggleDebug();
    if (input.pressed.has('KeyP')) resetLab();

    if (input.locked && input.hit('wave')) {
      hud.toast('You wave at the subjects.');
      if (game.player.body.position.z < 7) events.emit('playerWave');
    }

    game.player.enabled = input.locked && !game.mode && !game.screens.naming;
    game.player.update(dt); // reads mouse look + jump presses before physics
    physics.step(dt);
    physics.sync();
    game.player.placeCamera(dt);
    if (game.mode) { hud.setHint(''); hud.setCrosshair('idle'); game.mode.update(dt); }
    else if (game.screens.naming) { hud.setHint(''); hud.setCrosshair('idle'); }
    else game.grab.update(dt);
    game.touch.update(input.touch && input.locked && !game.screens.naming, game.mode ? game.mode.touchHint ?? '' : null);
    if (game.player.puddle?.kind === 'glitch') game.playerEffects.infect('glitchGoo', 1.2);
    game.playerEffects.update(dt);
    for (const k in eq) eq[k].update?.(dt, game);
    game.stock.update(dt);
    for (const p of props.props.values()) p.object.userData.idle?.(game.subjects.time + p.id);
    game.screenFx.tear = 0;
    game.subjects.update(dt);
    game.flashlight.update(game.grab.held, input.locked && input.hit('light') && !game.screens.naming);
    game.tracker.update(dt, game.subjects.subjects);
    game.shift.update(dt);
    game.music.update();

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
        `draw calls ${renderer.info.render.calls}  tris ${renderer.info.render.triangles}\n\n${game.subjects.debugText()}`;
    }

    game.speech.update(dt);
    if (render) {
      if (game.mode?.render) game.mode.render(renderer);
      else renderer.render(scene, camera);
      game.screenFx.draw(dt, renderer.domElement);
    } else {
      scene.updateMatrixWorld();
    }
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
