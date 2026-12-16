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

## Play on a phone

1. Close the normal LabZero window if it is open, then double-click **`start-phone.bat`** on the computer.
2. If Windows asks about the firewall, allow it. Choose only networks you trust.
3. Connect the phone to the same Wi-Fi and open the address shown in the window (like `http://192.168.x.x:5173/`).
4. Hold the phone sideways. On iPhone, Share > Add to Home Screen gives you full screen.

The left thumb moves (push far to sprint), dragging on the right looks around, and buttons appear for whatever you look at.
You can drag while holding a button, for example to aim while charging a throw.
Phones get lighter graphics: no shadows, and a less sharp picture if it runs slowly. Change this under `touch` in the config.

## Accounts

Sign in or create an account on the start screen. An account saves discoveries: scanned ingredients, hidden effects, mutations and the virus log.
The same account works on the computer and the phone, and progress from both is combined.
Without an account, progress stays in that browser. A new account takes over what you found as a guest.

- Accounts live in `server-data/accounts.json` on your computer. Git ignores that folder. Back it up if you care about it.
- Passwords are stored as salted PBKDF2 hashes, never as text. There is no password reset or account deletion screen yet.
- Over Wi-Fi, the phone connection is plain HTTP, so passwords are **not encrypted on the way**. Use a trusted network and a password you don't use anywhere else.
- It is made for your home network. Don't open it to the internet like this.

## Controls (computer)

| Key | Action |
|---|---|
| WASD / mouse | Move / look |
| Shift · Space · Ctrl or C | Sprint · jump · crouch |
| E or LMB | Grab a prop / use a machine, button or door |
| LMB (hold, release) | Charge and throw the held prop |
| E or RMB | Drop |
| Mouse wheel · R | Hold distance · rotate held prop 45° |
| Whiteboard: LMB · RMB · Q | Draw · erase · change pen colour |
| G | Wave at the subjects |
| F | Flashlight on / off while holding it |
| Q | Second option when one is shown (tease on the intercom, change snack) |
| H · F3 · P | Controls panel · debug info · reset all props |
| Esc | Pause |

## Tech

- **Three.js r170** for rendering and **cannon-es 0.20** for physics, as plain ES modules with no build step.
- `serve.ps1` compiles and runs `server/LabServer.cs`, a small server for the game files and accounts. It uses only what Windows includes, because Node.js isn't installed.
  Only `index.html` and `src/` are ever sent to players.
  Phase 5 (multiplayer) **will need Node.js** for the authoritative game server.

## Project structure

```
src/
  config/game.config.js   ALL tunable numbers + key bindings
  data/lab.layout.js      map: rooms, walls, furniture placement, props, shelf fills
  data/props.data.js      grabbable prop definitions (mass, surface, breakable, liquid…)
  core/physics.js         cannon-es world: fixed step, interpolation, collision groups
  core/input.js           keyboard/mouse/touch state + pointer lock, action-based bindings
  core/account.js         signing in and saving progress (guests: in the browser)
  ui/accountPanel.js      account box on the start screen
  ui/touch.js             joystick, look and action buttons (built from the [E] hints)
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
  core/events.js          event bus: glass taps, alarms, deliveries (what subjects react to)
  data/subjects.data.js   Bruno and Vera: looks, personality, reactions, all dialogue
  data/intercom.data.js   what players say over the intercom
  subjects/subjectRig.js  jointed procedural body + animated face
  subjects/poses.js       poses, gestures and facial expressions
  subjects/behaviors.js   behavior registry (one generator function per behavior)
  subjects/subject.js     one subject: meters, needs, memory, walking, holding things
  subjects/subjectSystem.js  perception, choosing behaviors, reactions, teaming up
  subjects/nav.js         pathfinding on the chamber floor
  subjects/infections.js  first symptoms and side effects of a virus
  subjects/rigHead.js     a complete expressive head (Double Head uses two)
  subjects/mutations/     base.js (life cycle), doubleHead.js, glitchSpider.js
  data/mutations.data.js  mutation recipes, counters and dialogue
  data/nights.data.js     tasks for each night
  lab/shift.js            ticks tasks off and starts the next night
  lab/power.js, flashlight.js  breaker panel, flashlight
  ui/tracker.js           mutation progress on the HUD
  data/ingredients.data.js  ingredients, clashes, machine settings, side effects
  lab/virology.js         the crafting rules (pure functions, reusable on a server)
  lab/virusMachine.js     the Virus Machine
  lab/virusCreature.js    the virus as an animated creature
  lab/stations.js         fridge, microscope, analysis computer
  lab/injector.js         injector station, robot arm, aiming
  lab/research.js         discoveries and virus log
  lab/stock.js, dock.js   jar restocking; spots that hold a prop in place
  player/playerEffects.js temporary effects on the player
  ui/screens.js, screenFx.js  microscope / aiming / naming views; goo and glitch overlays
  ui/speech.js            speech bubbles
  audio/music.js          chamber radio
  audio/sfx.js            procedural Web Audio sound effects (3D positioned)
  ui/hud.js, hud.css      minimal HUD, pause / start overlay
```

To add a prop, add an entry to `props.data.js` and place it in `lab.layout.js`. If it needs a new shape, add a model to `propModels.js`.
To add furniture, add a function to `FURNITURE` in `furniture.js` and reference it from the layout.

To add a subject behavior, add a function to `BEHAVIORS` in `behaviors.js` and give it a weight per subject in `subjects.data.js`.
To add a line or change a reaction, edit only `subjects.data.js`.

To add a mutation, add its recipe to `mutations.data.js`, write a class that extends `Mutation` in `subjects/mutations/`, and list it in `MUTATION_CLASSES` in `subject.js`.
To add an ingredient, add it to `ingredients.data.js` and give it a symptom with the same id in `infections.js`.

`window.labzero.tick(dt, render)` steps the game manually. It's used for automated testing in the browser console.

To add an action with its own key, put it in the hint as `[X] Label` and add the key to `ACTIONS` in `ui/touch.js`, so phones get a button.

To add or change a night, edit `data/nights.data.js`. Each task waits for an event and is ticked when it happens.

## Phase status

**Nights (early version of Phase 7):** each night has four tasks, shown in the corner and on the big screen. Finished tasks get a check; when all are done the next night starts. Nights 1 to 3 have their own tasks, and later nights repeat those of 2 and 3. The night is saved with your progress. Not yet: client orders, money, upgrades, time limits and rising difficulty.

**Phase 4 is done:** the first two real mutations, each with five animated stages (warning, buildup, emergence, final form, personality change).

- **Double Head** (Twin Cell): a second head with its own hair, mood and dialogue. The heads argue, fight over steering and fall over. Load ingredients in the Virus Machine and both heads judge the mix: one always tells the truth, the other always lies. Counter: one snack for each head.
- **Glitch Spider** (Spider Extract + Glitch Goo): four glitching legs that climb walls and ceilings, teleport short distances, web the glass and step through it for two seconds. The legs sometimes fail and drop the subject. Counters: the flashlight freezes it, rebooting the main power calms it.
- Both can grow on one subject. A mutation lasts about 2.5 to 5.5 minutes, then wears off.
- New equipment: flashlight (F while holding it) and the main power breaker, both by the right wall.
- Not yet: antidotes and real escapes (Phase 6), the other 16 core mutations and special hybrid behavior (Phase 8). The power breaker moves to the generator room in Phase 9.

**Phase 3 is done:** ingredients, Virus Machine, injector.

- 4 ingredients as physical jars: Twin Cell, Spider Extract, Frog Jelly (shelves) and the rare Glitch Goo (fridge). Each has its own spill hazard: slippery, sticky, bouncy, glitchy. Used jars are restocked after a while.
- Virus Machine: 3 slots (first ingredient is strongest), temperature, spin, dose, MIX. Too much heat triggers a warning; press the button again to vent, or it explodes and covers you in goo.
- Finished viruses come out as a vial you can name. The microscope shows the virus as a creature that hints at its effects. The analysis computer scans anything and keeps a virus log.
- Injector: load a vial, connect it to the robot arm console, aim through the arm camera, fire when the ring is small. Misses land in the furniture.
- Trust decides how subjects react to the arm: walk up, keep their distance, or run.
- Injected subjects show temporary symptoms for about 20 to 90 seconds. Injecting also reveals each ingredient's hidden effect.
- Viruses that get on you cause short effects: double vision, super speed, high jumps, screen glitches.
- Not yet: hitting teammates (Phase 5), the 4th machine slot (Phase 7), the other ingredients (Phase 8).

**Phase 2 is done:** Bruno and Vera live in the test chamber.

- Idle and social behaviors: wander, sit, sleep, stretch, knock, wave, point, complain, ask for food, play ball, chat, look in the mirror, watch TV, watch the player, dance, hide.
- Hidden meters (trust, stress, stability) and needs (hunger, tiredness, boredom). Press F3 to see them.
- They react to glass taps, objects thrown at the glass, broken jars, the alarm, the intercom, waving, music, food and toys. Vera counts what you do.
- They react to each other: jealousy over food, laughing at ball hits, conversations, and teaming up against you when both have low trust.
- Lab equipment: intercom and radio console by the glass, snack machine by the Storage door, working delivery hatch.
- Voices are babble sounds with speech bubbles.

**Phase 1 is done:** lab room, test chamber, glass wall, first-person movement, grabbing and throwing.

What works:
- Main Lab with ingredient shelves (40+ glowing specimen jars), cold fridge, Virus Machine, centrifuge, microscope, analysis computer, injector station, Director order screen, emergency button, drawable whiteboard, 4 locked doors (Storage, Security, Generator, Airlock) and an air vent.
- Test Chamber behind the glass: padded walls, warm lighting, 2 beds, 2 chairs, table, mirror, TV, CCTV cameras, gas vents, speaker, robotic arm, airlock door, A/B subject floor markers and a ball.
- Glass wall: 4 clear glass panes, steel mullions with bolts, fingerprints and breath fog, pass-through hatch, stencils. A solid collider with its own impact sound.
- Movement: walk, sprint, crouch, jump with buffer and coyote time, head bob, footsteps, landing sounds.
- Grab system: velocity-driven carrying (held items still collide with the world), scroll distance, rotate, charged throw that inherits your movement. Heavy items lag behind, and the 80 kg gas tank is too heavy to carry alone.
- Physics comedy: glass jars, beakers and mugs shatter into shards and spill glowing puddles that make you slip. The rubber duck squeaks, and the ball bounces.
- Alarm mode (emergency button): red pulsing lights and a siren.
- Rendering takes about 6.5 ms per frame at 1024×768 on an RTX laptop GPU, and physics about 0.15 ms.

Known gaps and placeholders, all planned for later phases:
- The doors are locked and the centrifuge does nothing yet.
- The glass reflects a generic environment map, not real-time reflections. True reflections are expensive and planned for polish (Phase 10).
- The glass doesn't crack yet (Phase 6).
- Models and textures are procedural placeholders, and sounds are synthesized.
