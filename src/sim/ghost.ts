/** Where the player was during a run, so that the best run can be shown beside the next one. */

import type { Vec } from "./types.ts";

/** Seconds between samples. */
export const GAP = 0.2;
/** Ten minutes: a longer run is not worth the storage. */
const MOST = 3000;

const round = (n: number) => Math.round(n * 100) / 100;

export class Recorder {
  /** Three numbers for each sample: x, y and z. */
  readonly path: number[] = [];

  /** Called after every step. */
  add(time: number, { x, y, z }: Vec): void {
    const count = this.path.length / 3;
    if (count < MOST && time >= count * GAP) this.path.push(round(x), round(y), round(z));
  }
}

/** The place in a run at a time, or null once it has ended. */
export function placeAt(path: readonly number[], time: number): Vec | null {
  const at = Math.max(0, time / GAP);
  const i = Math.floor(at) * 3;
  if (i + 5 >= path.length) return null;
  const [x, y, z, x1, y1, z1] = path.slice(i, i + 6);
  // Going back to a checkpoint is a jump, not a journey.
  const t = Math.hypot(x1 - x, y1 - y, z1 - z) > 6 ? 0 : at % 1;
  return { x: x + (x1 - x) * t, y: y + (y1 - y) * t, z: z + (z1 - z) * t };
}
