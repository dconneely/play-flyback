/**
 * The bedroom that joins the machines, at the scale of the dot. A parent looks in from the landing
 * now and then: the dot must be out of the light from the door when they do.
 */

import { Plan } from "../plan.ts";
import type { BoxOptions } from "../plan.ts";
import { boundsOf } from "../sim.ts";
import type { Sim } from "../sim.ts";
import type { Bounds, Level, MachineId, Vec } from "../types.ts";

export const ROOM = { half: 30, depth: 46, height: 28 };
export const DOOR = { from: 13, to: 22, height: 20 };
/** Where the landing light shines from. */
export const LANDING: Vec = { x: 34, y: 11, z: -17.5 };
export const TV = { x: 0, y: 3, f: 39, w: 13, h: 10.5, d: 6 };

/** Seconds between checks, of footsteps beforehand, and of the door being open. */
export const QUIET = 24;
export const FOOTSTEPS = 4;
export const LOOKING = 4;
const REACH = 3;
/** The beanbag throws the dot high enough to reach the toy chest. */
const BOUNCE = 18;

export interface Place {
  id: MachineId;
  x: number;
  y: number;
  f: number;
  size: [number, number, number];
  /** Its solid parts, where it is not one box: across, up and back from the front, then sizes. */
  parts?: [x: number, y: number, s: number, w: number, h: number, d: number][];
}

type Parts = NonNullable<Place["parts"]>;

/** A sloping case, as steps of equal depth from front to back that are low enough to walk up. */
const stepped = (w: number, d: number, heights: number[]): Parts =>
  heights.map((h, i) => [0, 0, (i * d) / heights.length, w, h, d / heights.length]);

export const PLACES: readonly Place[] = [
  {
    id: "mk6",
    x: 7,
    y: 0,
    f: 26.4,
    size: [6, 1.45, 4.2],
    parts: [
      ...stepped(6, 4.2, [0.66, 0.89, 1.11, 1.34]),
      [-3.75, 0, 0.1, 0.9, 0.4, 2],
      [-3.75, 0, 2.5, 0.9, 0.4, 2],
    ],
  },
  {
    id: "zx81",
    x: -6,
    y: 0,
    f: 12,
    size: [4.4, 1.07, 4.6],
    parts: [
      [0, 0, 0, 4.4, 0.5, 1.95],
      [0, 0, 1.95, 4.4, 0.76, 1.85],
      [0, 0, 3.8, 4.4, 0.98, 0.8],
      [1.05, 0, 4.6, 2.1, 2, 0.6],
    ],
  },
  {
    id: "atom",
    x: -20,
    y: 9,
    f: 39.1,
    size: [8, 1.3, 4.9],
    parts: stepped(8, 4.9, [0.8, 1.05, 1.25]),
  },
  {
    id: "vic20",
    x: -22,
    y: 4.5,
    f: 17,
    size: [8, 1.45, 4],
    parts: stepped(8, 4, [0.83, 1.12, 1.4]),
  },
  {
    id: "electron",
    x: -7,
    y: 4,
    f: 25.5,
    size: [6.4, 1, 3],
    parts: stepped(6.4, 3, [0.58, 0.77, 0.95]),
  },
  {
    id: "mastersys",
    x: 23,
    y: 5,
    f: 27.6,
    size: [6.4, 1.2, 3.2],
    parts: stepped(6.4, 3.2, [0.66, 0.89, 1.12, 0.95]),
  },
  {
    id: "pcw",
    x: 20,
    y: 11,
    f: 41.25,
    size: [7, 6, 6.7],
    parts: [
      [0, 0, 0, 7.3, 0.5, 2.3],
      [0, 0, 2.7, 7, 6, 4],
    ],
  },
];

export interface BedroomLevel extends Level {
  /** The machine within reach, if any. */
  near: MachineId | null;
  /** The machine just chosen. */
  chosen: MachineId | null;
  phase: "quiet" | "footsteps" | "looking";
  /** Whether the light would fall on the player, while someone is coming. */
  seen: boolean;
  /** How far the door is open, from 0 to 1. */
  door: number;
}

function crosses(from: Vec, to: Vec, b: Bounds): boolean {
  let enter = 0;
  let leave = 1;
  for (const [a, c, low, high] of [
    [from.x, to.x, b.x0, b.x1],
    [from.y, to.y, b.y0, b.y1],
    [from.z, to.z, b.z0, b.z1],
  ]) {
    const d = c - a;
    if (Math.abs(d) < 1e-9) {
      if (a < low || a > high) return false;
      continue;
    }
    const [t0, t1] = [(low - a) / d, (high - a) / d];
    enter = Math.max(enter, Math.min(t0, t1));
    leave = Math.min(leave, Math.max(t0, t1));
  }
  return enter < leave;
}

/** Whether light from the landing falls on a point. */
export function lit(level: Level, point: Vec): boolean {
  return !level.boxes.some((b) => b.solid && crosses(LANDING, point, boundsOf(b)));
}

export function bedroom(
  options: { at?: MachineId; open?: boolean; patrol?: boolean } = {},
): BedroomLevel {
  const { at, open = false, patrol = true } = options;
  const plan = new Plan(0);
  const { half, depth } = ROOM;
  plan.box(0, -1, 0, half * 2, 1, depth, "carpet", { pattern: "check" });
  const thing = (
    x: number,
    f: number,
    w: number,
    h: number,
    d: number,
    color: string,
    y = 0,
    more: BoxOptions = {},
  ) => plan.box(x, y, f, w, h, d, color, more);

  // The walls are beyond the edges: the near side is open to the camera.
  thing(-half - 0.5, 0, 1, ROOM.height, depth, "wall");
  thing(half + 0.5, 0, 1, ROOM.height, DOOR.from, "wall");
  thing(half + 0.5, DOOR.to, 1, ROOM.height, depth - DOOR.to, "wall");
  thing(0, depth, half * 2 + 2, ROOM.height, 1, "wall");

  // The bed, with a pile of pillows to hide behind, and comics to climb.
  thing(-22, 6, 14, 4.5, 28, "duvet");
  thing(-22, 34, 14, 6.3, 1.6, "wood");
  thing(-26, 34, 4, 1.6, 1.6, "book", 6.3);
  thing(-19, 29.5, 4.5, 2.6, 2.4, "pillow", 4.5);
  thing(-18, 21, 2.2, 3.4, 2.2, "teddy", 4.5);
  thing(-13.2, 17, 3.4, 1.6, 3, "comic");
  thing(-13.2, 20.4, 3.4, 3.1, 3, "book");

  // The desk.
  thing(-20.5, 36, 18, 9, 9, "wood");
  thing(-14, 40.5, 1.4, 3.6, 3, "book", 9);
  thing(-26, 42, 2, 5, 2, "lamp", 9);

  // The drawers, pulled out as steps, with the PCW on top.
  thing(21, 37, 16, 11, 8, "wood");
  [15, 18.6, 22.2, 25.8].forEach((x, i) => thing(x, 33.8, 3.2, 0.6, 3.2, "drawer", 1.4 + i * 2));
  thing(28.6, 34, 2.4, 9.7, 3, "book");
  thing(27, 39, 2, 3, 2, "mug", 11);
  thing(14.8, 38.2, 2.8, 1.3, 1.7, "clock", 11);

  // A record box, a toy chest and their steps.
  thing(-7, 23.5, 8, 4, 7, "crate");
  thing(-1.2, 24.7, 3.4, 2, 2.15, "cassette");
  thing(23, 25, 12, 5, 7, "chest");
  thing(15, 25.4, 3, 1.8, 3, "brick");
  thing(15, 28.6, 3, 3.6, 3, "brick2");

  // Things left on the carpet, which are what there is to hide behind.
  const beanbag = thing(9, 12.5, 5, 3.4, 5, "beanbag");
  thing(17, 6, 3, 4.4, 2.4, "bag");
  thing(-2.6, 16.6, 3.4, 2.16, 0.5, "cassette");
  thing(3, 31.4, 5, 1.3, 3.4, "comic");
  thing(14, 20, 1.8, 1.8, 1.8, "brick");
  thing(-10, 5.5, 4, 1.1, 1.8, "shoe");
  thing(-5, 4.5, 4, 1.1, 1.8, "shoe");

  // Toys that nobody put away.
  thing(17.6, 11, 5.2, 1.3, 6.4, "falcon");
  thing(13, 9, 1.2, 1.8, 1.1, "droid");
  thing(9.7, 36, 2.4, 7.8, 1.5, "soldier");
  thing(10, 3.8, 6, 0.8, 5, "sketch");
  thing(3.6, 14.6, 1.5, 1.5, 1.5, "cube");
  thing(-20.5, 9, 2.9, 0.75, 2.1, "stereo", 4.5);

  // The television on its stand.
  thing(TV.x, 38, 16, TV.y, 8, "stand");
  thing(TV.x, TV.f, TV.w, TV.h, TV.d, "tv", TV.y);

  // The machines are drawn as models: these are only what can be stood on.
  for (const { id, x, y, f, size, parts = [[0, 0, 0, ...size]] } of PLACES) {
    for (const [dx, dy, s, w, h, d] of parts as Parts) {
      thing(x + dx, f - size[2] / 2 + s, w, h, d, id, y + dy, { visible: false });
    }
  }

  const aim = "BEAT ALL SEVEN MACHINES TO BRING THE PICTURE BACK";
  plan.hint(0, 11, open ? "CLIMB UP TO THE TELEVISION" : aim);
  plan.hint(11, 46, "FOOTSTEPS ON THE LANDING MEAN HIDE. KEEP SOMETHING BETWEEN YOU AND THE DOOR");

  let start = plan.at(0, 0, 7);
  const last = PLACES.find((p) => p.id === at);
  if (last) start = plan.at(last.x, last.y, last.f - last.size[2] / 2 - 0.45);
  let clock = 0;

  const level: BedroomLevel = {
    id: "bedroom",
    drain: 0,
    start,
    killY: -10,
    // The way out is the television, once every machine has been beaten.
    exit: open ? plan.at(0, 3.6, 38.4) : plan.at(0, -999, 0),
    ...plan.parts,
    near: null,
    chosen: null,
    phase: "quiet",
    seen: false,
    door: 0,
    update(sim: Sim, _input, dt) {
      const p = sim.player;
      p.x = Math.min(half - 0.4, Math.max(0.4 - half, p.x));
      p.z = Math.min(-0.4, Math.max(0.4 - depth, p.z));
      level.near = null;
      for (const { id, x, y, f, size } of PLACES) {
        const dx = Math.max(0, Math.abs(p.x - x) - size[0] / 2);
        const dz = Math.max(0, Math.abs(-p.z - f) - size[2] / 2);
        if (Math.hypot(dx, dz) < REACH && p.y > y - 0.5 && p.y < y + size[1] + 1) level.near = id;
      }
      if (sim.powerPressed) {
        level.chosen = level.near;
        sim.emit(level.near ? "power" : "deny");
      }

      if (p.grounded && p.ground === beanbag) {
        p.vy = BOUNCE;
        p.grounded = false;
        p.ground = null;
        sim.emit("spring");
      }

      if (!patrol) return;
      const before = clock;
      clock = (clock + dt) % (QUIET + FOOTSTEPS + LOOKING);
      if (clock < QUIET) level.phase = "quiet";
      else if (clock < QUIET + FOOTSTEPS) level.phase = "footsteps";
      else level.phase = "looking";
      if (level.phase === "footsteps" && Math.floor(before / 0.55) !== Math.floor(clock / 0.55)) {
        sim.emit("step");
      }
      const wasOpen = level.door;
      const target = level.phase === "looking" ? 1 : 0;
      level.door += Math.max(-2 * dt, Math.min(2 * dt, target - level.door));
      if (wasOpen === 0 && level.door > 0) sim.emit("gate");
      level.seen = level.phase !== "quiet" && lit(level, { x: p.x, y: p.y + 0.35, z: p.z });
      const looking = level.door > 0.7 && level.phase === "looking";
      if (looking && level.seen && p.invulnerable === 0) sim.die();
    },
    status: () => (level.phase === "quiet" ? "ALL QUIET" : "SOMEONE IS COMING"),
    save: () => null,
    restore() {
      clock = 0;
      level.phase = "quiet";
      level.door = 0;
    },
  };
  return level;
}
