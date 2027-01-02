/**
 * Acorn Electron. In modes 0-3 the display takes every RAM slot for 40 of each line's 64
 * microseconds, on 256 of 312 lines, and the processor stops. The display itself never slows. So
 * MODE 2 shows which tiles are safe but runs the player at about half speed, and MODE 4 runs at
 * full speed in two colours, with the beam following at the same speed in both.
 */

import { Plan } from "../plan.ts";
import type { Box, Level, Side } from "../types.ts";
import { DT } from "../sim.ts";

/** The share of time the processor keeps in modes 0-3. */
export const CONTENDED = 1 - (40 / 64) * (256 / 312);
const TILE = 3;
const BEAM_SPEED = 4.2;
/** How long flashing tiles stay lit. Side A has a longer path to cross in the time. */
const FLASH_ON: Record<Side, number> = { A: 1.9, B: 1.3 };
const FLASH_OFF = 0.6;

interface Field {
  f: number;
  /** How far behind the field the beam starts. */
  headStart: number;
  rows: string[];
  /** Low beams come the other way, to be jumped. */
  low?: boolean;
  /** Rows that slide from side to side, on the processor's time. */
  slide?: number[];
}

/** Rows from the near end: `o` safe, `x` a trap, `f` a flashing colour, solid while lit. */
const FIELDS_A: Field[] = [
  { f: 8, headStart: 14, rows: ["xoxxx", "xooxx", "xxoxx", "xxoox", "xxxox", "xxxox"] },
  {
    f: 34,
    headStart: 8,
    rows: ["xxoxx", "xxoox", "xxxox", "xooox", "xoxxx", "xooxx", "xxoxx", "xxoox"],
  },
  {
    f: 66,
    headStart: 20,
    rows: [
      "xoxxx",
      "xooox",
      "xxxox",
      "xxxoo",
      "xxxxf",
      "xxxoo",
      "xxoox",
      "xffxx",
      "xoxxx",
      "xooox",
    ],
  },
];

const FIELDS_B: Field[] = [
  {
    f: 8,
    headStart: 14,
    rows: ["xxxox", "xooox", "xoxxx", "xooox", "xxxox", "xxoox", "xxoxx", "xxoxx"],
  },
  {
    f: 40,
    headStart: 16,
    rows: ["xxoxx", "xxoox", "xxxox", "xxxox", "xxoox", "xxoxx", "xooxx", "xoxxx", "xoxxx"],
    low: true,
  },
  {
    f: 75,
    headStart: 26,
    rows: ["xxoxx", "xxoxx", "xxoxx", "xxxox", "xxxfx", "xxxox", "xxoxx", "xxoxx"],
    slide: [2, 5],
  },
];
const FIELDS: Record<Side, Field[]> = { A: FIELDS_A, B: FIELDS_B };
const LOW_BEAM_HEIGHT = 0.9;
/** How far past the field a low beam starts again, so that it never appears on top of the player. */
const LOW_BEAM_LEAD = 6;

export function electron(side: Side = "A"): Level {
  const plan = new Plan(side === "A" ? 0x41 : 0x49);
  const width = TILE * 5;
  const pads = side === "A" ? [-4, 8, 26, 34, 58, 66, 96, 108] : [-4, 8, 32, 40, 67, 75, 99, 112];
  for (let i = 0; i < pads.length; i += 2) plan.floor(0, pads[i], pads[i + 1], width, 0, "pad");

  const fields = FIELDS[side];
  const flashers: Box[] = [];
  const sliders: { box: Box; home: number }[] = [];
  const beams = fields.map(({ f, headStart, rows, low, slide }) => {
    rows.forEach((row, r) => {
      [...row].forEach((kind, c) => {
        const x = (c - 2) * TILE;
        const color = kind === "x" ? "trap" : kind === "f" ? "flash" : "safe";
        const box = plan.box(x, -0.5, f + r * TILE + 0.05, 2.9, 0.5, 2.9, color, {
          mono: "tile",
          solid: kind !== "x",
          pattern: "grid",
        });
        if (kind === "f") flashers.push(box);
        if (slide?.includes(r)) sliders.push({ box, home: x });
      });
    });
    const beam = plan.box(0, 0, f - headStart, width + 6, 7, 0.25, "beam", {
      solid: false,
      visible: false,
      glow: true,
    });
    const to = f + rows.length * TILE;
    const lowBeam = plan.box(0, 0, to, width, LOW_BEAM_HEIGHT, 0.25, "beam", {
      solid: false,
      visible: false,
      glow: true,
    });
    return { beam, lowBeam, low, headStart, from: f, to, at: 0, lowAt: 0, on: false };
  });

  const tile = (field: number, column: number, row: number) =>
    plan.bit((column - 2) * TILE, 0, fields[field].f + (row + 0.5) * TILE);
  if (side === "A") {
    tile(0, 1, 1);
    tile(0, 3, 4);
    plan.bit(6, 0, 30);
    tile(1, 1, 3);
    tile(1, 2, 6);
    plan.bit(-6, 0, 62);
    tile(2, 4, 3);
    tile(2, 1, 8);
    plan.spark(-6, 0, 30);
    plan.spark(6, 0, 62);
    plan.checkpoint(0, 0, 29);
    plan.checkpoint(0, 0, 61);
    plan.hint(-4, 8, "RED TILES ARE NOT THERE. LEARN THE PATH IN MODE 2");
    plan.hint(8, 28, "{POWER} CHANGES MODE. MODE 4 IS FULL SPEED, WITHOUT THE COLOURS");
    plan.hint(28, 60, "THE BEAM RUNS AT ONE SPEED. IN MODE 2 IT WILL CATCH YOU");
    plan.hint(60, 98, "FLASHING TILES ARE SOLID ONLY WHILE LIT");
    plan.hint(98, 108, "OUT THROUGH THE FRAME");
  } else {
    tile(0, 2, 1);
    tile(0, 1, 3);
    plan.bit(-6, 0, 36);
    tile(1, 3, 2);
    tile(1, 1, 7);
    plan.bit(6, 0, 71);
    tile(2, 3, 3);
    plan.bit(-6, 0, 102);
    plan.spark(6, 0, 36);
    plan.spark(-6, 0, 71);
    plan.checkpoint(0, 0, 34);
    plan.checkpoint(0, 0, 69);
    plan.hint(-4, 32, "A LONGER PATH, AND THE SAME BEAM");
    plan.hint(32, 68, "LOW BEAMS COME THE OTHER WAY. JUMP THEM WHERE YOU STAND");
    plan.hint(68, 99, "THE ROWS SLIDE ON PROCESSOR TIME. RIDE THEM ACROSS");
    plan.hint(99, 112, "OUT THROUGH THE FRAME");
  }

  let mode: 2 | 4 = 2;
  let clock = 0;
  let slideTime = 0;

  return {
    id: "electron",
    start: plan.at(0, 0, 0),
    exit: plan.at(0, 1.2, side === "A" ? 104 : 108),
    killY: -8,
    ...plan.parts,
    get mono() {
      return mode === 4;
    },
    rate: () => (mode === 2 ? CONTENDED : 1),
    update(sim, _input, dt) {
      const p = sim.player;
      if (sim.powerPressed) {
        mode = mode === 2 ? 4 : 2;
        sim.emit("mode");
      }
      clock = (clock + dt) % (FLASH_ON[side] + FLASH_OFF);
      for (const box of flashers) box.solid = box.visible = clock < FLASH_ON[side];
      slideTime += dt;
      for (const { box, home } of sliders) {
        const x = home + Math.sin(slideTime * 1.2) * TILE;
        box.dx = x - box.x;
        box.x = x;
      }
      for (const b of beams) {
        const inField = sim.forward > b.from + 0.4 && sim.forward < b.to;
        if (!b.on && inField) {
          b.on = true;
          b.at = b.from - b.headStart;
          b.lowAt = b.to;
        }
        // Real time, not the processor's: the display is what stops the processor.
        if (b.on) b.at += BEAM_SPEED * DT;
        if (b.at > b.to) b.on = false;
        b.beam.visible = b.on;
        b.beam.z = -b.at;
        if (b.on && inField && Math.abs(-p.z - b.at) < 0.5) sim.die();
        b.lowBeam.visible = b.on && Boolean(b.low);
        if (!b.on || !b.low) continue;
        b.lowAt -= BEAM_SPEED * DT;
        if (b.lowAt < b.from) b.lowAt = b.to + LOW_BEAM_LEAD;
        b.lowBeam.z = -b.lowAt;
        const over = p.y > LOW_BEAM_HEIGHT;
        if (inField && !over && Math.abs(-p.z - b.lowAt) < 0.4) sim.die();
      }
    },
    status(sim) {
      const behind = beams.filter((b) => b.on).map((b) => sim.forward - b.at);
      const near = Math.min(...behind.filter((d) => d > 0));
      return (
        (mode === 2 ? "MODE 2  CPU 49%" : "MODE 4  CPU 100%") +
        (Number.isFinite(near) ? `  BEAM ${Math.ceil(near)}` : "")
      );
    },
    save: () => null,
    restore() {
      mode = 2;
      clock = 0;
      slideTime = 0;
      for (const b of beams) {
        b.on = false;
        b.at = 0;
        b.beam.visible = b.lowBeam.visible = false;
      }
    },
  };
}
