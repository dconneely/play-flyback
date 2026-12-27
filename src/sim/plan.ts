/**
 * Builds a level's parts. Lengthwise positions are given as `f`, the distance forward from the
 * start, which is negative z.
 */

import type { Bit, Box, Checkpoint, Hint, Spark, Vec } from "./types.ts";

export type BoxOptions = Partial<Omit<Box, "x" | "y" | "z" | "w" | "h" | "d" | "color">>;

export class Plan {
  readonly boxes: Box[] = [];
  readonly bits: Bit[] = [];
  readonly sparks: Spark[] = [];
  readonly checkpoints: Checkpoint[] = [];
  readonly hints: Hint[] = [];
  private readonly code: number;

  /** `code` is the byte that the level's eight bits spell, most significant first. */
  constructor(code: number) {
    this.code = code;
  }

  /** Adds a box centred on `x`, standing on height `y`, from `f` forward for `d`. */
  box(
    x: number,
    y: number,
    f: number,
    w: number,
    h: number,
    d: number,
    color: string,
    options: BoxOptions = {},
  ): Box {
    const box: Box = {
      x,
      y: y + h / 2,
      z: -(f + d / 2),
      w,
      h,
      d,
      color,
      pattern: "plain",
      solid: true,
      visible: true,
      ghost: false,
      glow: false,
      hurt: 0,
      dx: 0,
      dy: 0,
      dz: 0,
      ...options,
    };
    this.boxes.push(box);
    return box;
  }

  /** Adds a floor one unit thick whose surface is at height `top`. */
  floor(x: number, from: number, to: number, w: number, top = 0, color = "floor"): Box {
    return this.box(x, top - 1, from, w, 1, to - from, color, { pattern: "check" });
  }

  /** Adds the next bit, floating above the surface at height `y`. */
  bit(x: number, y: number, f: number): Bit {
    const index = this.bits.length;
    const value = ((this.code >> (7 - index)) & 1) as 0 | 1;
    const bit: Bit = { x, y: y + 0.8, z: -f, value, taken: false };
    this.bits.push(bit);
    return bit;
  }

  spark(x: number, y: number, f: number): void {
    this.sparks.push({ x, y: y + 0.7, z: -f, taken: false });
  }

  checkpoint(x: number, y: number, f: number, halfWidth = 8): void {
    this.checkpoints.push({ x, y, z: -f, halfWidth, reached: false });
  }

  hint(from: number, to: number, text: string): void {
    this.hints.push({ from, to, text });
  }

  at(x: number, y: number, f: number): Vec {
    return { x, y, z: -f };
  }

  get parts() {
    const { boxes, bits, sparks, checkpoints, hints } = this;
    return { boxes, bits, sparks, checkpoints, hints };
  }
}

export function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/** Moves `from` towards `to` by at most `step`. */
export function approach(from: number, to: number, step: number): number {
  return from + clamp(to - from, -step, step);
}
