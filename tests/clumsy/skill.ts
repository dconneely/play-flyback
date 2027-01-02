/** How well a simulated player handles the keys, and the mistakes that follow from it. */

import { NUDGE, NUDGE_STEPS } from "../../src/input.ts";
import { DT } from "../../src/sim/sim.ts";
import type { Input } from "../../src/sim/types.ts";

/** Guesses at a person, not measurements of one. Compare sections and versions, not single values. */
export const SKILLS = {
  good: { lag: 0.06, react: 0.05, look: 0.15, miss: 0.15, turn: 0.08, think: 0.25 },
  average: { lag: 0.1, react: 0.12, look: 0.25, miss: 0.25, turn: 0.12, think: 0.5 },
  poor: { lag: 0.16, react: 0.25, look: 0.4, miss: 0.4, turn: 0.2, think: 0.9 },
};
export type SkillName = keyof typeof SKILLS;
/**
 * `lag`: seconds by which the keys trail the eye. `react`: seconds late on a cue that can be seen
 * coming. `look`: seconds to take in the picture. `miss`: standard deviation of the place aimed at. `turn`: the same for direction, in radians. `think`: seconds to
 * choose a way.
 */
export type Skill = (typeof SKILLS)[SkillName];

/** Repeatable random numbers, so that two versions of a level meet the same mistakes. */
export class Luck {
  private state: number;

  constructor(seed: number) {
    this.state = Math.imul(seed + 1, 2654435761) >>> 0;
  }

  private next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  }

  /** A normally distributed number with a mean of 0 and a standard deviation of 1. */
  normal(): number {
    return Math.sqrt(-2 * Math.log(this.next() + 1e-12)) * Math.cos(2 * Math.PI * this.next());
  }
}

/** Turns steering into keys: on or off, in eight directions, late, and a little wrong. */
export class Keys {
  private readonly skill: Skill;
  private readonly luck: Luck;
  private readonly late: Partial<Input>[] = [];
  private step = 0;
  private owed = 0;
  private on = false;
  private held = 0;
  private turn = 0;

  constructor(skill: Skill, luck: Luck) {
    this.skill = skill;
    this.luck = luck;
  }

  press(input: Partial<Input>): Partial<Input> {
    let { mx = 0, mz = 0 } = input;
    const wanted = Math.min(1, Math.hypot(mx, mz));
    // A key has no half speed, so a slower one is made of taps.
    if (this.step % 4 === 0) {
      this.owed = wanted < 0.15 ? 0 : Math.min(1.5, this.owed + wanted);
      this.on = this.owed >= 0.9;
      if (this.on) this.owed--;
    }
    if (this.step++ % 15 === 0) this.turn = this.luck.normal() * this.skill.turn;
    if (this.on && wanted > 0) {
      const eighth = Math.PI / 4;
      const angle = Math.round((Math.atan2(mz, mx) + this.turn) / eighth) * eighth;
      this.held = input.jump ? NUDGE_STEPS : this.held + 1;
      const pace = Math.min(1, NUDGE + ((1 - NUDGE) * this.held) / NUDGE_STEPS);
      [mx, mz] = [Math.cos(angle) * pace, Math.sin(angle) * pace];
    } else {
      this.held = mx = mz = 0;
    }
    this.late.push({ ...input, mx, mz });
    return this.late.length > this.skill.lag / DT ? this.late.shift()! : {};
  }
}
