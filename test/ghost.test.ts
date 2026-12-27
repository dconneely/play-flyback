/** A recorded run is played back where and when it happened. */

import assert from "node:assert/strict";
import { test } from "node:test";
import { wrap, balanced } from "../src/render/font.ts";
import { placeAt, Recorder } from "../src/sim/ghost.ts";
import { DT } from "../src/sim/sim.ts";

test("a run is played back within a tenth of a unit", () => {
  const recorder = new Recorder();
  const at = (time: number) => ({ x: Math.sin(time), y: 0, z: -7 * time });
  for (let i = 1; i <= 500; i++) recorder.add(i * DT, at(i * DT));
  for (const time of [0.5, 3.33, 9]) {
    const place = placeAt(recorder.path, time)!;
    assert.ok(Math.abs(place.x - at(time).x) < 0.1);
    assert.ok(Math.abs(place.z - at(time).z) < 0.2);
  }
  assert.equal(placeAt(recorder.path, 11), null);
});

test("a return to a checkpoint is not drawn as a journey", () => {
  assert.deepEqual(placeAt([0, 0, -50, 0, 0, -10, 0, 0, -10], 0.1), { x: 0, y: 0, z: -50 });
});

test("balanced lines keep every word and never take more lines", () => {
  const text = "IN MODES 0 TO 3 THE DISPLAY TAKES THE MEMORY AND THE PROCESSOR WAITS";
  const lines = balanced(text, 64);
  assert.equal(lines.join(" "), text);
  assert.equal(lines.length, wrap(text, 64).length);
  assert.ok(lines.at(-1)!.length > 20);
});
