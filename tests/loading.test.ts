/** Each machine starts a game in its own way, and none of them keeps the player waiting. */

import assert from "node:assert/strict";
import { test } from "node:test";
import { MACHINES } from "../src/machines.ts";
import { Loading, momentAt, steps } from "../src/render/loading.ts";

const DT = 1 / 60;

for (const [machine, side] of MACHINES.flatMap((m) => [[m, "A"] as const, [m, "B"] as const])) {
  test(`${machine.name}, ${machine.parts[side]}, loads within five seconds`, () => {
    const loading = new Loading(machine, side);
    let time = 0;
    while (loading.update(DT) !== null) {
      time += DT;
      assert.ok(time < 5);
    }
    assert.ok(time > 1);
  });
}

test("only the ZX81 has stripes, and only the machines with tapes make their noise", () => {
  const having = (test: (s: object) => boolean) =>
    MACHINES.filter(({ id }) => steps(id, "A").some(test)).map((m) => m.id);
  assert.deepEqual(
    having((s) => "stage" in s && s.stage === "stripes"),
    ["zx81"],
  );
  assert.deepEqual(
    having((s) => "noise" in s && s.noise === "tape"),
    ["zx81", "atom", "vic20", "electron"],
  );
});

test("only machines loading from cassettes have a side A and a side B", () => {
  const sided = MACHINES.filter((m) => /SIDE [AB]/.test(m.parts.A + m.parts.B));
  assert.deepEqual(
    sided.map((m) => m.id),
    ["zx81", "atom", "electron"],
  );
});

test("the Electron counts its blocks in hexadecimal", () => {
  const { lines } = momentAt(steps("electron", "B"), 100);
  assert.equal(lines.at(-1), "FLYBACK-B  0A");
});
