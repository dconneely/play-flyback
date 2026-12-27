/** The tape sounds have the pitch and rhythm that each machine recorded. */

import assert from "node:assert/strict";
import { test } from "node:test";
import { tape } from "../src/audio/tape.ts";

const RATE = 48000;

/** Cycles that begin in a stretch of the sound. */
function cycles(samples: Float32Array, from: number, to: number): number {
  let count = 0;
  for (let i = Math.round(from * RATE) + 1; i < to * RATE; i++) {
    if (samples[i - 1] <= 0 && samples[i] > 0) count++;
  }
  return count;
}

test("leaders have the pitch of each machine", () => {
  for (const [id, hertz] of [
    ["vic20", 3115],
    ["atom", 2400],
  ] as const) {
    const heard = cycles(tape(id, 2, RATE)!, 0.1, 0.5) / 0.4;
    assert.ok(Math.abs(heard - hertz) < 30, `${id} has ${heard} Hz`);
  }
});

test("the ZX81 is silent, then sends 4 or 9 pulses for each bit", () => {
  const samples = tape("zx81", 2, RATE)!;
  assert.equal(cycles(samples, 0, 0.59), 0);
  const bursts: number[] = [];
  let quiet = 0;
  let count = 0;
  for (let i = Math.round(0.59 * RATE); i < samples.length; i++) {
    quiet = samples[i] === 0 ? quiet + 1 : 0;
    if (samples[i - 1] <= 0 && samples[i] > 0) count++;
    if (quiet === 40 && count) {
      bursts.push(count);
      count = 0;
    }
  }
  assert.ok(bursts.length > 300);
  assert.deepEqual([...new Set(bursts)].sort(), [4, 9]);
  // F is 01000110, sent from its highest bit.
  assert.deepEqual(bursts.slice(0, 8), [4, 9, 4, 4, 4, 9, 9, 4]);
});

test("only the machines with tapes have a tape sound, and it fills its time", () => {
  for (const id of ["mk6", "mastersys", "pcw"] as const) assert.equal(tape(id, 1, RATE), null);
  for (const id of ["zx81", "vic20", "atom", "electron"] as const) {
    assert.ok(cycles(tape(id, 1.8, RATE)!, 1.75, 1.8) > 20);
  }
});
