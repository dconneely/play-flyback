/**
 * Commodore VIC-20. The screen holds character codes and the patterns are held once, so
 * redefining a character changes every copy on the screen. The player carries one definition and
 * swaps it with a character's: solid, hollow or spring.
 */

import { Plan } from "../plan.ts";
import type { Sim } from "../sim.ts";
import { boundsOf } from "../sim.ts";
import type { Box, Level, Side } from "../types.ts";

export type Suit = "heart" | "spade" | "diamond" | "club";
export type Definition = "SOLID" | "HOLLOW" | "SPRING";
type CharacterSet = Record<Suit, Definition> & { carried: Definition };

/** Drawn for this game, not taken from the character ROM. */
export const GLYPHS: Record<Suit, readonly number[]> = {
  heart: [0x00, 0x66, 0xff, 0xff, 0xff, 0x7e, 0x3c, 0x18],
  spade: [0x18, 0x3c, 0x7e, 0xff, 0xff, 0x5a, 0x18, 0x3c],
  diamond: [0x18, 0x3c, 0x7e, 0xff, 0xff, 0x7e, 0x3c, 0x18],
  club: [0x3c, 0x3c, 0x18, 0xdb, 0xff, 0xdb, 0x18, 0x3c],
};

const SPRING_SPEED = 18.8;
const REACH = 7;

/** Each checkpoint loads its own character set, so that no swap can leave a dead end. */
const SETS: Record<Side, CharacterSet[]> = {
  A: [
    { heart: "HOLLOW", spade: "SOLID", diamond: "HOLLOW", club: "SPRING", carried: "SOLID" },
    { heart: "SOLID", spade: "SOLID", diamond: "HOLLOW", club: "SPRING", carried: "HOLLOW" },
    { heart: "SOLID", spade: "HOLLOW", diamond: "HOLLOW", club: "SPRING", carried: "SOLID" },
    { heart: "SOLID", spade: "HOLLOW", diamond: "SOLID", club: "SPRING", carried: "HOLLOW" },
    { heart: "SPRING", spade: "HOLLOW", diamond: "SOLID", club: "HOLLOW", carried: "SOLID" },
    { heart: "SOLID", spade: "SOLID", diamond: "SOLID", club: "SPRING", carried: "HOLLOW" },
  ],
  B: [
    { heart: "HOLLOW", spade: "HOLLOW", diamond: "HOLLOW", club: "SOLID", carried: "SOLID" },
    { heart: "HOLLOW", spade: "HOLLOW", diamond: "HOLLOW", club: "SOLID", carried: "SOLID" },
    { heart: "SPRING", spade: "HOLLOW", diamond: "SOLID", club: "SOLID", carried: "HOLLOW" },
    { heart: "HOLLOW", spade: "HOLLOW", diamond: "SOLID", club: "SPRING", carried: "SOLID" },
    { heart: "HOLLOW", spade: "SOLID", diamond: "SOLID", club: "SPRING", carried: "HOLLOW" },
  ],
};

interface Tile {
  suit: Suit;
  box: Box;
}

export interface VicLevel extends Level {
  tiles: Tile[];
  target(sim: Sim): Suit | null;
  carried(): Definition;
}

export function vic20(side: Side = "A"): VicLevel {
  const plan = new Plan(side === "A" ? 0x42 : 0x54);
  const tiles: Tile[] = [];
  const tile = (suit: Suit, x: number, y: number, f: number, w: number, h: number, d: number) => {
    const box = plan.box(x, y, f, w, h, d, suit, { pattern: "glyph", glyph: GLYPHS[suit] });
    tiles.push({ suit, box });
  };

  if (side === "A") {
    plan.floor(0, -3, 12, 8);
    for (const f of [13, 17, 21]) tile("heart", f === 17 ? 1.5 : 0, -0.6, f, 3, 0.6, 3);
    plan.floor(0, 25, 39, 8);
    tile("spade", 0, 0, 31, 8, 6, 1);
    for (const [x, f] of [
      [0, 40],
      [-2, 44],
      [0, 48],
    ]) {
      tile("diamond", x, -0.6, f, 3, 0.6, 3);
    }
    plan.floor(0, 52, 67, 9);
    tile("club", -2.8, 0, 53, 2.4, 0.3, 2.4);
    tile("heart", 0, 0, 62.5, 3, 0.3, 3);
    plan.floor(0, 67, 76, 8, 6);
    tile("diamond", 0, 5.4, 77.5, 3, 0.6, 3);
    tile("spade", 2, 5.4, 82, 3, 0.6, 3);
    tile("diamond", 0, 5.4, 86.5, 3, 0.6, 3);
    tile("spade", -1, 5.4, 91, 3, 0.6, 3);
    plan.floor(0, 95, 110, 8, 6);
    tile("heart", 0, 6, 101, 8, 6, 1);

    plan.bit(-3, 0, 4);
    plan.bit(1.5, 0, 18.5);
    plan.bit(3, 0, 28);
    plan.bit(-2, 0, 45.5);
    plan.bit(3.5, 0, 57);
    plan.bit(0, 7.5, 64.5);
    plan.bit(2, 6, 83.5);
    plan.bit(3, 6, 98);
    plan.spark(-3, 0, 35);
    plan.spark(-3, 6, 71);
    plan.checkpoint(0, 0, 27);
    plan.checkpoint(0, 0, 36);
    plan.checkpoint(1.5, 0, 53.5);
    plan.checkpoint(0, 6, 70);
    plan.checkpoint(0, 6, 97);
    plan.hint(-3, 14, "{POWER} SWAPS YOUR DEFINITION INTO THE CHARACTER AHEAD: ALL COPIES");
    plan.hint(14, 40, "YOU NOW CARRY WHAT IT USED TO BE. HOLLOW GOES THROUGH WALLS");
    plan.hint(40, 52, "HOLLOW, SOLID: WHICH ONE DO YOU NEED UNDER YOU?");
    plan.hint(52, 68, "THE CLUB IS A SPRING. TAKE IT, THEN PUT IT UNDER THE CLIFF");
    plan.hint(68, 96, "A CHANGE HERE CHANGES THE CHARACTERS BEHIND YOU TOO");
    plan.hint(96, 110, "ONE LAST WALL");
  } else {
    // The bridge and the wall after it are the same character.
    plan.floor(0, -3, 12, 8);
    for (const f of [13, 17, 21]) tile("heart", f === 17 ? -1.5 : 0, -0.6, f, 3, 0.6, 3);
    plan.floor(0, 25, 37, 8);
    tile("heart", 0, 0, 30, 8, 6, 1);
    // Two hollow characters to cross and one definition to give: the club has another.
    tile("club", -2.8, 0, 32.4, 2.4, 0.3, 2.4);
    tile("diamond", 0, -0.6, 38.5, 3, 0.6, 3);
    tile("spade", 2, -0.6, 43, 3, 0.6, 3);
    tile("diamond", 0, -0.6, 47.5, 3, 0.6, 3);
    tile("spade", -2, -0.6, 52, 3, 0.6, 3);
    // One spring for two cliffs.
    plan.floor(0, 56, 69, 9);
    tile("heart", 3, 0, 57.5, 2.4, 0.3, 2.4);
    tile("diamond", 0, 0, 64.5, 3, 0.3, 3);
    plan.floor(0, 69, 80, 8, 6);
    tile("club", 0, 6, 75.5, 3, 0.3, 3);
    plan.floor(0, 80, 89, 8, 12);
    // A bridge and two walls.
    tile("spade", 0, 11.4, 90.5, 3, 0.6, 3);
    tile("spade", 1.5, 11.4, 94.5, 3, 0.6, 3);
    plan.floor(0, 98.5, 117, 8, 12);
    tile("spade", 0, 12, 103, 8, 6, 1);
    tile("diamond", 0, 12, 108, 8, 6, 1);

    plan.bit(3, 0, 6);
    plan.bit(-1.5, 0, 18.5);
    plan.bit(3, 0, 34);
    plan.bit(-2, 0, 53.5);
    plan.bit(-3, 0, 60);
    plan.bit(3, 6, 72);
    plan.bit(-3, 12, 87);
    plan.bit(3, 12, 106);
    plan.spark(3, 0, 27);
    plan.spark(-3, 6, 72);
    plan.checkpoint(0, 0, 32, 1.5);
    plan.checkpoint(0, 0, 57.5, 1.7);
    plan.checkpoint(0, 12, 84);
    plan.checkpoint(0, 12, 100);
    plan.hint(-3, 24, "YOU KNOW HOW THIS WORKS");
    plan.hint(24, 31.5, "THE WALL IS THE SAME CHARACTER AS THE BRIDGE YOU MADE");
    plan.hint(31.5, 56, "TWO KINDS TO CROSS. THE CLUB CAN SPARE A DEFINITION");
    plan.hint(56, 69, "ONE SPRING, TWO CLIFFS");
    plan.hint(69, 80, "TURN ROUND. YOU LEFT SOMETHING DOWN THERE");
    plan.hint(80, 101, "MAKE A BRIDGE OF SPADES");
    plan.hint(101, 117, "WHAT YOU WALKED THROUGH CAN BE USED AGAIN");
  }

  const sets = SETS[side];
  let set: CharacterSet = { ...sets[0] };
  let reached = 0;

  function apply(): void {
    for (const { suit, box } of tiles) {
      box.solid = set[suit] !== "HOLLOW";
      box.ghost = set[suit] === "HOLLOW";
      box.glow = set[suit] === "SPRING";
    }
  }
  apply();

  function target(sim: Sim): Suit | null {
    const p = sim.player;
    let best: Suit | null = null;
    let least = REACH;
    for (const { suit, box } of tiles) {
      const b = boundsOf(box);
      const x = p.x + p.fx * 3;
      const z = p.z + p.fz * 3;
      const dx = Math.max(b.x0 - x, 0, x - b.x1);
      const dz = Math.max(b.z0 - z, 0, z - b.z1);
      const dy = Math.max(b.y0 - p.y, 0, p.y - b.y1);
      const distance = Math.hypot(dx, dy, dz);
      if (distance < least) {
        least = distance;
        best = suit;
      }
    }
    return best;
  }

  return {
    id: "vic20",
    start: plan.at(0, 0, 0),
    exit: side === "A" ? plan.at(0, 7.2, 106) : plan.at(0, 13.2, 113),
    killY: -9,
    ...plan.parts,
    tiles,
    target,
    carried: () => set.carried,
    update(sim) {
      const p = sim.player;
      const now = plan.checkpoints.filter((c) => c.reached).length;
      if (now > reached) {
        reached = now;
        set = { ...sets[now] };
        apply();
      }
      if (sim.powerPressed) {
        const suit = target(sim);
        if (suit) {
          [set[suit], set.carried] = [set.carried, set[suit]];
          apply();
          sim.emit("power");
        } else {
          sim.emit("deny");
        }
      }
      if (p.grounded && tiles.some((t) => t.box === p.ground && set[t.suit] === "SPRING")) {
        p.vy = SPRING_SPEED;
        p.grounded = false;
        p.ground = null;
        sim.emit("spring");
      }
    },
    status(sim) {
      const suit = target(sim);
      return `CARRYING ${set.carried}` + (suit ? `  ${suit.toUpperCase()} IS ${set[suit]}` : "");
    },
    save: () => reached,
    restore() {
      set = { ...sets[reached] };
      apply();
    },
  };
}
