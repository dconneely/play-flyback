/**
 * A player who has not seen the ZX81's mazes before. It knows only the passages it has looked
 * along, stops to think where they meet, and loses its place while the picture is off.
 */

import { CELL, cellCentre, MAPS, zx81 } from "../../src/sim/levels/zx81.ts";
import { DT, Sim, SPEED } from "../../src/sim/sim.ts";
import type { Input, Side } from "../../src/sim/types.ts";
import { Keys, Luck } from "./skill.ts";
import type { Skill } from "./skill.ts";

export interface Visit {
  finished: boolean;
  caught: number;
  drained: number;
  seconds: number;
}

const WAYS = [
  [0, -1],
  [1, 0],
  [-1, 0],
  [0, 1],
];
/** A pack this many cells away can be seen over the walls. */
const IN_SIGHT = 6;

export function explore(side: Side, skill: Skill, seed: number): Visit {
  const map = MAPS[side];
  const columns = map[0].length;
  const sim = new Sim(zx81(side));
  const { level, player: p } = sim;
  const luck = new Luck(seed);
  const keys = new Keys(skill, luck);
  const cellAt = (v: { x: number; z: number }) =>
    (Math.round(v.z / CELL) + map.length - 2) * columns + Math.round(v.x / CELL) + (columns - 1) / 2;
  const centre = (cell: number) => cellCentre(map, cell % columns, Math.floor(cell / columns));
  const tile = (cell: number) => map[Math.floor(cell / columns)]?.[cell % columns] ?? "#";
  const around = (cell: number) =>
    WAYS.map(([c, r]) => cell + r * columns + c).filter((next) => tile(next) !== "#");
  const gates = level.boxes.filter((b) => b.color === "gate");
  const shut = (cell: number) => gates.some((g) => g.solid && cellAt(g) === cell);
  // In the order they are met, as the gates are.
  const plates = [...map.join("")].flatMap((t, cell) => (t === "P" ? [cell] : [])).reverse();
  const packs = level.boxes.filter((b) => b.color === "pack");
  const apart = (a: number, b: number) =>
    Math.abs((a % columns) - (b % columns)) +
    Math.abs(Math.floor(a / columns) - Math.floor(b / columns));

  const known = new Set<number>();
  const looked = new Set<number>();
  /** Where the last life ended, to try another way this time. */
  let feared = -1;
  /** Where the player believes it is. */
  let at = { x: p.x, z: p.z };
  let slip = 1;
  let route: number[] = [];
  /** The cell before the first of the route. */
  let previous = -1;
  let dashing = false;
  let blind = false;
  let pause = 0;
  let sinceLook = 0;
  let chased = false;
  const visit: Visit = { finished: false, caught: 0, drained: 0, seconds: 0 };

  const look = (here: number) => {
    looked.add(here);
    known.add(here);
    for (const [c, r] of WAYS) {
      for (let cell = here + r * columns + c; tile(cell) !== "#"; cell += r * columns + c) {
        known.add(cell);
        if (shut(cell)) break;
      }
    }
  };
  const lairs = packs.map(cellAt);
  const loose = () => packs.some((b, i) => cellAt(b) !== lairs[i]);
  const nearest = () => Math.min(...packs.map((b) => apart(cellAt(b), cellAt(at))));

  /** The shortest known way to a cell that suits, without the first cell. */
  const find = (from: number, suits: (cell: number) => boolean, keepClear: number, open = false, wary = false) => {
    const cameFrom = new Map<number, number>([[from, -1]]);
    const queue = [from];
    for (let cell = queue.shift(); cell !== undefined; cell = queue.shift()) {
      if (cell !== from && suits(cell)) {
        const way: number[] = [];
        for (let c = cell; c !== from; c = cameFrom.get(c)!) way.unshift(c);
        return way;
      }
      for (const next of around(cell)) {
        if (cameFrom.has(next) || !known.has(next) || (!open && tile(next) === "G")) continue;
        if (wary && feared >= 0 && apart(feared, next) <= 1) continue;
        if (chased && packs.some((b) => apart(cellAt(b), next) <= keepClear)) continue;
        cameFrom.set(next, cell);
        queue.push(next);
      }
    }
    return null;
  };

  const choose = (here: number) => {
    dashing = false;
    const bits = new Set(level.bits.filter((b) => !b.taken).map(cellAt));
    const sparks = new Set(level.sparks.filter((s) => !s.taken).map(cellAt));
    const wants = (cell: number) =>
      bits.has(cell) ||
      (p.charge < 50 && sparks.has(cell)) ||
      (!looked.has(cell) && around(cell).some((next) => !known.has(next)));
    const exit = cellAt(level.exit);
    const way = (suits: (cell: number) => boolean) => {
      for (const keepClear of chased ? [3, 2, 1] : [0]) {
        const found = find(here, suits, keepClear, false, true) ?? find(here, suits, keepClear);
        if (found) return found;
      }
      return null;
    };
    const plan = way(wants) ?? way((cell) => cell === exit);
    if (plan) return plan;
    // On a plate, run for its gate in FAST before it shuts.
    const plate = plates.indexOf(here);
    if (plate >= 0 && known.has(cellAt(gates[plate]))) {
      const beyond = cellAt(gates[plate]) - columns;
      known.add(beyond);
      const run = find(here, (cell) => cell === beyond, 1, true);
      dashing = run !== null;
      if (run) return run;
    }
    // The farthest plate first, because the gates already passed are shut too.
    for (let i = plates.length - 1; i >= 0; i--) {
      const back = known.has(cellAt(gates[i])) && way((cell) => cell === plates[i]);
      if (back) return back;
    }
    // Nowhere to go, so away from the pack.
    const room = (cell: number) => Math.min(...packs.map((b) => apart(cellAt(b), cell)));
    let best = here;
    find(here, (cell) => (room(cell) > room(best) && (best = cell), false), 1);
    return best === here ? [] : (find(here, (c) => c === best, 1) ?? []);
  };

  const step = (input: Partial<Input>) => {
    sim.step({ mx: 0, mz: 0, jump: false, power: blind, ...input });
    visit.seconds += DT;
    if (sim.events.includes("die")) {
      if (p.charge <= 0) visit.drained++;
      else {
        visit.caught++;
        feared = cellAt(p);
      }
      route = [];
      blind = dashing = chased = false;
    }
  };

  while (!sim.cleared && visit.seconds < 900 && visit.caught + visit.drained < 10) {
    if (sim.dead > 0) {
      step({});
      at = { x: p.x, z: p.z };
      continue;
    }
    sinceLook += DT;
    if (!blind) {
      at = { x: p.x, z: p.z };
      look(cellAt(at));
    }
    const here = cellAt(at);
    const wasChased = chased;
    if (!blind) chased = loose() && nearest() <= IN_SIGHT;
    const middle = route.length ? centre(route[0]) : at;
    const from = previous >= 0 ? centre(previous) : middle;
    const beyond =
      (at.x - middle.x) * (middle.x - from.x) + (at.z - middle.z) * (middle.z - from.z) > 0;
    const arrived = beyond || Math.hypot(middle.x - at.x, middle.z - at.z) < 0.6;
    let corner = false;
    if (arrived && route.length) {
      const [cell, next] = route;
      route.shift();
      corner = next !== undefined && next - cell !== cell - previous && blind;
      previous = cell;
    }
    if (blind && (corner || !route.length)) {
      blind = false;
      sinceLook = 0;
    }
    const review = chased && (!wasChased || (arrived && !dashing));
    const barred = route.length > 0 && shut(route[0]);
    if (!blind && (!route.length || review || barred)) {
      const was = route[0];
      route = choose(here);
      previous = here;
      // A new way takes thought, and less of it in a hurry.
      if (route[0] !== was && around(here).length !== 2) {
        pause = Math.max(0, skill.think * (1 + luck.normal() / 2)) * (chased ? 0.5 : 1);
      }
    }
    if (pause > 0) {
      pause -= DT;
      step(keys.press({}));
      continue;
    }
    const straight = route.length > 1 && route[1] - route[0] === route[0] - here;
    const hurry = dashing || (chased && nearest() <= 3 && straight);
    if (!blind && hurry && sinceLook > skill.look) {
      blind = true;
      slip = 1 + luck.normal() * 0.1;
    }
    const to = route.length ? centre(route[0]) : at;
    const [dx, dz] = [to.x - at.x, to.z - at.z];
    const distance = Math.hypot(dx, dz) || 1;
    const input = keys.press({ mx: dx / distance, mz: dz / distance });
    step(input);
    if (blind) {
      const speed = SPEED * p.speed * slip * DT;
      at = { x: at.x + (input.mx ?? 0) * speed, z: at.z + (input.mz ?? 0) * speed };
    }
  }
  visit.finished = sim.cleared;
  return visit;
}
