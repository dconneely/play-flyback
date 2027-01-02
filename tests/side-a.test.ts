/** Each side A can be finished with all eight bits and no deaths, by using its machine's power. */

import assert from "node:assert/strict";
import { test } from "node:test";
import { atom } from "../src/sim/levels/atom.ts";
import { electron } from "../src/sim/levels/electron.ts";
import { mastersys } from "../src/sim/levels/mastersys.ts";
import { mk6 } from "../src/sim/levels/mk6.ts";
import { pcw } from "../src/sim/levels/pcw.ts";
import { vic20 } from "../src/sim/levels/vic20.ts";
import { cellCentre, MAPS, zx81 } from "../src/sim/levels/zx81.ts";
import { Bot, COMPLETE, dodge } from "./bot.ts";

test("MK 6: serves and feints beat the bats", () => {
  const bot = new Bot(mk6());
  bot.path([-6, 10], [6, 22]).go(6, 25);
  bot.go(6.5, 24).press(-1, 1).go(-3, 36);
  bot.go(0, 38).go(0, 44).go(0, 45.5).press(0, 1).go(-6.5, 53);
  bot.go(6.5, 67).go(-3.5, 62).wait(1).press(1, 1.1).go(0, 76).go(0, 84);
  // Squash: pass each bat while it is out of play.
  const ghost = (i: number) => (s: Bot["sim"]) =>
    s.level.boxes.filter((b) => b.color === "left" || (b.color === "right" && b.w === 7))[i].ghost;
  bot
    .go(-6, 90.5)
    .until("bat 1 in play", (s) => !ghost(0)(s))
    .until("bat 1 out", ghost(0));
  bot
    .go(-6, 95.4)
    .until("bat 2 in play", (s) => !ghost(1)(s))
    .until("bat 2 out", ghost(1));
  bot.go(6, 102).go(0, 108);
  assert.deepEqual(bot.result, COMPLETE);
});

test("ZX81: FAST beats the gates and the pack", () => {
  const bot = new Bot(zx81());
  const to = (...cells: [number, number][]) => {
    for (const cell of cells) {
      const { x, z } = cellCentre(MAPS.A, ...cell);
      bot.go(x, -z, { within: 0.5 });
    }
  };
  to([4, 29], [8, 29], [6, 29], [6, 28]);
  bot.hold(true);
  to([6, 21]);
  bot.hold(false);
  to([1, 21], [11, 21], [11, 19]);
  bot.hold(true);
  to([6, 19], [6, 13]);
  bot.drive("the maze", dodge(MAPS.A), 90);
  assert.deepEqual(bot.result, COMPLETE);
});

test("ZX81: SLOW is too slow for the first gate", () => {
  const bot = new Bot(zx81());
  const at = (c: number, r: number): [number, number] => {
    const { x, z } = cellCentre(MAPS.A, c, r);
    return [x, -z];
  };
  bot.go(...at(6, 28));
  assert.throws(() => bot.go(...at(6, 21), { limit: 5 }), /did not reach/);
});

test("Atom: EOR makes tunnels, blocks and steps", () => {
  const bot = new Bot(atom());
  const floor = 2;
  bot.go(-5, 5).go(4.5, 11.4).face(0, 1).press();
  bot.go(4.5, 15).go(0, 16).go(0, 23.6).face(0, 1).press();
  bot.jump(0, 25.5).go(0, 26.6).jump(0, 34.5).go(0, 36).go(-5.5, 38).go(0, 45);
  const sweeper = (from: number) => () => {
    const level = bot.sim.level as ReturnType<typeof atom>;
    return level.cell(0, floor, from) === 0;
  };
  bot.until("the hole to leave", (s) => !sweeper(46)() || s.time < 0);
  bot.until("the hole to arrive", sweeper(46));
  bot.drive("walking in the hole", (s) => {
    if (s.forward > 57) return null;
    return { mz: s.blocked() ? 0 : -0.55 };
  });
  bot.go(0, 58).go(0, 63.4);
  const lift = bot.sim.level as ReturnType<typeof atom>;
  bot.until("the platform to leave", () => lift.cell(0, 1, 64) === 0);
  bot.until("the platform to arrive", () => lift.cell(0, 1, 64) !== 0);
  bot.go(0, 67.4).face(0, 1);
  bot.drive("riding to the wall", (s) => (s.forward > 71 ? null : {}));
  bot.press();
  bot.drive("riding on", (s) => (lift.cell(0, 1, 83) && s.forward > 78 ? null : {}));
  bot.go(0, 85.5).go(5, 87).go(5, 87.6).face(0, 1).press();
  bot.jump(5, 89, 0.5).jump(5, 91.5).go(-5, 98).go(0, 102);
  assert.deepEqual(bot.result, COMPLETE);
});

test("VIC-20: swapping definitions opens the way", () => {
  const bot = new Bot(vic20());
  const level = bot.sim.level as ReturnType<typeof vic20>;
  bot.go(-3, 4).go(0, 11).face(0, 1);
  assert.equal(level.target(bot.sim), "heart");
  bot.press().jump(0, 14.5).jump(1.5, 18.5).jump(0, 22.5).jump(0, 27).go(3, 28);
  bot.go(0, 29).face(0, 1).press().go(0, 36).go(0, 38).face(0, 1).press();
  bot.jump(0, 41.5).jump(-2, 45.5).jump(0, 49.5).jump(1.5, 53.5).go(3.5, 57);
  bot.go(-1, 53.2).face(-1, 0);
  assert.equal(level.target(bot.sim), "club");
  bot.press().go(0, 59.5).face(0, 1).press();
  bot.go(0, 62.2);
  bot.drive("the spring", (s) =>
    s.player.grounded && s.player.y > 5 ? null : { mz: s.player.y > 4 ? -1 : -0.35 },
  );
  bot.go(0, 70).go(0, 75.4).jump(0, 79).face(0, 1).face(0.5, 1);
  assert.equal(level.target(bot.sim), "spade");
  bot.press().jump(2, 83.5).jump(0, 88).jump(-1, 92.5).jump(0, 97).go(3, 98);
  bot.go(0, 99).face(0, 1).press().go(0, 106);
  assert.deepEqual(bot.result, COMPLETE);
});

test("Electron: the learnt path is safe in MODE 4", () => {
  const bot = new Bot(electron());
  const t = (c: number, r: number, f: number): [number, number] => [(c - 2) * 3, f + (r + 0.5) * 3];
  bot.go(-3, 6).press();
  bot.path(t(1, 1, 8), t(2, 1, 8), t(2, 3, 8), t(3, 3, 8), t(3, 5, 8), [3, 28], [0, 29], [6, 30]);
  bot.go(0, 32.5);
  bot.path(t(2, 1, 34), t(3, 1, 34), t(3, 3, 34), t(1, 3, 34), t(1, 5, 34), t(2, 5, 34));
  bot.path(t(2, 7, 34), [0, 61], [-6, 62], [-3, 64.5]);
  const lit = (s: Bot["sim"]) => s.level.boxes.find((b) => b.color === "flash")!.visible;
  bot.path(t(1, 1, 66), t(3, 1, 66), t(3, 3, 66), t(4, 3, 66));
  bot.until("dark", (s) => !lit(s)).until("lit", lit);
  bot.path(t(4, 5, 66), t(3, 5, 66), t(3, 6, 66), t(2, 6, 66));
  bot.until("dark", (s) => !lit(s)).until("lit", lit);
  bot.path(t(2, 7, 66), t(1, 7, 66), t(1, 9, 66), [-3, 98], [0, 104]);
  assert.deepEqual(bot.result, COMPLETE);
});

test("Electron: the beam catches a player who stays in MODE 2", () => {
  const bot = new Bot(electron());
  bot.path([-3, 6], [-3, 12.5], [0, 12.5], [0, 18.5], [3, 18.5], [3, 28], [0, 33]);
  assert.throws(() => bot.path([0, 38], [3, 38], [3, 44], [-3, 44], [-3, 50]), /died .* MODE 2/);
});

test("Master System: decoys push guards off the line", () => {
  const bot = new Bot(mastersys());
  bot.go(-6, 4).go(5, 9).go(5, 18).go(0, 18);
  bot.go(3, 22).press().go(-1, 24).go(-1, 32).go(0, 33);
  bot.go(-5, 35).jump(-5, 40.5).go(-5, 42).jump(-5, 46.5).go(0, 47).go(6, 48);
  bot.go(-1, 52).press().go(0, 52).press().go(1, 52).press().go(2, 52).press();
  bot.go(3.4, 54).go(3.4, 59).go(3.4, 63.5).go(6, 66).go(-6, 66).go(0, 66.5).go(6, 69.4);
  bot.go(6.6, 71).press().press().press().press();
  bot.go(6, 73).go(7.4, 80).go(7.4, 94.5).go(-5, 98).go(0, 104);
  assert.deepEqual(
    bot.sim.level.bits.filter((b) => !b.taken),
    [],
  );
  assert.deepEqual(bot.result, COMPLETE);
});

test("PCW8512: the chart shows a clear floor after two rolls", () => {
  const bot = new Bot(pcw());
  bot.go(0, 9);
  const level = () => bot.sim.level.chart!(bot.sim)!;
  assert.match(level().rows[level().row], /#/);
  bot.press().wait(0.7).press().wait(0.7);
  assert.match(level().rows[level().row], /^=+_+=+$/);
});

test("PCW8512: rolling, riding and wrapping", () => {
  const bot = new Bot(pcw());
  const roll = () => bot.press().wait(0.7);
  bot.go(-4, 5).go(0, 9);
  roll();
  roll();
  bot.go(3, 20).go(-3, 25.2).go(-4, 30).go(0, 33);
  roll();
  bot.go(3, 41).go(0, 48).go(-4, 50).go(0, 52);
  roll();
  roll();
  bot.go(0, 58);
  roll();
  bot.go(0, 63.2).go(0, 73.5).go(4, 75).go(4, 80).go(0, 81);
  roll();
  bot.go(0, 88);
  roll();
  bot.go(0, 98).go(0, 104);
  assert.deepEqual(bot.result, COMPLETE);
});
