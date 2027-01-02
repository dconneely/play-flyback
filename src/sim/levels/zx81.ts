/**
 * Sinclair ZX81. The processor draws the picture, so in SLOW mode most of its time goes on the
 * display; FAST mode computes at full speed with no picture. Holding the power runs the player at
 * FAST speed and blanks the screen, so the maze must be remembered.
 */

import { Plan } from "../plan.ts";
import type { Box, Level, Side, Vec } from "../types.ts";

const MAP_A = [
  "#############",
  "#E..#b..#..b#",
  "###.#.#.#.#.#",
  "#...#.#..M#.#",
  "#.###.###.#.#",
  "#.....#..b#.#",
  "#.###.#.###.#",
  "#b#.*.#.....#",
  "#.#.###.###.#",
  "#...#...*...#",
  "###.#.#####.#",
  "#b..........#",
  "#.###.#.###.#",
  "#...*.C.....#",
  "######G######",
  "######.######",
  "######.######",
  "######.######",
  "######.######",
  "######.....P#",
  "###########.#",
  "#b....*....C#",
  "######G######",
  "######.######",
  "######.######",
  "######.######",
  "######.######",
  "######.######",
  "######P######",
  "####b...b####",
  "####..S..####",
  "#############",
];

const MAP_B = [
  "###############",
  "#######E#######",
  "#######G#######",
  "#b...........b#",
  "#.###.###.###.#",
  "#.#...#.#...#.#",
  "#.#.###.###.#.#",
  "#...#.M...#...#",
  "###.#.###.#.###",
  "#b..#.....#..b#",
  "#.###.#.#.###.#",
  "#..C*.#.#.*...#",
  "#.###.#P#.###.#",
  "#.#...###...#.#",
  "#.#.#..M..#.#.#",
  "#b..#.###.#..b#",
  "###.#.###.#.###",
  "#.....#.#.....#",
  "#.###.#.#.###.#",
  "#.#b..#.#..b#.#",
  "#.#.###.###.#.#",
  "#......C......#",
  "#######S#######",
  "###############",
];
export const MAPS: Record<Side, readonly string[]> = { A: MAP_A, B: MAP_B };

export const CELL = 3;
export const FAST = 2.5;
const WALL = 2.6;
/** Seconds each gate stays open, nearest the start first: too short for SLOW. */
const OPEN: Record<Side, number[]> = { A: [1.9, 3.1], B: [10] };
/**
 * The speeds of the packs, the row at which the player is noticed, and the seconds before they
 * move. The pause also follows a crash, because side B's checkpoint is close to a pack.
 */
const PACKS: Record<Side, { speeds: number[]; notice: number; pause: number }> = {
  A: { speeds: [4.5], notice: 12, pause: 2 },
  B: { speeds: [3, 2.4], notice: 19, pause: 4 },
};

interface Gate {
  box: Box;
  plate: Box;
  seconds: number;
  left: number;
}

type Map2 = readonly string[];

export function cellCentre(map: Map2, column: number, row: number): Vec {
  const middle = (map[0].length - 1) / 2;
  return { x: (column - middle) * CELL, y: 0, z: -(map.length - 2 - row) * CELL };
}

function cellOf(map: Map2, v: { x: number; z: number }): [number, number] {
  const middle = (map[0].length - 1) / 2;
  return [Math.round(v.x / CELL + middle), Math.round(v.z / CELL + map.length - 2)];
}

/** The next cell on a shortest path, or the start when there is none. */
export function nextCell(
  map: Map2,
  from: [number, number],
  to: [number, number],
): [number, number] {
  const key = (c: number, r: number) => r * map[0].length + c;
  const cameFrom = new Map<number, [number, number]>([[key(...to), to]]);
  const queue: [number, number][] = [to];
  for (let cell = queue.shift(); cell; cell = queue.shift()) {
    const [c, r] = cell;
    if (c === from[0] && r === from[1]) return cameFrom.get(key(c, r)) ?? from;
    for (const [dc, dr] of [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ]) {
      const [nc, nr] = [c + dc, r + dr];
      const tile = map[nr]?.[nc];
      if (tile === undefined || tile === "#" || cameFrom.has(key(nc, nr))) continue;
      cameFrom.set(key(nc, nr), cell);
      queue.push([nc, nr]);
    }
  }
  return from;
}

export function zx81(side: Side = "A"): Level {
  const MAP = MAPS[side];
  const columns = MAP[0].length;
  // The ZX81's own codes for L and E, not ASCII's.
  const plan = new Plan(side === "A" ? 0x31 : 0x2a);
  const near = (row: number) => (MAP.length - 2 - row) * CELL - CELL / 2;
  plan.box(0, -1, near(MAP.length - 1), columns * CELL, 1, MAP.length * CELL, "floor", {
    pattern: "check",
  });

  const plates: Box[] = [];
  const gateBoxes: Box[] = [];
  let start = plan.at(0, 0, 0);
  let exit = start;
  const lairs: Vec[] = [];
  // From the near end, so that bits, gates and checkpoints are in the order they are met.
  for (let row = MAP.length - 1; row >= 0; row--) {
    let run = 0;
    for (let column = 0; column <= columns; column++) {
      const tile = MAP[row][column];
      const { x, z } = cellCentre(MAP, column, row);
      if (tile === "#") {
        run++;
        continue;
      }
      if (run > 0) {
        const w = run * CELL;
        plan.box(x - CELL / 2 - w / 2, 0, near(row), w, WALL, CELL, "wall");
        run = 0;
      }
      if (tile === "S") start = { x, y: 0, z };
      if (tile === "E") exit = { x, y: 1.2, z };
      if (tile === "M") lairs.push({ x, y: 0, z });
      if (tile === "b") plan.bit(x, 0, -z);
      if (tile === "*") plan.spark(x, 0, -z);
      if (tile === "C") plan.checkpoint(x, 0, -z, CELL);
      if (tile === "P") {
        const plate = plan.box(x, 0, -z - 1.1, 2.2, 0.06, 2.2, "wall", { solid: false });
        plate.pattern = "stripes";
        plates.push(plate);
      }
      if (tile === "G") {
        gateBoxes.push(plan.box(x, 0, -z - 0.4, CELL, WALL, 0.8, "gate", { pattern: "dots" }));
      }
    }
  }
  const gates: Gate[] = gateBoxes.map((box, i) => ({
    box,
    plate: plates[i],
    seconds: OPEN[side][i],
    left: 0,
  }));
  const packs = lairs.map((v) =>
    plan.box(v.x, 0, -v.z - 0.9, 2.2, 1.9, 1.8, "pack", { solid: false }),
  );

  if (side === "A") {
    plan.hint(-3, 5, "{POWER} HELD IS FAST MODE: MORE SPEED, NO PICTURE");
    plan.hint(5, 25, "THE PLATE OPENS THE GATE BRIEFLY. LOOK, THEN GO IN FAST");
    plan.hint(25, 50, "THIS TIME THERE IS A CORNER. REMEMBER IT");
    plan.hint(50, 64, "THE 16K RAM PACK IS LOOSE. IF IT TOUCHES YOU, YOU CRASH");
    plan.hint(64, 100, "THE WAY OUT IS TOP LEFT");
  } else {
    plan.hint(-3, 12, "TWO RAM PACKS THIS TIME. GO ROUND, NOT BACK");
    plan.hint(12, 36, "THE PLATE IS IN THE MIDDLE. THE GATE IT OPENS IS NOT");
    plan.hint(36, 80, "LEARN THE WAY FROM THE PLATE TO THE GATE BEFORE YOU PRESS IT");
  }

  const { speeds, notice, pause } = PACKS[side];
  const fresh = () => ({ hunting: false, pause, at: lairs.map(({ x, z }) => ({ x, z })) });
  let state = fresh();
  let blank = false;

  return {
    id: "zx81",
    start,
    exit,
    killY: -8,
    // Slower than elsewhere, because finding the way takes time.
    drain: 1,
    ...plan.parts,
    get blank() {
      return blank;
    },
    update(sim, input, dt) {
      const p = sim.player;
      if (input.power !== blank) sim.emit("mode");
      blank = input.power;
      if (blank) p.speed = FAST;

      for (const gate of gates) {
        const on = Math.abs(p.x - gate.plate.x) < 1.3 && Math.abs(p.z - gate.plate.z) < 1.3;
        if (on && gate.left < gate.seconds - 0.1) sim.emit("gate");
        gate.left = on ? gate.seconds : Math.max(0, gate.left - dt);
        const inside = Math.abs(p.x - gate.box.x) < 2 && Math.abs(p.z - gate.box.z) < 0.9;
        const open = gate.left > 0 || (inside && !gate.box.solid);
        gate.box.solid = gate.box.visible = !open;
      }

      if (!state.hunting && sim.forward > -cellCentre(MAP, 0, notice).z) {
        state.hunting = state.pause <= 0;
        state.pause -= dt;
      }
      packs.forEach((pack, i) => {
        const at = state.at[i];
        if (state.hunting) {
          const target = cellCentre(MAP, ...nextCell(MAP, cellOf(MAP, at), cellOf(MAP, p)));
          const [dx, dz] = [target.x - at.x, target.z - at.z];
          const distance = Math.hypot(dx, dz);
          const step = Math.min(distance, speeds[i] * dt);
          if (distance > 0) {
            at.x += (dx / distance) * step;
            at.z += (dz / distance) * step;
          }
          if (Math.hypot(p.x - at.x, p.z - at.z) < 1.35) sim.die();
        }
        pack.x = at.x;
        pack.z = at.z;
        // The loose connector: the pack rocks as it moves.
        const rock = state.hunting ? Math.abs(Math.sin(sim.time * 11 + i)) * 0.25 : 0;
        pack.y = 0.95 + rock;
      });
    },
    status(sim) {
      const p = sim.player;
      const gate = Math.max(...gates.map((g) => g.left));
      const pack = Math.min(...state.at.map((at) => Math.hypot(at.x - p.x, at.z - p.z)));
      return (
        (blank ? "FAST" : "SLOW") +
        (gate > 0 ? `  GATE ${gate.toFixed(1)}` : "") +
        (state.hunting && pack < 40 ? `  PACK ${Math.round(pack / CELL)}` : "")
      );
    },
    save: () => null,
    restore() {
      state = fresh();
      for (const gate of gates) gate.left = 0;
      blank = false;
    },
  };
}
