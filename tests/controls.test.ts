/** The dot can be placed: it stops soon after the controls are let go, and a stick is finest near its middle. */

import assert from "node:assert/strict";
import { test } from "node:test";
import { eased } from "../src/input.ts";
import { LEVELS } from "../src/sim/levels/index.ts";
import { Sim, SPEED } from "../src/sim/sim.ts";

const IDLE = { mx: 0, mz: 0, jump: false, power: false };

/** How far the dot slides after half a second at full speed. */
function slide(jump: boolean): number {
  const sim = new Sim(LEVELS.vic20("A"));
  for (let i = 0; i < 40; i++) sim.step(IDLE);
  for (let i = 0; i < 25; i++) sim.step({ ...IDLE, mz: -1, jump: jump && i === 10 });
  assert.ok(Math.abs(sim.player.vz) > SPEED * 0.9, "it reaches full speed");
  assert.equal(sim.player.grounded, !jump);
  const from = sim.forward;
  for (let i = 0; i < 15; i++) sim.step(IDLE);
  return sim.forward - from;
}

test("the dot stops soon after the controls are let go", () => {
  assert.ok(slide(false) < 0.1);
  assert.ok(slide(true) < 0.2);
});

test("the dot does not swing wide at a corner", () => {
  const sim = new Sim(LEVELS.vic20("A"));
  for (let i = 0; i < 40; i++) sim.step(IDLE);
  for (let i = 0; i < 20; i++) sim.step({ ...IDLE, mz: -1 });
  const from = sim.forward;
  for (let i = 0; i < 15; i++) sim.step({ ...IDLE, mx: 1 });
  assert.ok(sim.forward - from < 0.1);
  assert.ok(sim.player.vx > SPEED * 0.9, "it still turns at full speed");
});

test("a stick does nothing near its middle, then starts slowly", () => {
  assert.equal(eased(0.1), 0);
  assert.ok(eased(0.3) > 0 && eased(0.3) < 0.15);
  assert.equal(eased(1), 1);
  assert.equal(eased(3), 1);
});
