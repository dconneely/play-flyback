/**
 * Acorn Atom. In Atom BASIC `:` is exclusive-or, and plotting with it inverts what is there. The
 * power plots a block that way: solid in empty space, a hole in a wall, and gone when moved on.
 */

import { Plan } from "../plan.ts";
import type { Sim } from "../sim.ts";
import { HALF } from "../sim.ts";
import type { Bounds, Level, Side, Vec } from "../types.ts";

const LEFT = -7;
export const SIZE = { x: 14, y: 16, f: 110 };
const FLOOR = 2;
/** Seconds that a travelling block waits at each end. */
const PAUSE = 1.2;

export type Block = { x: number; y: number; f: number; w: number; h: number; d: number };

interface Sweeper {
  block: Block;
  axis: "x" | "y" | "f";
  from: number;
  to: number;
  seconds: number;
  dir: 1 | -1;
  timer: number;
}

export interface AtomLevel extends Level {
  /** The colour index of a cell, or 0 where it is empty. */
  cell(x: number, y: number, f: number): number;
  /** Changes whenever the cells do. */
  version(): number;
  /** Where the power would plot, or null when it cannot. */
  aim(sim: Sim): Block | null;
}

function inside(b: Block, x: number, y: number, f: number): boolean {
  return x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h && f >= b.f && f < b.f + b.d;
}

export function atom(side: Side = "A"): AtomLevel {
  const plan = new Plan(side === "A" ? 0x59 : 0x44);
  const base = new Uint8Array(SIZE.x * SIZE.y * SIZE.f);
  const fill = (b: Block, color: number) => {
    for (let x = b.x; x < b.x + b.w; x++) {
      for (let y = b.y; y < b.y + b.h; y++) {
        for (let f = b.f; f < b.f + b.d; f++) {
          base[(f * SIZE.y + y) * SIZE.x + (x - LEFT)] = color;
        }
      }
    }
  };
  const ground = (f: number, to: number, top = FLOOR) =>
    fill({ x: LEFT, y: 0, f, w: SIZE.x, h: top, d: to - f }, 1);
  const wall = (f: number, d: number, color = 2, y = FLOOR) =>
    fill({ x: LEFT, y, f, w: SIZE.x, h: 7, d }, color);

  const sweepers: Sweeper[] = [];
  const sweeper = (
    axis: Sweeper["axis"],
    from: number,
    to: number,
    seconds: number,
    [x, y, f, w, h, d]: [number, number, number, number, number, number],
  ) =>
    sweepers.push({ block: { x, y, f, w, h, d }, axis, from, to, seconds, dir: 1, timer: PAUSE });
  if (side === "A") {
    ground(0, 24);
    wall(12, 3);
    ground(33, 64);
    wall(46, 10);
    wall(72, 3, 3);
    ground(84, 90);
    ground(90, 106, 6);
    // A hole that travels through a wall too thick for the plotted block.
    sweeper("f", 46, 52, 0.4, [-2, FLOOR, 46, 4, 3, 4]);
    // The same thing in empty space is a moving platform.
    sweeper("f", 64, 79, 0.34, [-3, FLOOR - 1, 64, 6, 1, 5]);
    plan.bit(-5, FLOOR, 5);
    plan.bit(4.5, FLOOR, 13);
    plan.bit(0, FLOOR + 2, 25.5);
    plan.bit(-5.5, FLOOR, 38);
    plan.bit(0, FLOOR, 58);
    plan.bit(0, FLOOR, 73);
    plan.bit(5, FLOOR, 87);
    plan.bit(-5, 6, 98);
    plan.spark(3, FLOOR, 18);
    plan.spark(5, FLOOR, 41);
    plan.spark(-4, FLOOR, 60);
    plan.checkpoint(0, FLOOR, 16);
    plan.checkpoint(0, FLOOR, 36);
    plan.checkpoint(0, FLOOR, 61);
    plan.checkpoint(0, FLOOR, 85.5);
    plan.hint(-1, 15, "{POWER} PLOTS A BLOCK WITH EOR. IN A WALL IT IS A HOLE");
    plan.hint(15, 34, "IN EMPTY SPACE THE SAME BLOCK IS SOLID. {JUMP} JUMPS");
    plan.hint(34, 60, "SOMETHING ELSE IS PLOTTING HERE. WALK INSIDE THE HOLE");
    plan.hint(60, 84, "RIDE IT, AND PLOT A HOLE IN THE WALL AS YOU ARRIVE");
    plan.hint(84, 90, "TOO HIGH TO JUMP. PLOT A STEP");
  } else {
    ground(0, 12);
    ground(32, 38);
    ground(42, 52, 8);
    ground(66, 81, 8);
    ground(90, 106, 8);
    wall(46, 3, 2, 8);
    wall(70, 3, 2, 8);
    wall(76, 3, 3, 8);
    // A bridge that is itself plotted, so that the block crossing it cuts a hole.
    sweeper("f", 12, 12, 99, [-3, FLOOR - 1, 12, 6, 1, 20]);
    sweeper("f", 14, 27, 0.26, [-3, FLOOR - 1, 14, 6, 1, 3]);
    // A lift, then two platforms that cross each other's path.
    sweeper("y", 1, 7, 0.3, [-2, 1, 38, 4, 1, 4]);
    sweeper("x", -6, 2, 0.3, [-6, 7, 54, 4, 1, 4]);
    sweeper("x", -5, 3, 0.36, [-5, 7, 60, 4, 1, 4]);

    plan.bit(5, FLOOR, 6);
    plan.bit(2, FLOOR, 22);
    plan.bit(-5, FLOOR, 35);
    plan.bit(5, 8, 47.5);
    plan.bit(-5, 8, 51);
    plan.bit(-5, 8, 74.5);
    plan.bit(5, 8, 77.5);
    plan.bit(-5, 8, 96);
    plan.spark(5, FLOOR, 35);
    plan.spark(5, 8, 68);
    plan.checkpoint(0, FLOOR, 33.5);
    plan.checkpoint(0, 8, 44);
    plan.checkpoint(0, 8, 67.5);
    plan.checkpoint(0, 8, 74.5);
    plan.hint(-1, 31, "THE BRIDGE IS PLOTTED. SO IS WHAT CROSSES IT. EOR OF BOTH IS NOTHING");
    plan.hint(31, 44, "A BLOCK CAN TRAVEL UPWARDS");
    plan.hint(44, 66, "TIME THE CROSSING, OR PLOT YOUR OWN WAY OVER");
    plan.hint(66, 76, "PLOTTING AGAIN MOVES THE BLOCK. DO NOT BE INSIDE ITS HOLE");
    plan.hint(76, 91, "ONE MORE HOLE, ONE MORE BRIDGE");
  }

  let cursor: Block | null = null;
  let version = 1;

  function cell(x: number, y: number, f: number): number {
    if (x < LEFT || x >= LEFT + SIZE.x || y < 0 || y >= SIZE.y || f < 0 || f >= SIZE.f) return 0;
    const fixed = base[(f * SIZE.y + y) * SIZE.x + (x - LEFT)];
    let solid = fixed !== 0;
    if (cursor && inside(cursor, x, y, f)) solid = !solid;
    for (const s of sweepers) if (inside(s.block, x, y, f)) solid = !solid;
    return solid ? fixed || 4 : 0;
  }

  function extraSolids(near: Vec): Bounds[] {
    const out: Bounds[] = [];
    const [cx, cy, cf] = [Math.floor(near.x), Math.floor(near.y), Math.floor(-near.z)];
    for (let x = cx - 2; x <= cx + 2; x++) {
      for (let y = cy - 3; y <= cy + 2; y++) {
        for (let f = cf - 2; f <= cf + 2; f++) {
          if (cell(x, y, f)) out.push({ x0: x, x1: x + 1, y0: y, y1: y + 1, z0: -f - 1, z1: -f });
        }
      }
    }
    return out;
  }

  /** Moves a plot one cell on when that puts its near face against a wall. */
  function snap(b: Block, axis: "x" | "f", dir: 1 | -1): void {
    const across = Math.floor(axis === "f" ? b.x + 1.5 : b.f + 1.5);
    const solid = (at: number) =>
      axis === "f" ? cell(across, b.y, at) !== 0 : cell(at, b.y, across) !== 0;
    const near = dir > 0 ? b[axis] : b[axis] + 2;
    if (!solid(near) && solid(near + dir)) b[axis] += dir;
  }

  function aim(sim: Sim): Block | null {
    const p = sim.player;
    if (!p.grounded) return null;
    const f = -p.z;
    const block = { x: Math.round(p.x - 1.5), y: Math.round(p.y), f: Math.round(f - 1.5) };
    if (Math.abs(p.fz) >= Math.abs(p.fx)) {
      block.f = p.fz < 0 ? Math.ceil(f + 0.3) : Math.floor(f - 0.3) - 3;
    } else {
      block.x = p.fx > 0 ? Math.ceil(p.x + 0.3) : Math.floor(p.x - 0.3) - 3;
    }
    const plotted = { ...block, w: 3, h: 2, d: 3 };
    if (Math.abs(p.fz) >= Math.abs(p.fx)) snap(plotted, "f", p.fz < 0 ? 1 : -1);
    else snap(plotted, "x", p.fx > 0 ? 1 : -1);
    return plotted;
  }

  /** Frees a player caught by a change in the cells, or loses them. */
  function free(sim: Sim, along: Vec): void {
    const p = sim.player;
    if (!sim.blocked()) return;
    const { x, y, z } = p;
    const up = (by: number) => ({ x: 0, y: by, z: 0 });
    const back = { x: -along.x, y: 0, z: -along.z };
    for (const move of [along, up(1), up(2), back]) {
      p.x = x + move.x;
      p.y = y + move.y;
      p.z = z + move.z;
      if (!sim.blocked()) return;
    }
    Object.assign(p, { x, y, z });
    sim.die();
  }

  function sweep(sim: Sim, s: Sweeper, dt: number): void {
    if (s.from === s.to) return;
    s.timer -= dt;
    if (s.timer > 0) return;
    const p = sim.player;
    const b = s.block;
    const riding =
      p.grounded &&
      Math.abs(p.y - (b.y + b.h)) < 0.05 &&
      p.x > b.x - HALF &&
      p.x < b.x + b.w + HALF &&
      -p.z > b.f - HALF &&
      -p.z < b.f + b.d + HALF;
    const move = { x: 0, y: 0, z: 0 };
    if (s.axis === "f") move.z = -s.dir;
    else move[s.axis] = s.dir;
    b[s.axis] += s.dir;
    version++;
    s.timer = s.seconds;
    if (b[s.axis] === s.to || b[s.axis] === s.from) {
      s.dir = b[s.axis] === s.to ? -1 : 1;
      s.timer = PAUSE;
    }
    if (riding) {
      p.x += move.x;
      p.y += move.y;
      p.z += move.z;
      if (sim.blocked()) {
        p.x -= move.x;
        p.y -= move.y;
        p.z -= move.z;
      }
    }
    free(sim, move);
    if (Math.abs(-p.z - b.f) < 20) sim.emit("step");
  }

  return {
    id: "atom",
    start: plan.at(0, FLOOR, 2),
    exit: plan.at(0, side === "A" ? 7.2 : 9.2, 102),
    killY: -6,
    ...plan.parts,
    cell,
    version: () => version,
    aim,
    extraSolids,
    update(sim, _input, dt) {
      const p = sim.player;
      if (Math.abs(p.x) > 6.6) p.x = Math.sign(p.x) * 6.6;
      if (-p.z < 0.4) p.z = -0.4;
      for (const s of sweepers) sweep(sim, s, dt);
      if (!sim.powerPressed || sim.dead > 0) return;
      const block = aim(sim);
      if (!block) {
        sim.emit("deny");
        return;
      }
      cursor = block;
      version++;
      // The block may start up to 0.05 inside the player: step back rather than overlap it.
      if (Math.abs(p.fz) >= Math.abs(p.fx)) {
        if (p.fz < 0) p.z = Math.max(p.z, -(block.f - HALF));
        else p.z = Math.min(p.z, -(block.f + 3 + HALF));
      } else if (p.fx > 0) {
        p.x = Math.min(p.x, block.x - HALF);
      } else {
        p.x = Math.max(p.x, block.x + 3 + HALF);
      }
      sim.emit("power");
      free(sim, { x: 0, y: 0, z: -1 });
    },
    status(sim) {
      const b = aim(sim);
      if (!b) return "EOR";
      return cell(b.x + 1, b.y, b.f + 1) ? "EOR: CUTS A HOLE" : "EOR: MAKES A BLOCK";
    },
    save: () => null,
    restore() {
      cursor = null;
      version++;
    },
  };
}
