/** Each side B can be finished with all eight bits and no deaths. */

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

/** Jumps and serves in the air, landing beyond `f`. */
function airServe(bot: Bot, f: number): void {
  const start = bot.sim.time;
  bot.drive("serving in the air", (s) => {
    const t = s.time - start;
    if (t > 0.5 && s.player.grounded && s.forward > f) return null;
    return { mz: s.forward > f + 1 ? 0 : -1, jump: t < 0.4, power: t > 0.05 && t < 0.2 };
  });
}

test("MK 6 B", () => {
  const bot = new Bot(mk6("B"));
  bot.go(-6, 8).go(0, 13.4);
  airServe(bot, 24.4);
  bot.go(0, 29.3).wait(1.5).press(1, 1.1).go(6.5, 37.2).go(0, 37.5).wait(1.5).go(0, 45);
  bot.go(-6, 46).go(5, 47).go(6, 58).go(6.3, 55.6).press(-1, 1.1).go(-3, 67.4);
  bot.jump(-5, 72.5).go(-6, 73).go(5, 80).go(0, 80).go(6, 88).go(-3.5, 91.4);
  airServe(bot, 101.4);
  bot.go(6.5, 108).go(-3.7, 102).wait(1).press(1, 1.1).go(0, 118);
  assert.deepEqual(bot.result, COMPLETE);
});

test("ZX81 B", () => {
  const map = MAPS.B;
  const bot = new Bot(zx81("B"));
  bot.go(0, 0);
  const near = (s: Bot["sim"]) =>
    s.level.boxes.some(
      (b) => b.color === "pack" && Math.hypot(b.x - s.player.x, b.z - s.player.z) < 12,
    );
  bot.drive(
    "the bits",
    dodge(map, near, (s) => {
      const left = s.level.bits.filter((b) => !b.taken);
      return left.length ? { to: left, open: false } : null;
    }),
    120,
  );
  const plate = cellCentre(map, 7, 12);
  const gates = () => bot.seen.get("gate") ?? 0;
  const before = gates();
  bot.drive(
    "the plate",
    dodge(map, near, () => (gates() > before ? null : { to: [plate], open: false })),
    60,
  );
  bot.drive(
    "the gate",
    dodge(
      map,
      () => true,
      (s) => ({ to: [s.level.exit], open: true }),
    ),
    30,
  );
  assert.deepEqual(bot.result, COMPLETE);
});

test("Atom B", () => {
  const level = atom("B");
  const bot = new Bot(level);
  bot.go(5, 6).go(0, 11);
  let [last, returning] = [0, false];
  bot.drive("the bridge with a hole", (s) => {
    if (s.forward > 32.6 && s.player.grounded) return null;
    const hole = Array.from({ length: 18 }, (_, i) => i + 12).find((f) => !level.cell(0, 1, f))!;
    if (hole !== last) [returning, last] = [hole < last, hole];
    const gap = hole - s.forward;
    const x = s.forward > 15 ? 2 : 0;
    return {
      mx: (x - s.player.x) / 2,
      mz: returning ? -1 : gap > 2.5 ? -0.45 : 0,
      jump: returning && gap < 1.4,
    };
  });
  bot.go(0, 33.5).go(-5, 35).go(0, 37.2);
  const lift = (y: number) => level.cell(0, y, 40) !== 0;
  bot
    .until("the lift down", () => lift(1))
    .go(0, 40)
    .until("the top", (s) => s.player.y > 7.9);
  bot.go(0, 44).go(5, 45.5).face(0, 1).press().go(5, 50).go(-5, 51).go(-1, 51.5);
  const clear = (f: number) => () => level.cell(-1, 7, f) === 0;
  bot
    .until("clear", clear(55))
    .until("platform 1", () => level.cell(-2, 7, 55) !== 0 && level.cell(0, 7, 55) !== 0);
  bot.jump(-1, 55.6, 0.7);
  bot.until("platform 2", (s) => {
    const x = Math.floor(s.player.x);
    return [x - 1, x, x + 1].every((c) => level.cell(c, 7, 61) !== 0);
  });
  bot.jump(bot.sim.player.x, 61.6, 0.7).go(bot.sim.player.x, 63.2, { within: 0.5 });
  bot.jump(0, 67.5).go(5, 68).go(-5, 69.4).face(0, 1).press().go(-5, 74.5).go(0, 74.5);
  bot.go(5, 75.4).face(0, 1).press().go(5, 80.5).face(0, 1).press();
  bot.jump(5, 82.5).go(5, 83.5).jump(5, 91.5).go(-5, 96).go(0, 102);
  assert.deepEqual(bot.result, COMPLETE);
});

test("VIC-20 B", () => {
  const level = vic20("B");
  const bot = new Bot(level);
  const swap = (x: number, f: number, suit: string) => {
    bot.face(x, f);
    assert.equal(level.target(bot.sim), suit);
    bot.press();
  };
  bot.go(3, 6).go(0, 11);
  swap(0, 1, "heart");
  bot.jump(0, 14.5).jump(-1.5, 18.5).jump(0, 22.5).jump(0, 27).go(0, 28);
  swap(0, 1, "heart");
  bot.go(0, 32).go(3, 34).go(0, 36);
  swap(0, 1, "diamond");
  bot.go(-0.5, 33.6);
  swap(-1, 0, "club");
  bot.go(0, 36.2).jump(0, 40).face(0.3, 1);
  swap(0.3, 1, "spade");
  bot.jump(2, 44.5).jump(0, 49).jump(-2, 53.5).jump(0, 57.5);
  swap(1, 0, "heart");
  bot.go(-3, 60).go(0, 62);
  swap(0, 1, "diamond");
  const bounce = (height: number, f: number) =>
    bot.drive("the spring", (s) => {
      if (s.player.grounded && s.player.y > height - 0.1) return null;
      return { mz: s.player.y > height ? -1 : s.forward < f ? -0.4 : 0 };
    });
  bounce(6, 66);
  bot.go(3, 72).go(-3, 72).go(0, 70.2);
  swap(0, -1, "diamond");
  bot.go(0, 73);
  swap(0, 1, "club");
  bounce(12, 77);
  bot.go(0, 84).go(-3, 87).go(0, 88.2);
  swap(0, 1, "spade");
  bot.jump(0, 92).jump(1.5, 96).jump(0, 100).go(0, 101.3);
  swap(0, 1, "spade");
  bot.go(3, 106);
  swap(0, -1, "spade");
  swap(0, 1, "diamond");
  bot.go(0, 113);
  assert.deepEqual(bot.result, COMPLETE);
});

test("Electron B", () => {
  const bot = new Bot(electron("B"));
  const t = (c: number, r: number, f: number): [number, number] => [(c - 2) * 3, f + (r + 0.5) * 3];
  bot.go(3, 6).press();
  bot.path(t(3, 1, 8), t(1, 1, 8), t(1, 3, 8), t(3, 3, 8), t(3, 5, 8), t(2, 5, 8), t(2, 7, 8));
  bot.path([0, 34], [-6, 36], [6, 36], [0, 38.5]);
  const low = bot.sim.level.boxes.filter((b) => b.color === "beam" && b.h < 1);
  bot.reflex = (s) => low.some((b) => b.visible && s.player.z - b.z > 0 && s.player.z - b.z < 3);
  bot.path(t(2, 1, 40), t(3, 1, 40), t(3, 4, 40), t(2, 4, 40), t(2, 6, 40), t(1, 6, 40));
  bot.path(t(1, 8, 40), [0, 69], [6, 71], [-6, 71], [0, 73.5]);
  bot.reflex = () => false;
  const tiles = bot.sim.level.boxes.filter((b) => b.color === "safe");
  const slider = (f: number) => tiles.find((b) => Math.abs(-b.z - f) < 0.2)!;
  bot.path(t(2, 1, 75));
  const first = slider(82.5);
  bot.until("slider 1", () => Math.abs(first.x) < 0.6 && first.dx > 0);
  bot.drive("getting on", (s) => (s.forward > 82 ? null : { mz: -1, mx: 0.35 }));
  bot.until("the far side", () => first.x > 2.3).go(3, 85.5);
  const flash = bot.sim.level.boxes.find((b) => b.color === "flash")!;
  const second = slider(91.5);
  bot.until("dark", () => !flash.visible).until("lit", () => flash.visible);
  bot.go(3, 88);
  bot.until("slider 2", () => Math.abs(second.x - 3) < 1.8 && flash.visible, 1.2);
  bot
    .go(3, 91.2, { within: 0.6 })
    .until("the near side", () => second.x < 1)
    .go(0, 94.5);
  bot.path(t(2, 7, 75), [-6, 102], [0, 108]);
  assert.deepEqual(bot.result, COMPLETE);
});

test("Master System B", () => {
  const bot = new Bot(mastersys("B"));
  bot.go(6, 6).go(-6, 14).go(0, 15).go(2, 20).press().press().press();
  bot.go(0, 21.4).jump(0, 24.5).go(0, 26.4).jump(0, 29.6).go(0, 31).jump(0, 34.5);
  bot
    .go(-6, 36)
    .go(6, 36)
    .until("decoys", (s) => s.level.status(s).startsWith("DECOYS 4"));
  bot.go(4, 42.6).jump(4, 45.5).go(3.2, 46.9);
  bot.jump(-2, 50.4).go(-2, 51.7).jump(-1, 55).go(6, 58).go(-6, 58).go(0, 59);
  bot.go(5, 62.5).press().press().press().press();
  bot.go(6.6, 76).go(6.6, 85).go(-6, 87).go(0, 87);
  bot.go(-5, 90).press().press().go(-7, 91.5).go(-7, 96.8).press().press();
  bot.go(6.9, 97.8).go(6.9, 104.8).go(6, 108).go(0, 112);
  assert.deepEqual(bot.result, COMPLETE);
});

test("PCW8512 B", () => {
  const bot = new Bot(pcw("B"));
  const roll = (times = 1) => {
    for (let i = 0; i < times; i++) bot.press().wait(0.7);
  };
  bot.go(-4, 6).go(0, 9);
  roll();
  bot.go(3, 17).go(0, 20).go(0, 22.5);
  roll(2);
  bot.go(-3, 30).go(0, 35.5).go(4, 40).go(0, 41);
  roll();
  bot.go(-3, 52);
  roll(2);
  bot.go(0, 59.5).go(4, 64).go(0, 65);
  roll(2);
  bot.go(3, 71);
  roll(3);
  bot.go(0, 80).go(0, 87.5).go(-4, 93).go(0, 98);
  assert.deepEqual(bot.result, COMPLETE);
});
