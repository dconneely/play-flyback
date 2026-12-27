/** Progress and settings, kept in the browser. */

import type { MachineId, Side } from "./sim/types.ts";

export interface Best {
  time: number;
  bits: number;
  deaths: number;
}

export interface Saved {
  best: Record<string, Best>;
  /** Pixels for each of the machine's own. */
  detail: 1 | 2 | 3;
  volume: number;
  music: boolean;
  /** Static, flashing and shake. */
  flicker: boolean;
  finished: boolean;
  /** Whether the best run is shown beside the player. */
  ghost: boolean;
  ghosts: Record<string, Ghost>;
}

/** The quickest run that was recorded, as `src/sim/ghost.ts` keeps it. */
export interface Ghost {
  time: number;
  path: number[];
}

const KEY = "flyback";
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function load(): Saved {
  const fresh: Saved = {
    best: {},
    detail: 2,
    volume: 0.7,
    music: true,
    flicker: !calm(),
    finished: false,
    ghost: true,
    ghosts: {},
  };
  try {
    return { ...fresh, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return fresh;
  }
}

export function store(saved: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Private windows may refuse storage: the game still plays, without keeping progress.
  }
}

export const keyOf = (id: MachineId, side: Side) => `${id}-${side}`;

/** Keeps the best of each measure, whichever run it came from, and the path of the quickest. */
export function record(saved: Saved, id: MachineId, side: Side, run: Best, path: number[]): void {
  const key = keyOf(id, side);
  const ghost = saved.ghosts[key];
  if (!ghost || run.time < ghost.time) saved.ghosts[key] = { time: run.time, path };
  const old = saved.best[key];
  saved.best[key] = old
    ? {
        time: Math.min(old.time, run.time),
        bits: Math.max(old.bits, run.bits),
        deaths: Math.min(old.deaths, run.deaths),
      }
    : run;
  store(saved);
}
