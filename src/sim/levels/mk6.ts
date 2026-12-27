/**
 * Binatone Colour TV Game MK 6. The console has no processor: its games are the logic of one chip,
 * which returns the ball at 20 or 40 degrees and takes it across the field in 0.65 s at high speed.
 * Here the player is the ball, so the serve goes only at those angles and lasts that long.
 */

import { approach, clamp, Plan } from "../plan.ts";
import { boundsOf } from "../sim.ts";
import type { Sim } from "../sim.ts";
import type { Box, Input, Level, Side, Vec } from "../types.ts";

export const SERVE_SECONDS = 0.65;
const SERVE_SPEED = 20;
const COOLDOWN = 0.5;
const EDGE = 7.6;
/** Seconds that the rifle's sight follows, then holds still, before it fires. */
const AIM = 1.3;
const HOLD = 0.45;
/** The low ball speed's crossing time, which paces the squash players' turns. */
const TURN = 1.3;
const ANGLES = [-40, -20, 0, 20, 40].map((a) => (a * Math.PI) / 180);

interface Bat {
  box: Box;
  speed: number;
  /** The range of the player's distance over which the bat follows. */
  from: number;
  to: number;
  low: number;
  high: number;
  offset: number;
  squash: 0 | 1 | null;
}

export interface Mk6Level extends Level {
  /** Points along the next serve, or none while it is not ready. */
  course(sim: Sim): Vec[];
}

export function mk6(side: Side = "A"): Mk6Level {
  const plan = new Plan(side === "A" ? 0x46 : 0x42);
  /** A stretch of field with its dotted sidelines. */
  const field = (from: number, to: number) => {
    plan.box(0, -1, from, 16, 1, to - from, "field");
    for (let f = from; f < to - 0.5; f += 1.5) {
      for (const x of [-8.3, 8.3]) plan.box(x, -0.4, f, 0.5, 0.8, 0.75, "line", { solid: false });
    }
  };
  const centreLine = (f: number) => {
    for (let x = -7.5; x < 8; x += 1.5) {
      plan.box(x, 0, f, 0.8, 0.03, 0.3, "line", { solid: false });
    }
  };

  const mark = (x: number, f: number, w: number, d: number) =>
    plan.box(x, 0, f, w, 0.03, d, "line", { solid: false });
  /** The area in front of a goalmouth. */
  const area = (goal: number) => {
    mark(0, goal - 9, 11, 0.25);
    for (const x of [-5.4, 5.4]) mark(x, goal - 9, 0.25, 9);
  };
  /** A centre circle, in the chip's square pixels. */
  const circle = (f: number) => {
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      mark(Math.cos(a) * 3.2, f + Math.sin(a) * 3.2 - 0.2, 0.4, 0.4);
    }
  };

  const bats: Bat[] = [];
  const bat = (x: number, f: number, w: number, color: string, more: Partial<Bat>): void => {
    const box = plan.box(x, 0, f, w, 2.6, 0.8, color, { solid: false });
    bats.push({
      box,
      speed: 5.5,
      from: f - 22,
      to: f + 1,
      low: -8,
      high: 8,
      offset: 0,
      squash: null,
      ...more,
    });
  };

  if (side === "A") {
    field(-4, 112);
    [18, 56, 88].forEach(centreLine);
    circle(56);
    area(70);
    // Tennis: one bat.
    bat(0, 30, 4, "right", {});
    // Football: two forwards that move together, then a goalkeeper in the goalmouth.
    bat(-4, 48, 2.6, "right", { speed: 4, offset: -3.6, from: 38 });
    bat(4, 48, 2.6, "right", { speed: 4, offset: 3.6, from: 38 });
    bat(0, 68.9, 3, "right", { speed: 3.6, low: -2.2, high: 2.2, from: 49 });
    for (const x of [-6, 6]) plan.box(x, 0, 70, 4, 2.6, 0.8, "line", { pattern: "dots" });
    // Squash: two bats, of which only the active player's returns the ball.
    bat(0, 92, 7, "left", { speed: 6.5, squash: 0, from: 74 });
    bat(0, 98, 7, "right", { speed: 6.5, squash: 1, from: 74 });

    plan.bit(-6, 0, 10);
    plan.bit(6, 0, 25);
    plan.bit(0, 0, 38);
    plan.bit(-6.5, 0, 53);
    plan.bit(6.5, 0, 67);
    plan.bit(0, 0, 76);
    plan.bit(-6, 0, 95.4);
    plan.bit(6, 0, 102);
    plan.spark(0, 0, 44);
    plan.spark(0, 0, 84);
    plan.checkpoint(0, 0, 36);
    plan.checkpoint(0, 0, 74);
    plan.hint(-4, 9, "YOU ARE THE BALL. MOVE WITH WASD OR THE ARROWS");
    plan.hint(9, 35, "{POWER} SERVES YOU AT 0, 20 OR 40 DEGREES. GET PAST THE BAT");
    plan.hint(35, 58, "THE BATS FOLLOW YOU. LEAN ONE WAY, THEN SERVE THE OTHER");
    plan.hint(58, 73, "DRAW THE GOALKEEPER TO ONE POST, THEN CROSS THE GOALMOUTH");
    plan.hint(73, 110, "SQUASH: ONLY THE SOLID BAT IS IN PLAY. THEY TAKE TURNS");
  } else {
    field(-4, 14);
    field(24, 68);
    field(71, 92);
    field(101, 122);
    centreLine(56);
    circle(56);
    mark(0, 104, 11, 0.25);
    for (const x of [-5.4, 5.4]) mark(x, 104, 0.25, 6);
    // The chip's hidden football game: three bats against two.
    for (const x of [-5, 0, 5]) bat(x, 34, 2.2, "right", { speed: 4, offset: x, from: 24 });
    for (const x of [-3.4, 3.4]) bat(x, 40, 2.6, "left", { speed: 5, offset: x, from: 24 });
    // A rifle game, with the player as the target.
    bat(0, 62, 4.5, "right", { speed: 4.5, from: 50 });
    // A goalkeeper beyond a pit.
    bat(0, 108.9, 3, "right", { speed: 3.6, low: -2.2, high: 2.2, from: 92 });
    for (const x of [-6, 6]) plan.box(x, 0, 110, 4, 2.6, 0.8, "line", { pattern: "dots" });

    plan.bit(-6, 0, 8);
    plan.bit(0, 1, 19);
    plan.bit(6.5, 0, 37);
    plan.bit(-6, 0, 46);
    plan.bit(6, 0, 58);
    plan.bit(-6, 0, 73);
    plan.bit(6, 0, 88);
    plan.bit(6.5, 0, 108);
    plan.spark(5, 0, 47);
    plan.spark(5, 0, 80);
    plan.checkpoint(0, 0, 26);
    plan.checkpoint(0, 0, 47);
    plan.checkpoint(0, 0, 80);
    plan.hint(-4, 25, "TOO WIDE TO JUMP. JUMP, THEN SERVE IN THE AIR");
    plan.hint(25, 46, "THE HIDDEN GAME: THREE BATS AGAINST TWO");
    plan.hint(46, 78, "THE RIFLE GAME. YOU ARE THE TARGET: KEEP MOVING");
    plan.hint(78, 122, "OVER THE PIT, PAST THE GOALKEEPER");
  }

  const goals = side === "A" ? [33, 72, 101] : [44, 74, 112];
  let state = { turn: 0, cooldown: 0, score: 0, aim: 0 };

  /** The rifle games' sight: it follows the player, holds still, then fires. */
  const sight =
    side === "B"
      ? plan.box(0, 0.02, 60, 3, 0.04, 3, "sight", {
          solid: false,
          visible: false,
          pattern: "glyph",
          glyph: [0x3c, 0x42, 0x99, 0xbd, 0xbd, 0x99, 0x42, 0x3c],
        })
      : null;

  function shoot(sim: Sim, dt: number): void {
    if (!sight) return;
    const p = sim.player;
    sight.visible = sim.forward > 50 && sim.forward < 77;
    if (!sight.visible) {
      state.aim = 0;
      sight.x = 0;
      sight.z = -66;
      return;
    }
    const before = state.aim;
    state.aim += dt;
    if (state.aim < AIM) {
      sight.x = approach(sight.x, p.x, 6 * dt);
      sight.z = approach(sight.z, p.z, 6 * dt);
    } else if (before < AIM) {
      sim.emit("gate");
    }
    sight.glow = state.aim >= AIM;
    if (state.aim > AIM + HOLD) {
      state.aim = 0;
      sim.emit("score");
      const [dx, dz] = [p.x - sight.x, p.z - sight.z];
      if (Math.hypot(dx, dz) < 1.7 && p.y < 2) sim.hurt(30, dx * 5, dz * 5);
    }
  }

  let next = { angle: 0, away: -1 };

  /** The angle nearest to the way that the player is steering. */
  function aim(input: Input): void {
    const away = input.mz <= 0.3 ? -1 : 1;
    const wanted = Math.atan2(input.mx, Math.max(Math.abs(input.mz), 0.001));
    const aimed = Math.hypot(input.mx, input.mz) < 0.2 ? 0 : wanted;
    const angle = ANGLES.reduce((a, b) => (Math.abs(b - aimed) < Math.abs(a - aimed) ? b : a));
    next = { angle, away };
  }

  function course(sim: Sim): Vec[] {
    if (state.cooldown > 0 || sim.dead > 0) return [];
    const { x, y, z } = sim.player;
    return Array.from({ length: 9 }, (_, i) => {
      const far = ((i + 1) / 9) * SERVE_SPEED * SERVE_SECONDS;
      let across = x + Math.sin(next.angle) * far;
      // It rebounds from the sidelines.
      if (Math.abs(across) > EDGE) across = Math.sign(across) * EDGE * 2 - across;
      return { x: across, y, z: z + Math.cos(next.angle) * far * next.away };
    });
  }

  function serve(sim: Sim): void {
    sim.launch(
      Math.sin(next.angle) * SERVE_SPEED,
      Math.cos(next.angle) * SERVE_SPEED * next.away,
      SERVE_SECONDS,
      true,
    );
    state.cooldown = SERVE_SECONDS + COOLDOWN;
    sim.emit("power");
  }

  return {
    id: "mk6",
    start: plan.at(0, 0, 0),
    killY: -8,
    exit: plan.at(0, 1.2, side === "A" ? 108 : 118),
    ...plan.parts,
    course,
    update(sim, input, dt) {
      const p = sim.player;
      state.turn = (state.turn + dt) % (TURN * 2);
      state.cooldown = Math.max(0, state.cooldown - dt);
      aim(input);
      if (sim.powerPressed) {
        if (state.cooldown === 0) serve(sim);
        else sim.emit("deny");
      }
      if (Math.abs(p.x) > EDGE) {
        p.x = clamp(p.x, -EDGE, EDGE);
        if (p.lock > 0 && p.bounce) sim.emit("wall");
        p.vx = p.lock > 0 && p.bounce ? -Math.sign(p.x) * Math.abs(p.vx) : 0;
      }
      if (sim.forward < -3) p.z = 3;
      shoot(sim, dt);
      const active = state.turn < TURN ? 0 : 1;
      for (const b of bats) {
        const inPlay = b.squash === null || b.squash === active;
        b.box.ghost = !inPlay;
        if (sim.forward > b.from && sim.forward < b.to) {
          const half = b.box.w / 2;
          const low = Math.max(b.low, -8 + half);
          const high = Math.min(b.high, 8 - half);
          b.box.x = approach(b.box.x, clamp(p.x + b.offset, low, high), b.speed * dt);
        }
        if (inPlay && p.invulnerable === 0 && sim.overlaps(boundsOf(b.box))) {
          const side = p.z > b.box.z ? 1 : -1;
          const cut = clamp((p.x - b.box.x) / b.box.w, -0.5, 0.5);
          p.charge -= 10;
          p.invulnerable = 0.35;
          sim.launch(cut * 12, side * 13, 0.4, true);
          sim.emit("bat");
        }
      }
      if (state.score < goals.length && sim.forward > goals[state.score]) {
        state.score++;
        sim.emit("score");
      }
    },
    status: () => `SERVE ${state.cooldown === 0 ? "READY" : "-----"}  SCORE ${state.score}`,
    save: () => ({ ...state }),
    restore(saved) {
      state = saved as typeof state;
    },
  };
}
