# LabZero (Patient Zero Lab)

A 3D first-person co-op chaos lab. Design docs live in your Downloads folder:
`Patient Zero Lab game prompt.txt` (main design) and `Patient Zero Lab mutation library.txt` (1,000 mutations for Phase 8).

## Run it

Double-click **`start.bat`**. Or run this in PowerShell from this folder:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File serve.ps1
```

Then open http://localhost:5173/ in Chrome or Edge and click to enter the lab. No install is needed.
Three.js and the physics library load from the jsdelivr CDN, so you need an internet connection.

## Controls

| Key | Action |
|---|---|
| WASD / mouse | Move / look |
| Shift · Space · Ctrl or C | Sprint · jump · crouch |
| E or LMB | Grab a prop / use a machine, button or door |
| LMB (hold, release) | Charge and throw the held prop |
| E or RMB | Drop |
| Mouse wheel · R | Hold distance · rotate held prop 45° |
| Whiteboard: LMB · RMB · Q | Draw · erase · change pen colour |
| H · F3 · P | Controls panel · debug info · reset all props |
| Esc | Pause |

## Tech

- **Three.js r170** for rendering and **cannon-es 0.20** for physics, as plain ES modules with no build step.
- `serve.ps1` is a tiny static server written in PowerShell, because Node.js isn't installed.
  Phase 5 (multiplayer) **will need Node.js** for the authoritative game server.

## Project structure

```
src/
  config/game.config.js   ALL tunable numbers + key bindings
  data/lab.layout.js      map: rooms, walls, furniture placement, props, shelf fills
  data/props.data.js      grabbable prop definitions (mass, surface, breakable, liquid…)
  core/physics.js         cannon-es world: fixed step, interpolation, collision groups
  core/input.js           keyboard/mouse + pointer lock, action-based bindings
  world/builder.js        static mesh + collider placement in local frames, walls with openings
  world/furniture.js      furniture registry (one function per piece, data-driven)
  world/glassWall.js      containment glass wall
  world/lighting.js       light rig with moods: normal / alarm / blackout
  world/effects.js        glass shards + slippery liquid puddles
  world/screens.js        Director order screen, analysis computer screen
  world/whiteboard.js     drawable whiteboard
  world/textures.js       procedural placeholder textures
  props/propModels.js     placeholder prop models + collision shapes
  props/propSystem.js     prop spawning, impact sounds, breaking
  player/playerController.js  first-person capsule controller
  player/grabSystem.js    grab / carry / rotate / throw + interactables
  audio/sfx.js            procedural Web Audio sound effects (3D positioned)
  ui/hud.js, hud.css      minimal HUD, pause / start overlay
```

To add a prop, add an entry to `props.data.js` and place it in `lab.layout.js`. If it needs a new shape, add a model to `propModels.js`.
To add furniture, add a function to `FURNITURE` in `furniture.js` and reference it from the layout.

`window.labzero.tick(dt)` steps the game manually. It's used for automated testing in the browser console.

## Phase status

**Phase 1 is done:** lab room, test chamber, glass wall, first-person movement, grabbing and throwing.

What works:
- Main Lab with ingredient shelves (40+ glowing specimen jars), cold fridge, Virus Machine, centrifuge, microscope, analysis computer, injector station, Director order screen, emergency button, drawable whiteboard, 4 locked doors (Storage, Security, Generator, Airlock) and an air vent.
- Test Chamber behind the glass: padded walls, warm lighting, 2 beds, 2 chairs, table, mirror, TV, CCTV cameras, gas vents, speaker, robotic arm, airlock door, A/B subject floor markers and a ball.
- Glass wall: 4 transmissive glass panes, steel mullions with bolts, fingerprints and breath fog, pass-through hatch, stencils. A solid collider with its own impact sound.
- Movement: walk, sprint, crouch, jump with buffer and coyote time, head bob, footsteps, landing sounds.
- Grab system: velocity-driven carrying (held items still collide with the world), scroll distance, rotate, charged throw that inherits your movement. Heavy items lag behind, and the 80 kg gas tank is too heavy to carry alone.
- Physics comedy: glass jars, beakers and mugs shatter into shards and spill glowing puddles that make you slip. The rubber duck squeaks, and the ball bounces.
- Alarm mode (emergency button): red pulsing lights and a siren.
- Rendering takes about 6.5 ms per frame at 1024×768 on an RTX laptop GPU, and physics about 0.15 ms.

Known gaps and placeholders, all planned for later phases:
- Machines and doors only show a "coming in Phase N" message.
- The glass reflects a generic environment map, not real-time reflections. True reflections are expensive and planned for polish (Phase 10).
- The glass doesn't crack yet (Phase 6).
- Models and textures are procedural placeholders, and sounds are synthesized.
