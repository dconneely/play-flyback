/** Types shared by the simulation. Nothing under `sim/` may import three.js or touch the DOM. */

import type { Sim } from "./sim.ts";

export interface Vec {
  x: number;
  y: number;
  z: number;
}

export type Pattern = "plain" | "check" | "dots" | "grid" | "stripes" | "glyph" | "bricks" | "text";

/** An axis-aligned box: `x`, `y`, `z` is its centre and `w`, `h`, `d` its full size. */
export interface Box extends Vec {
  w: number;
  h: number;
  d: number;
  /** A colour name in the world's look. */
  color: string;
  /** The colour name used instead while the level is in a two-colour mode. */
  mono?: string;
  pattern: Pattern;
  /** Eight rows of eight pixels, for the `glyph` pattern. */
  glyph?: readonly number[];
  solid: boolean;
  visible: boolean;
  /** Drawn as an outline: present but not solid. */
  ghost: boolean;
  /** About to go, which the picture shows by making it flicker. */
  fading?: boolean;
  glow: boolean;
  /** Charge lost on contact. */
  hurt: number;
  /** Movement during this tick, which carries a player standing on the box. */
  dx: number;
  dy: number;
  dz: number;
}

export interface Bounds {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

export interface Bit extends Vec {
  value: 0 | 1;
  taken: boolean;
}

export interface Spark extends Vec {
  taken: boolean;
}

export interface Checkpoint extends Vec {
  halfWidth: number;
  reached: boolean;
}

export interface Hint {
  from: number;
  to: number;
  text: string;
}

export interface Input {
  /** Desired direction in world space; its length is at most 1. */
  mx: number;
  mz: number;
  jump: boolean;
  power: boolean;
}

export type EventName =
  | "jump"
  | "land"
  | "bit"
  | "byte"
  | "spark"
  | "checkpoint"
  | "hurt"
  | "die"
  | "clear"
  | "power"
  | "deny"
  | "bat"
  | "wall"
  | "score"
  | "spring"
  | "gate"
  | "step"
  | "roll"
  | "wrap"
  | "mode"
  | "decoy"
  | "drop";

/** Rows from the top: `_` floor, `#` wall, `^` spikes and `=` fixed ground. */
export interface Chart {
  rows: string[];
  /** Where the player is. */
  row: number;
  column: number;
}

export interface Level {
  id: MachineId | "bedroom";
  /** Charge lost each second, where it is not the usual rate. */
  drain?: number;
  start: Vec;
  killY: number;
  boxes: Box[];
  bits: Bit[];
  sparks: Spark[];
  checkpoints: Checkpoint[];
  exit: Vec;
  hints: Hint[];
  /** The picture is off (the ZX81 in FAST mode). */
  blank?: boolean;
  /** The display is in a two-colour mode. */
  mono?: boolean;
  /** How fast processor time runs against real time. */
  rate?(): number;
  update(sim: Sim, input: Input, dt: number): void;
  /** Solids that are not in `boxes`, near the player. */
  extraSolids?(near: Vec): Bounds[];
  /** A short line for the display on the power's state. */
  status(sim: Sim): string;
  /** A side view of what is ahead, where most of it is off the screen. */
  chart?(sim: Sim): Chart | null;
  save(): unknown;
  restore(state: unknown): void;
}

export type Side = "A" | "B";

export type MachineId = "mk6" | "zx81" | "atom" | "vic20" | "electron" | "mastersys" | "pcw";
