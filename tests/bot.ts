/** A scripted player: it can do only what a person can, through the same input. */

import { DT, Sim } from "../src/sim/sim.ts";
import type { EventName, Input, Level, Vec } from "../src/sim/types.ts";

/** What stands between a script and the controls: nothing here, and mistakes in `tests/clumsy/`. */
export const hands = {
  /** Changes the steering that a script asks for. */
  steer: (_sim: Sim, input: Partial<Input>): Partial<Input> => input,
  /** How far from the intended place the script aims, on each axis. */
  miss: (_sim: Sim): number => 0,
  /** Seconds before the player acts on something it was waiting for. */
  react: (_sim: Sim): number => 0,
  /** Called after every step. */
  after: (_sim: Sim): void => {},
};

export class Bot {
  readonly sim: Sim;
  readonly seen = new Map<EventName, number>();
  private power = false;
  /** Asked on every tick whether to jump, for hazards that come at the player. */
  reflex: (sim: Sim) => boolean = () => false;

  constructor(level: Level) {
    this.sim = new Sim(level);
  }

  private where(): string {
    const p = this.sim.player;
    return `x ${p.x.toFixed(2)} y ${p.y.toFixed(2)} f ${this.sim.forward.toFixed(2)}, ${this.sim.level.status(this.sim)}, t ${this.sim.time.toFixed(1)}`;
  }

  private tick(input: Partial<Input>, deadly = true): void {
    this.sim.step({ mx: 0, mz: 0, jump: false, power: this.power, ...input });
    for (const e of this.sim.events) this.seen.set(e, (this.seen.get(e) ?? 0) + 1);
    hands.after(this.sim);
    if (deadly && this.sim.events.includes("die")) throw new Error(`died at ${this.where()}`);
  }

  /** Holds or releases the power, for a machine whose power is held. */
  hold(on: boolean): this {
    this.power = on;
    return this;
  }

  wait(seconds: number): this {
    for (let t = 0; t < seconds; t += DT) this.tick({});
    return this;
  }

  until(what: string, test: (sim: Sim) => boolean, limit = 20): this {
    for (let t = 0; t < limit; t += DT) {
      if (test(this.sim)) return this.wait(hands.react(this.sim));
      this.tick({});
    }
    throw new Error(`waited too long for ${what} at ${this.where()}`);
  }

  /** Turns to face a direction without going far. */
  face(x: number, f: number): this {
    this.tick({ mx: x, mz: -f });
    return this.wait(0.1);
  }

  /** Presses the power once, optionally while steering. */
  press(x = 0, f = 0): this {
    const length = Math.hypot(x, f) || 1;
    this.tick({ mx: x / length, mz: -f / length, power: true });
    this.tick({ mx: x / length, mz: -f / length, power: false });
    return this;
  }

  /** Steers to a point, jumping at once if asked. */
  go(
    x: number,
    f: number,
    options: { jump?: boolean; within?: number; limit?: number } = {},
  ): this {
    const { jump = false, within = 0.25, limit = 12 } = options;
    x += hands.miss(this.sim);
    f += hands.miss(this.sim);
    for (let t = 0; t < limit; t += DT) {
      const p = this.sim.player;
      const dx = x - p.x;
      const dz = -f - p.z;
      const distance = Math.hypot(dx, dz);
      if (this.sim.cleared) return this;
      if (distance < within && p.grounded) return this;
      const pace = Math.min(1, distance / (0.9 * p.speed)) / (distance || 1);
      const jumping = (jump && t < 0.5) || this.reflex(this.sim);
      this.tick(hands.steer(this.sim, { mx: dx * pace, mz: dz * pace, jump: jumping }));
    }
    throw new Error(`did not reach x ${x} f ${f}; at ${this.where()}`);
  }

  jump(x: number, f: number, within = 0.4): this {
    return this.go(x, f, { jump: true, within });
  }

  /** Follows points in order. */
  path(...points: [number, number][]): this {
    for (const [x, f] of points) this.go(x, f);
    return this;
  }

  /** Runs with a policy that chooses each tick's input. */
  drive(what: string, policy: (sim: Sim) => Partial<Input> | null, limit = 30): this {
    for (let t = 0; t < limit; t += DT) {
      const input = policy(this.sim);
      if (input === null) return this;
      this.tick(hands.steer(this.sim, input), false);
    }
    throw new Error(`did not finish ${what} at ${this.where()}`);
  }

  get result(): { cleared: boolean; bits: number; deaths: number } {
    return { cleared: this.sim.cleared, bits: this.sim.bitsTaken, deaths: this.sim.deaths };
  }
}

export const COMPLETE = { cleared: true, bits: 8, deaths: 0 };

/**
 * A policy for the ZX81's mazes: go to the nearest bit, then the exit, by a route that keeps clear
 * of the packs, and run away when there is none.
 */
export function dodge(
  map: readonly string[],
  speed: (sim: Sim) => boolean = packNear,
  /** Where to go, or null when done. An open gate can be walked through. */
  targets: (sim: Sim) => { to: Vec[]; open: boolean } | null = bitsThenExit,
) {
  const columns = map[0].length;
  const cellAt = (x: number, z: number) => ({
    c: Math.round(x / 3 + (columns - 1) / 2),
    r: Math.round(z / 3 + map.length - 2),
  });
  const key = (c: number, r: number) => r * columns + c;
  return (sim: Sim): Partial<Input> | null => {
    const wanted = targets(sim);
    if (sim.cleared || !wanted) return null;
    if (sim.deaths > 0) throw new Error(`caught at f ${sim.forward.toFixed(1)}`);
    const p = sim.player;
    const packs = sim.level.boxes.filter((b) => b.color === "pack");
    const danger = (c: number, r: number, reach: number) =>
      packs.some((b) => {
        const at = cellAt(b.x, b.z);
        return Math.abs(at.c - c) + Math.abs(at.r - r) <= reach;
      });
    const here = cellAt(p.x, p.z);
    const goals = new Set(
      wanted.to.map((b) => {
        const { c, r } = cellAt(b.x, b.z);
        return key(c, r);
      }),
    );
    const search = (reach: number) => {
      const from = new Map<number, number>([[key(here.c, here.r), -1]]);
      const queue = [here];
      let last = here;
      for (let cell = queue.shift(); cell; cell = queue.shift()) {
        last = cell;
        if (goals.has(key(cell.c, cell.r))) break;
        for (const [dc, dr] of [
          [0, -1],
          [1, 0],
          [-1, 0],
          [0, 1],
        ]) {
          const [c, r] = [cell.c + dc, cell.r + dr];
          const tile = map[r]?.[c];
          if (
            !tile ||
            (wanted.open ? "#" : "#G").includes(tile) ||
            from.has(key(c, r)) ||
            danger(c, r, reach)
          )
            continue;
          from.set(key(c, r), key(cell.c, cell.r));
          queue.push({ c, r });
        }
      }
      let step = key(last.c, last.r);
      const found = goals.has(step);
      while (from.get(step) !== key(here.c, here.r) && from.get(step) !== -1)
        step = from.get(step)!;
      return { found, step };
    };
    const tries = [4, 3, 2].map(search);
    const { step } = tries.find((t) => t.found) ?? tries[1];
    const x = ((step % columns) - (columns - 1) / 2) * 3;
    const z = -(map.length - 2 - Math.floor(step / columns)) * 3;
    const [dx, dz] = [x - p.x, z - p.z];
    const distance = Math.hypot(dx, dz) || 1;
    return { mx: dx / distance, mz: dz / distance, power: speed(sim) };
  };
}

/** Looks in SLOW and runs in FAST while a pack is close. */
function packNear(sim: Sim): boolean {
  const p = sim.player;
  return sim.level.boxes.some((b) => b.color === "pack" && Math.hypot(b.x - p.x, b.z - p.z) < 12);
}

function bitsThenExit(sim: Sim): { to: Vec[]; open: boolean } {
  const left = sim.level.bits.filter((b) => !b.taken);
  return { to: left.length ? left : [sim.level.exit], open: false };
}
