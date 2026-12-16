// Tiny event bus. Systems announce what happened; others decide whether to care.
// Events so far: glassTap, glassHit, jarBroken, alarmOn, alarmOff, kindWords, teasing,
// playerWave, musicCalm, musicFunky, musicOff, foodDelivered, toyDelivered,
// scanned, virusMade, injected, mutationGrown, headTruce, spiderFrozen, powerOn (these also tick off tasks, see data/nights.data.js).
export class Events {
  constructor() { this.map = new Map(); }

  on(type, fn) {
    if (!this.map.has(type)) this.map.set(type, []);
    this.map.get(type).push(fn);
  }

  emit(type, data = {}) {
    for (const fn of this.map.get(type) || []) fn(data, type);
    for (const fn of this.map.get('*') || []) fn(data, type);
  }
}
