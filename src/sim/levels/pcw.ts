/**
 * Amstrad PCW8512. The picture is read through the roller RAM, a table giving each display line's
 * address, so the screen scrolls by changing the table and lines leaving the top can return at the
 * bottom. The power rolls the world's storeys up by one; the top one returns at the bottom, with
 * anyone standing on it.
 */

import { Plan } from "../plan.ts";
import type { BoxOptions } from "../plan.ts";
import type { Sim } from "../sim.ts";
import type { Box, Chart, Level, Side } from "../types.ts";

export const STOREYS = 4;
const RISE = 5;
const ROLL_SECONDS = 0.5;
const FLOOR = 0.6;
const WIDTH = 10;

interface Part {
  box: Box;
  storey: number;
  /** The box centre's height above the storey's surface. */
  offset: number;
}

/** A storey's height at a roll position: slot 1 is at 0, and past the top it wraps. */
export function storeyHeight(storey: number, roll: number): number {
  const slot = (((storey + roll) % STOREYS) + STOREYS) % STOREYS;
  return (slot < STOREYS - 0.5 ? slot - 1 : slot - 1 - STOREYS) * RISE;
}

export function pcw(side: Side = "A"): Level {
  const plan = new Plan(side === "A" ? 0x4b : 0x45);
  const parts: Part[] = [];
  const part = (
    storey: number,
    x: number,
    y: number,
    f: number,
    w: number,
    h: number,
    d: number,
    color: string,
    options: BoxOptions = {},
  ) => {
    const box = plan.box(x, 0, f, w, h, d, color, options);
    parts.push({ box, storey, offset: y + h / 2 });
  };
  const ledge = (storey: number, f: number, d: number) =>
    part(storey, 0, -FLOOR, f, WIDTH, FLOOR, d, "storey", { pattern: "text" });
  const wall = (storey: number, f: number) =>
    part(storey, 0, 0, f, WIDTH, 3.8, 1, "block", { pattern: "bricks" });
  const spikes = (storey: number, f: number, d: number) =>
    part(storey, 0, 0, f, WIDTH, 0.5, d, "spike", { solid: false, hurt: 30, pattern: "stripes" });

  const pad = (from: number, to: number, top: number) =>
    plan.box(0, top - 1.2, from, WIDTH + 2, 1.2, to - from, "pad", { pattern: "check" });

  const solidWall = (from: number, d: number, bottom: number, top: number) =>
    plan.box(0, bottom, from, WIDTH + 2, top - bottom, d, "pad", { pattern: "bricks" });
  const heads: { box: Box; pace: number }[] = [];
  const head = (y: number, f: number, pace: number) =>
    heads.push({
      box: plan.box(0, y, f, 1.8, 1.3, 1, "head", { solid: false, hurt: 20 }),
      pace,
    });

  if (side === "A") {
    pad(-4, 10, 0);
    // A: only storey 3 is a clear way across, two rolls away.
    ledge(1, 10, 14);
    wall(1, 15);
    ledge(0, 10, 3);
    ledge(3, 10, 14);
    ledge(2, 10, 14);
    wall(2, 12);
    pad(24, 32, 0);
    // B: ride storey 3 up to the next pad.
    ledge(3, 32, 14);
    ledge(2, 32, 4);
    ledge(1, 32, 14);
    spikes(1, 35, 9);
    ledge(0, 32, 14);
    wall(0, 36);
    pad(46, 54, 5);
    // C: two more rolls, then ride over the fixed wall.
    ledge(3, 54, 18);
    spikes(3, 57, 13);
    ledge(2, 54, 18);
    wall(2, 56);
    ledge(1, 54, 8.4);
    ledge(1, 64, 8);
    ledge(0, 54, 3);
    solidWall(62.5, 1.4, -6, 10);
    pad(72, 82, 10);
    // D: the wall ahead has no top. The way on is off the top of the screen.
    ledge(1, 82, 13);
    spikes(1, 84, 11);
    ledge(0, 82, 13);
    ledge(3, 82, 3);
    ledge(2, 82, 13);
    wall(2, 84);
    solidWall(95.2, 0.8, -0.5, 19.5);
    pad(95, 108, -5);

    head(0, 27.5, 1.7);
    head(10, 77, 2.1);

    plan.bit(-4, 0, 5);
    plan.bit(3, 0, 20);
    plan.bit(-4, 0, 30);
    plan.bit(3, 5, 41);
    plan.bit(-4, 5, 50);
    plan.bit(0, 10, 63.2);
    plan.bit(4, 10, 80);
    plan.bit(0, -5, 98);
    plan.spark(4, 0, 30);
    plan.spark(4, 5, 50);
    plan.spark(-4, 10, 75);
    plan.checkpoint(0, 0, 25.2);
    plan.checkpoint(0, 5, 48);
    plan.checkpoint(0, 10, 73.5);
    plan.hint(-4, 24, "{POWER} ROLLS EVERY STOREY UP BY ONE. THE CHART SHOWS WHICH IS CLEAR");
    plan.hint(24, 46, "THE NEXT LEDGE IS A STOREY UP. STAND ON A CLEAR FLOOR AND ROLL");
    plan.hint(46, 72, "FIND A FLOOR THAT CAN CARRY YOU OVER THE WALL");
    plan.hint(72, 95, "THE ROLLER TABLE IS A LOOP. WHAT LEAVES THE TOP OF THE SCREEN?");
    plan.hint(95, 108, "WRAPPED");
  } else {
    pad(-4, 10, 0);
    // A: two halves that are clear at different rolls, with one safe place between.
    ledge(0, 10, 11);
    ledge(1, 10, 11);
    wall(1, 12);
    ledge(2, 10, 3);
    ledge(3, 10, 11);
    spikes(3, 12, 8);
    plan.box(0, -8, 21.2, 3, 8, 2.6, "pad", { pattern: "check" });
    ledge(0, 24, 10);
    wall(0, 25);
    ledge(1, 24, 10);
    spikes(1, 25, 8);
    ledge(2, 24, 10);
    ledge(3, 24, 3);
    pad(34, 42, 0);
    // B: two storeys up on one floor.
    ledge(2, 42, 16);
    spikes(2, 44, 13);
    ledge(1, 42, 16);
    ledge(0, 42, 3);
    ledge(3, 42, 16);
    wall(3, 43);
    pad(58, 66, 10);
    // C: the only window is a storey down. Go over the top, and come up from below.
    ledge(1, 66, 9);
    spikes(1, 67, 8);
    ledge(0, 66, 3);
    ledge(3, 66, 9);
    ledge(3, 77, 9);
    ledge(2, 66, 9);
    wall(2, 67);
    solidWall(75.3, 1.4, -9, 5);
    solidWall(75.3, 1.4, 8.6, 26);
    pad(86, 102, 5);
    head(0, 38, 1.9);
    head(10, 62, 2.2);
    head(5, 91, 2.6);

    plan.bit(-4, 0, 6);
    plan.bit(3, 0, 17);
    plan.bit(0, 0, 22.5);
    plan.bit(-3, 0, 30);
    plan.bit(-3, 0, 52);
    plan.bit(4, 10, 64);
    plan.bit(3, -5, 71);
    plan.bit(-4, 5, 93);
    plan.spark(4, 0, 40);
    plan.spark(-4, 10, 64);
    plan.checkpoint(0, 0, 35.5);
    plan.checkpoint(0, 10, 59.5);
    plan.checkpoint(0, 5, 87.5);
    plan.hint(-4, 34, "EACH HALF IS CLEAR AT A DIFFERENT ROLL. STOP IN THE MIDDLE");
    plan.hint(34, 58, "TWO STOREYS UP");
    plan.hint(58, 86, "THE WINDOW IS BELOW YOU. THE ONLY WAY DOWN IS UP");
    plan.hint(86, 102, "END OF DOCUMENT");
  }

  let roll = 0;
  let target = 0;

  function place(): void {
    for (const { box, storey, offset } of parts) {
      const y = storeyHeight(storey, roll) + offset;
      box.dy = y - box.y;
      box.y = y;
    }
  }
  place();

  /** The stretches that roll, each from its first ledge to its last. */
  const stretches: [from: number, to: number][] = [];
  for (const { box } of parts.toSorted((a, b) => b.box.z + b.box.d / 2 - (a.box.z + a.box.d / 2))) {
    const [from, to] = [-box.z - box.d / 2, -box.z + box.d / 2];
    const last = stretches.at(-1);
    if (last && from < last[1] + 2.5) last[1] = Math.max(last[1], to);
    else stretches.push([from, to]);
  }

  function chart(sim: Sim): Chart | null {
    const stretch = stretches.find(([, to]) => sim.forward < to + 1);
    if (!stretch) return null;
    const [from, to] = [stretch[0] - 2, stretch[1] + 2];
    const covers = (box: Box, f: number) => Math.abs(-box.z - f) < box.d / 2;
    const rows = Array.from({ length: STOREYS }, (_, i) => {
      const slot = STOREYS - 1 - i;
      const height = (slot - 1) * RISE;
      let row = "";
      for (let f = from + 0.5; f < to; f++) {
        const fixed = plan.boxes.filter((b) => b.color === "pad" && covers(b, f));
        const here = parts.filter(
          (p) => (p.storey + target) % STOREYS === slot && covers(p.box, f),
        );
        const tall = (b: Box) => b.y + b.h / 2 > height + 1 && b.y - b.h / 2 < height + 1;
        if (fixed.some(tall) || here.some((p) => p.box.color === "block")) row += "#";
        else if (here.some((p) => p.box.color === "spike")) row += "^";
        else if (here.length > 0) row += "_";
        else row += fixed.some((b) => Math.abs(b.y + b.h / 2 - height) < 0.1) ? "=" : " ";
      }
      return row;
    });
    return {
      rows,
      row: STOREYS - 2 - Math.round(sim.player.y / RISE),
      column: Math.floor(sim.forward - from),
    };
  }

  return {
    id: "pcw",
    chart,
    start: plan.at(0, 0, 0),
    exit: side === "A" ? plan.at(0, -3.8, 104) : plan.at(0, 6.2, 98),
    killY: -14,
    ...plan.parts,
    update(sim, _input, dt) {
      if (sim.powerPressed) {
        if (roll === target) {
          target++;
          sim.emit("roll");
        } else {
          sim.emit("deny");
        }
      }
      if (roll !== target) {
        roll = Math.min(target, roll + dt / ROLL_SECONDS);
        if (roll === target) roll = target = target % STOREYS;
        place();
      }
      for (const { box, pace } of heads) box.x = Math.sin(sim.time * pace) * 4;
      const p = sim.player;
      if (Math.abs(p.x) > 4.7) p.x = Math.sign(p.x) * 4.7;
    },
    status: () => `ROLL ${target % STOREYS}`,
    save: () => target % STOREYS,
    restore(saved) {
      roll = target = saved as number;
      place();
    },
  };
}
