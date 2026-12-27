/**
 * Sega Master System. The VDP draws at most eight sprites on a line, taking them in table order;
 * the rest are dropped. The player is always the first entry, so entering a full line drops its
 * last sprite, and decoys drop more. A dropped sprite is neither drawn nor there.
 */

import { approach, Plan } from "../plan.ts";
import type { Sim } from "../sim.ts";
import type { Box, Level, Side } from "../types.ts";

export const SPRITES_PER_LINE = 8;
export const DECOYS = 4;
const DECOY_SECONDS = 10;
/** The seconds for which a decoy gives notice that it is going. */
const EXPIRING = 2.5;
const COLUMNS = [-7, -5, -3, -1, 1, 3, 5, 7];

interface Sprite {
  box: Box;
  solid: boolean;
  homeX: number;
  homeZ: number;
  /** Stays put on a line that moves. */
  fixed?: boolean;
}

export interface Line {
  from: number;
  to: number;
  /** In table order: the last are the first to be dropped. */
  sprites: Sprite[];
  strip: Box;
  motion: "still" | "sway" | "chase";
  /** Sprites wanted on the line, including the player and decoys. */
  wanted: number;
}

interface Decoy {
  box: Box;
  left: number;
}

export interface SegaLevel extends Level {
  lines: Line[];
  lineAt(forward: number): Line | null;
}

export function mastersys(side: Side = "A"): SegaLevel {
  const plan = new Plan(side === "A" ? 0x43 : 0x4d);
  const lines: Line[] = [];
  const line = (from: number, to: number, motion: Line["motion"] = "still"): Line => {
    const strip = plan.box(0, 0.01, from, 16, 0.02, to - from, "strip", { solid: false });
    const made: Line = { from, to, sprites: [], strip, motion, wanted: 0 };
    lines.push(made);
    return made;
  };
  const drone = (to: Line, x: number, f: number) => {
    const box = plan.box(x, 0.1, f - 0.85, 1.7, 1.7, 1.7, "drone", {
      solid: false,
      hurt: 18,
      pattern: "glyph",
      glyph: [0x3c, 0x7e, 0xdb, 0xff, 0xff, 0x7e, 0x5a, 0x81],
    });
    to.sprites.push({ box, solid: false, homeX: x, homeZ: box.z });
  };

  const platform = (to: Line, x: number, f: number, w: number, d: number) => {
    const box = plan.box(x, -0.5, f, w, 0.5, d, "platform", { pattern: "grid" });
    to.sprites.push({ box, solid: true, homeX: x, homeZ: box.z });
  };
  const pillar = (x: number, f: number, w: number, d: number) =>
    plan.box(x, 0, f, w, 3, d, "wall", { pattern: "bricks" });

  if (side === "A") {
    plan.floor(0, -4, 36, 16);
    // One line of eight: the player's arrival drops the last.
    const first = line(8, 15);
    for (const x of [1, -5, 7, -1, -7, 3, -3, 5]) drone(first, x, 13.5);
    // The last sprite's place is walled off, so one decoy is needed for the one before it.
    const second = line(21, 29);
    for (const x of [3, 5, -7, 1, -5, -3, -1, 7]) drone(second, x, 27.5);
    plan.box(7, 0, 26.5, 2, 3, 2, "wall", { pattern: "bricks" });

    // Platforms are sprites as well, and those in the middle are last in the table.
    const third = line(36, 45);
    third.strip.visible = false;
    for (const x of [-7, 7, -5, 5, -3, 3, 1, -1]) {
      platform(third, x, 38.5, 1.9, 4);
    }

    plan.floor(0, 45, 108, 16);
    // Two ranks of eight that sway, with the last sprites of the first rank walled off.
    const fourth = line(51, 62, "sway");
    for (const x of COLUMNS) drone(fourth, x, 57);
    for (const x of COLUMNS) drone(fourth, x, 60);
    plan.box(6.5, 0, 56, 3, 3, 2, "wall", { pattern: "bricks" });
    // A long line of hunters.
    const fifth = line(70, 94, "chase");
    for (const [x, f] of [
      [-4, 82],
      [4, 82],
      [0, 86],
      [-7, 78],
      [7, 78],
      [-6, 90],
      [6, 90],
      [0, 92],
    ]) {
      drone(fifth, x, f);
    }

    plan.bit(-6, 0, 4);
    plan.bit(5, 0, 18);
    plan.bit(-1, 0, 32);
    plan.bit(-5, 0, 40.5);
    plan.bit(6, 0, 48);
    plan.bit(-6, 0, 66);
    plan.bit(6, 0, 73);
    plan.bit(-5, 0, 98);
    plan.spark(-6, 0, 32);
    plan.spark(6, 0, 66);
    plan.checkpoint(0, 0, 18);
    plan.checkpoint(0, 0, 33);
    plan.checkpoint(0, 0, 47);
    plan.checkpoint(0, 0, 66.5);
    plan.hint(-4, 16, "ONLY 8 SPRITES FIT ON A LINE. YOU ARE THE NINTH: LOOK FOR THE GAP");
    plan.hint(16, 30, "{POWER} DROPS A DECOY SPRITE. FILL THE LINE TO DROP ANOTHER GUARD");
    plan.hint(30, 46, "PLATFORMS ARE SPRITES TOO. THE LAST IN THE TABLE GO FIRST");
    plan.hint(46, 64, "SIXTEEN GUARDS. DROP DECOYS ON THE STRIP, THEN GO");
    plan.hint(64, 108, "THEY CHASE. FEWER DECOYS MEANS MORE OF THEM");
  } else {
    plan.floor(0, -4, 22, 16);
    // Guards stand on the only bridge: drop them from the line, but not the bridge itself.
    const bridge = line(17, 34);
    platform(bridge, 0, 22.5, 3, 4.5);
    platform(bridge, 0, 27.6, 3, 4);
    drone(bridge, -6, 25);
    drone(bridge, 6, 25);
    drone(bridge, 0, 25.3);
    drone(bridge, 0, 29.6);
    drone(bridge, -6, 29);
    drone(bridge, 6, 29);
    plan.floor(0, 32, 43, 16);
    // Here the platforms are last, so every decoy removes one.
    const trap = line(39, 56, "sway");
    for (const [x, f] of [
      [-6, 46],
      [6.5, 46],
      [-6, 50],
      [0.6, 47],
      [-6, 54.4],
    ]) {
      drone(trap, x, f);
    }
    platform(trap, 4, 43.8, 3, 3.6);
    platform(trap, -2, 48.6, 3, 3.6);
    platform(trap, 4, 48.6, 3, 3.6);
    for (const s of trap.sprites) if (s.solid) s.fixed = true;
    plan.floor(0, 53, 116, 16);
    // Hunters among pillars.
    const hunt = line(62, 84, "chase");
    for (const [x, f] of [
      [0, 74],
      [-5, 78],
      [5, 78],
      [0, 82],
      [-7, 70],
      [7, 70],
      [-3, 83],
      [3, 83],
    ]) {
      drone(hunt, x, f);
    }
    pillar(-3, 68, 2, 2);
    pillar(3, 72, 2, 2);
    pillar(-3, 77, 2, 2);
    // Two full lines, four decoys: two for each.
    const near = line(89, 96);
    for (const x of [1, -1, 3, -3, -5, -7, 5, 7]) drone(near, x, 94.5);
    pillar(6, 93.5, 4, 2);
    const far = line(96.5, 104);
    for (const x of [1, -1, 3, -3, 5, 7, -5, -7]) drone(far, x, 102.5);
    pillar(-6, 101.5, 4, 2);

    plan.bit(6, 0, 6);
    plan.bit(-6, 0, 14);
    plan.bit(0, 0, 29.6);
    plan.bit(-6, 0, 36);
    plan.bit(-2, 0, 50.4);
    plan.bit(6, 0, 58);
    plan.bit(6, 0, 76);
    plan.bit(6, 0, 108);
    plan.spark(6, 0, 36);
    plan.spark(-6, 0, 58);
    plan.spark(-6, 0, 87);
    plan.checkpoint(0, 0, 15);
    plan.checkpoint(0, 0, 34.5);
    plan.checkpoint(0, 0, 59);
    plan.checkpoint(0, 0, 87);
    plan.hint(-4, 34, "THE BRIDGE IS FIRST IN THE TABLE. ITS GUARDS ARE NOT");
    plan.hint(34, 57, "NOW THE PLATFORMS ARE LAST. DO NOT TRUST THE NEAREST, OR A DECOY");
    plan.hint(57, 86, "HUNTERS. USE THE PILLARS");
    plan.hint(86, 116, "TWO FULL LINES AND FOUR DECOYS. THEY LAST TEN SECONDS");
  }

  const decoys: Decoy[] = Array.from({ length: DECOYS }, () => ({
    box: plan.box(0, 0.05, 0, 0.7, 0.7, 0.7, "decoy", {
      solid: false,
      visible: false,
      glow: true,
    }),
    left: 0,
  }));

  const lineAt = (f: number) => lines.find((l) => f >= l.from && f <= l.to) ?? null;

  function drop(sim: Sim): void {
    const p = sim.player;
    const spare = decoys.find((d) => d.left <= 0);
    if (!spare) {
      sim.emit("deny");
      return;
    }
    spare.left = DECOY_SECONDS;
    spare.box.x = p.x;
    spare.box.y = p.y + 0.4;
    spare.box.z = p.z;
    sim.emit("decoy");
  }

  function reset(): void {
    for (const d of decoys) d.left = 0;
    for (const l of lines) {
      for (const s of l.sprites) {
        s.box.x = s.homeX;
        s.box.z = s.homeZ;
      }
    }
  }

  return {
    id: "mastersys",
    start: plan.at(0, 0, 0),
    exit: plan.at(0, 1.2, side === "A" ? 104 : 112),
    killY: -8,
    ...plan.parts,
    lines,
    lineAt,
    update(sim, _input, dt) {
      const p = sim.player;
      if (sim.powerPressed) drop(sim);
      for (const d of decoys) {
        d.left = Math.max(0, d.left - dt);
        // It flickers when it is about to go, but it is on the line until it has gone.
        d.box.visible = d.left > EXPIRING || (d.left > 0 && Math.floor(d.left * 10) % 2 === 0);
      }
      if (Math.abs(p.x) > 7.6) p.x = Math.sign(p.x) * 7.6;
      for (const l of lines) {
        const inLine = (z: number) => -z >= l.from && -z <= l.to;
        const players = inLine(p.z) ? 1 : 0;
        const fakes = decoys.filter((d) => d.left > 0 && inLine(d.box.z)).length;
        const before = players + fakes;
        l.wanted = before + l.sprites.length;
        l.sprites.forEach((s, i) => {
          const drawn = before + i < SPRITES_PER_LINE;
          if (s.box.visible && !drawn && players) sim.emit("drop");
          s.box.visible = drawn;
          s.box.solid = s.solid && drawn;
          if (l.motion === "sway" && !s.fixed) s.box.x = s.homeX + Math.sin(sim.time * 1.6) * 0.9;
          if (l.motion === "chase") {
            const [tx, tz] = players && drawn ? [p.x, p.z] : [s.homeX, s.homeZ];
            const away = Math.hypot(tx - s.box.x, tz - s.box.z) || 1;
            const pace = (4.4 - i * 0.2) * dt;
            s.box.x = approach(s.box.x, tx, (Math.abs(tx - s.box.x) / away) * pace);
            s.box.z = approach(s.box.z, tz, (Math.abs(tz - s.box.z) / away) * pace);
          }
        });
      }
    },
    status(sim) {
      const spare = decoys.filter((d) => d.left <= 0).length;
      const here = lineAt(sim.forward);
      const first = Math.min(...decoys.filter((d) => d.left > 0).map((d) => d.left));
      return (
        `DECOYS ${spare}` +
        (here ? `  LINE ${here.wanted}/${SPRITES_PER_LINE}` : "") +
        (Number.isFinite(first) ? `  LAPSE ${Math.ceil(first)}` : "")
      );
    },
    save: () => null,
    restore: reset,
  };
}
