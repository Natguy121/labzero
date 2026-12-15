// Shared life cycle of a mutation on a subject.
//
// A mutation module extends this and provides:
//   * grow()      generator: buildup -> emergence -> final form -> personality change
//   * shrink()    generator: how it goes away again
//   update(dt, t) every frame, after the rig has been posed
//   end()         remove everything instantly (reset)
//   weights       extra idle behaviors { name: weight } once it is fully grown
//   allows(name)  false = this normal behavior is impossible with this body
//   pose(p, base) optional: change the body pose before it is applied
// Optional hooks: onSaid(dur), onAte(food), onPower()
import { STAGES, MUTATIONS } from '../../data/mutations.data.js';

export class Mutation {
  constructor(subject, id, virus) {
    this.s = subject;
    this.w = subject.sys;
    this.def = MUTATIONS[id];
    this.virus = virus;
    this.stage = 0; // index into STAGES
    this.grown = false;
    this.leaving = false;
    this.t = 0;
    const c = this.w.game.cfg.mutation;
    this.size = c.doseSize[virus.settings.dose];
    this.pace = c.tempPace[virus.settings.temp]; // hot mutations grow faster
    this.life = c.life * c.doseLife[virus.settings.dose];
  }

  get g() { return this.w.game; }
  get weights() { return {}; }
  allows() { return true; }

  setStage(i) {
    this.stage = i;
    this.w.game.events.emit('mutationStage', { subject: this.s, mutation: this, stage: STAGES[i] });
  }

  /** Wait that follows the virus temperature. */
  * hold(t) { yield* this.s.wait(t / this.pace); }

  shake(k) { this.g.shake(this.s.headWorld(), k); }

  * fullGrowth() {
    this.setStage(1);
    yield* this.s.getUp();
    yield* this.grow();
    this.grown = true;
    this.g.research.mutated(this.def.id, this.s, this.virus);
    this.g.events.emit('mutationGrown', { subject: this.s, mutation: this });
  }

  tick(dt) {
    this.t += dt;
    if (this.grown && !this.leaving) this.life -= dt;
    this.update(dt, this.w.time);
  }
}
