// What has to be done each night. A task is ticked when its event (core/events.js)
// has happened `count` times that night (default once).
//
// on    event name
// test  optional check on the event data
// After the last night in the list, all nights except the first are repeated.

const has = (...ids) => ({ virus }) => ids.every((id) => virus.ingredients.includes(id));
const grew = (id) => ({ mutation }) => mutation.def.id === id;

export const NIGHTS = [
  {
    title: 'ORIENTATION', hint: 'Hint: try pure Twin Cell first.',
    tasks: [
      { id: 'scan', text: 'Scan something on the computer', on: 'scanned' },
      { id: 'mix', text: 'Mix a virus', on: 'virusMade' },
      { id: 'inject', text: 'Inject a volunteer', on: 'injected' },
      { id: 'double', text: 'Grow a Double Head', on: 'mutationGrown', test: grew('doubleHead') },
    ],
  },
  {
    title: 'EIGHT LEGS GOOD', hint: 'Hint: Glitch Goo is in the fridge. Mix it cold.',
    tasks: [
      { id: 'feed', text: 'Send a snack through the hatch', on: 'foodDelivered' },
      { id: 'mix', text: 'Mix Spider Extract + Glitch Goo', on: 'virusMade', test: has('spiderExtract', 'glitchGoo') },
      { id: 'spider', text: 'Grow a Glitch Spider', on: 'mutationGrown', test: grew('glitchSpider') },
      { id: 'freeze', text: 'Freeze it with the flashlight', on: 'spiderFrozen' },
    ],
  },
  {
    title: 'OVERTIME', hint: 'Hint: every head wants its own snack.',
    tasks: [
      { id: 'mix', text: 'Mix viruses', on: 'virusMade', count: 2 },
      { id: 'inject', text: 'Inject volunteers', on: 'injected', count: 2 },
      { id: 'truce', text: 'Feed both heads of a Double Head', on: 'headTruce' },
      { id: 'power', text: 'Reboot the main power', on: 'powerOn' },
    ],
  },
];

export const nightData = (n) => (n <= NIGHTS.length ? NIGHTS[n - 1] : NIGHTS[1 + (n - NIGHTS.length - 1) % (NIGHTS.length - 1)]);
