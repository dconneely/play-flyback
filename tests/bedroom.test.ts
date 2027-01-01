import assert from "node:assert/strict";
import { test } from "node:test";
import { bedroom, FOOTSTEPS, LOOKING, QUIET } from "../src/sim/levels/bedroom.ts";
import type { MachineId } from "../src/sim/types.ts";
import { Bot } from "./bot.ts";

/** Routes from the start to each machine. */
const ROUTES: Record<MachineId, (bot: Bot) => Bot> = {
  mk6: (b) => b.go(5, 10).go(5, 24),
  zx81: (b) => b.go(-5, 8.6),
  atom: (b) =>
    ROUTES.vic20(b)
      .go(-16, 14)
      .go(-16, 26)
      .go(-26, 28)
      .go(-23, 33)
      .jump(-23, 34.8)
      .jump(-26, 34.8)
      .jump(-26, 37.5)
      .go(-25, 37),
  vic20: (b) =>
    b.go(-10, 9).go(-10, 18.5).jump(-13.2, 18.5).jump(-13.2, 21.5).jump(-17, 19).go(-20, 14),
  electron: (b) => b.go(1.5, 20).go(1.5, 26).jump(-1.2, 26).jump(-4.5, 28.5),
  mastersys: (b) => b.go(4, 10).go(5, 21).go(12.5, 23.5).jump(15, 27).jump(15, 30).jump(18.5, 30),
  pcw: (b) =>
    b
      .go(4, 10)
      .go(5, 21)
      .go(11.8, 23)
      .go(11.8, 34)
      .jump(15, 35)
      .jump(18.6, 35)
      .jump(22.2, 35)
      .jump(25.8, 35)
      .jump(28.6, 35.5)
      .jump(27, 38)
      .go(24.5, 37.6),
};

for (const id of Object.keys(ROUTES) as MachineId[]) {
  test(`the ${id} can be reached and chosen`, () => {
    const level = bedroom({ patrol: false });
    ROUTES[id](new Bot(level)).press();
    assert.equal(level.chosen, id);
  });
}

test("the dot returns to a safe place beside the machine it left", () => {
  for (const at of Object.keys(ROUTES) as MachineId[]) {
    const bot = new Bot(bedroom({ patrol: false, at }));
    const { y } = bot.sim.player;
    bot.wait(0.5);
    assert.ok(Math.abs(bot.sim.player.y - y) < 0.01, `${at} fell to ${bot.sim.player.y}`);
    assert.equal((bot.sim.level as ReturnType<typeof bedroom>).near, at);
  }
});

test("the television opens only at the end", () => {
  const walk = (open: boolean) =>
    new Bot(bedroom({ patrol: false, open })).go(5, 10).go(5, 21).go(2, 22).go(2, 30).go(-1, 35);
  const closed = walk(false).jump(-1, 37.2).jump(0, 38.4, 1);
  assert.equal(closed.sim.cleared, false);
  assert.equal(walk(true).jump(-1, 37.2).jump(0, 38.4, 1).sim.cleared, true);
});

const CHECK = QUIET + FOOTSTEPS + LOOKING;

test("standing in the open is seen when the door opens", () => {
  const bot = new Bot(bedroom());
  bot.go(3, 20);
  assert.throws(() => bot.wait(CHECK), /died/);
});

test("the footsteps say whether the dot is hidden", () => {
  const seenAt = (x: number, f: number) => {
    const level = bedroom();
    new Bot(level).go(x, f).until("footsteps", () => level.phase === "footsteps", 30);
    return level.seen;
  };
  assert.equal(seenAt(3, 20), true);
  assert.equal(seenAt(5.8, 14.8), false);
});

test("the beanbag throws the dot up to the toy chest", () => {
  const bot = new Bot(bedroom({ patrol: false }));
  bot.go(3.6, 11).jump(3.6, 15.3).jump(9, 15, 1.5);
  assert.ok(bot.seen.get("spring"));
  const springs = () => bot.seen.get("spring") ?? 0;
  // Once to reach the near corner, and once more towards the chest.
  bot.drive("the bounce", (s) => {
    const p = s.player;
    if (p.grounded && p.y > 4.9) return null;
    const [x, f] = springs() < 3 ? [11, 17] : [18, 26];
    const [dx, dz] = [x - p.x, -f - p.z];
    const far = Math.max(1, Math.hypot(dx, dz));
    return { mx: dx / far, mz: dz / far };
  });
});

test("the beanbag hides the dot from the door", () => {
  const bot = new Bot(bedroom());
  bot.go(5.8, 14.8).wait(CHECK);
  assert.equal(bot.sim.deaths, 0);
});
