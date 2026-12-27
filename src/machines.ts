/**
 * What each machine looks like, says and sounds like. The palettes, resolutions and messages
 * follow the real hardware. The Atom colours are MAME's, whose notice is in
 * public/third-party-notices.txt.
 */

import type { MachineId, Side } from "./sim/types.ts";

export type WorldId = MachineId | "bedroom";

export interface Look {
  /** Colours for the names that the level's boxes use. */
  colors: Record<string, number>;
  sky: number;
  fog: number;
  /** The machine's own palette, which the picture is reduced to. Empty for no reduction. */
  palette: number[];
  /** The palette in the machine's two-colour mode. */
  monoPalette?: number[];
  /** Red, green and blue have this many levels each, where the palette is that regular. */
  levels?: number;
  dither: number;
  /** The machine's picture height in pixels and the width of a pixel against its height. */
  lines: number;
  pixelWidth: number;
  /** The share of the picture that the phosphor keeps from one frame to the next. */
  persistence: number;
  /** How much finer the shapes are than the dither, where two colours make their edges harsh. */
  grain?: number;
  player: number;
  camera: { back: number; up: number; ahead: number };
}

export interface Machine {
  id: MachineId;
  name: string;
  /**
   * What its two levels are called. Only cassettes had a side A and a side B: the PCW's discs were
   * turned over too, but their sides were numbered.
   */
  parts: Record<Side, string>;
  /** The power's name, for the display. */
  power: string;
  /** Shown when the dot goes out. */
  error: string;
  /** The hardware fact behind the mechanic. */
  fact: string;
  /** How many voices the sound chip has; 0 for silence. The Atom and PCW had a one-bit speaker. */
  voices: number;
  noise: boolean;
  letters: Record<Side, string>;
  look: Look;
}

const vicPalette = [
  0x000000, 0xffffff, 0xb61f21, 0x4df0ff, 0xb43fff, 0x44e237, 0x1a34ff, 0xdcd71b, 0xca5400,
  0xe9b072, 0xe79293, 0x9af7fd, 0xe09fff, 0x8fe493, 0x8290ff, 0xe5de85,
];
const electronPalette = [
  0x000000, 0xff0000, 0x00ff00, 0xffff00, 0x0000ff, 0xff00ff, 0x00ffff, 0xffffff,
];

export const MACHINES: readonly Machine[] = [
  {
    id: "mk6",
    name: "COLOUR TV GAME MK 6",
    parts: { A: "GAME 1", B: "GAME 2" },
    power: "SERVE",
    error: "OUT OF PLAY",
    fact: "ONE CHIP, NO PROGRAM: THE BALL LEAVES A BAT AT 20 OR 40 DEGREES",
    voices: 0,
    noise: false,
    letters: { A: "F", B: "B" },
    look: {
      colors: {
        field: 0x00a000,
        line: 0xffffff,
        left: 0x0000ff,
        right: 0xffff00,
        sight: 0xffffff,
      },
      sky: 0x00a000,
      fog: 0,
      palette: [0x00a000, 0xffffff, 0x0000ff, 0xffff00],
      dither: 0.35,
      lines: 312,
      pixelWidth: 1.6,
      persistence: 0.3,
      player: 0xffffff,
      camera: { back: 9.5, up: 7.5, ahead: 4 },
    },
  },
  {
    id: "zx81",
    name: "ZX81",
    parts: { A: "SIDE A", B: "SIDE B" },
    power: "FAST",
    error: "RAM PACK WOBBLE",
    fact: "THE PROCESSOR DRAWS THE PICTURE. FAST MODE STOPS DRAWING IT",
    voices: 0,
    noise: false,
    letters: { A: "L", B: "E" },
    look: {
      colors: { floor: 0xf2f2f2, wall: 0x8a8a8a, gate: 0x505050, pack: 0x101010 },
      sky: 0xffffff,
      fog: 0,
      palette: [0x000000, 0xffffff],
      dither: 0.95,
      grain: 2,
      lines: 192,
      pixelWidth: 1,
      persistence: 0.25,
      player: 0x000000,
      camera: { back: 7, up: 13, ahead: 2 },
    },
  },
  {
    id: "atom",
    name: "ATOM",
    parts: { A: "SIDE A", B: "SIDE B" },
    power: "PLOT",
    error: "ERROR 94",
    fact: "IN ATOM BASIC THE COLON IS EXCLUSIVE-OR",
    voices: 1,
    noise: false,
    letters: { A: "Y", B: "D" },
    look: {
      colors: { c1: 0x30d200, c2: 0x5f48e0, c3: 0xb83c40, c4: 0xc1e500 },
      sky: 0x263016,
      fog: 0.012,
      palette: [0x30d200, 0xc1e500, 0x4c3ab4, 0x9a3236, 0x263016],
      dither: 0.3,
      lines: 192,
      pixelWidth: 1,
      persistence: 0.25,
      player: 0xffffff,
      camera: { back: 9.5, up: 6.5, ahead: 4 },
    },
  },
  {
    id: "vic20",
    name: "VIC-20",
    parts: { A: "CASSETTE", B: "CARTRIDGE" },
    power: "REDEFINE",
    error: "?OUT OF CHARGE ERROR",
    fact: "ONE PATTERN PER CHARACTER: REDEFINE IT AND EVERY COPY CHANGES",
    voices: 3,
    noise: true,
    letters: { A: "B", B: "T" },
    look: {
      colors: {
        floor: 0x4df0ff,
        heart: 0xb61f21,
        spade: 0x1a34ff,
        diamond: 0xca5400,
        club: 0x44e237,
      },
      sky: 0xffffff,
      fog: 0.006,
      palette: vicPalette,
      dither: 0.2,
      lines: 284,
      pixelWidth: 1.7,
      persistence: 0.25,
      player: 0xb43fff,
      camera: { back: 10, up: 7, ahead: 4 },
    },
  },
  {
    id: "electron",
    name: "ELECTRON",
    parts: { A: "SIDE A", B: "SIDE B" },
    power: "MODE",
    error: "BLOCK?",
    fact: "IN MODES 0 TO 3 THE DISPLAY TAKES THE MEMORY AND THE PROCESSOR WAITS",
    voices: 1,
    noise: true,
    letters: { A: "A", B: "I" },
    look: {
      colors: {
        pad: 0xffff00,
        trap: 0xff2020,
        safe: 0x00ffff,
        flash: 0xff00ff,
        tile: 0xd0d0d0,
        beam: 0xffffff,
      },
      sky: 0x000000,
      fog: 0.012,
      palette: electronPalette,
      monoPalette: [0x000000, 0xffffff],
      dither: 0.45,
      lines: 256,
      pixelWidth: 1,
      persistence: 0.25,
      player: 0xffffff,
      camera: { back: 9, up: 9, ahead: 4 },
    },
  },
  {
    id: "mastersys",
    name: "MASTER SYSTEM",
    parts: { A: "ROUND 1", B: "ROUND 2" },
    power: "DECOY",
    error: "SOFTWARE ERROR",
    fact: "EIGHT SPRITES ON A LINE. THE NINTH IS NOT DRAWN",
    voices: 3,
    noise: true,
    letters: { A: "C", B: "M" },
    look: {
      colors: {
        floor: 0x55aa55,
        strip: 0xffff55,
        drone: 0xff5555,
        wall: 0xaa5500,
        platform: 0xffaa00,
        decoy: 0xffffff,
      },
      sky: 0x55aaff,
      fog: 0.007,
      palette: [],
      levels: 4,
      dither: 0.6,
      lines: 192,
      pixelWidth: 1.2,
      persistence: 0.25,
      player: 0xffffff,
      camera: { back: 9.5, up: 9, ahead: 4 },
    },
  },
  {
    id: "pcw",
    name: "PCW8512",
    parts: { A: "SIDE 1", B: "SIDE 2" },
    power: "ROLL",
    error: "DISC NOT READY",
    fact: "THE ROLLER TABLE SAYS WHERE EACH LINE COMES FROM. IT IS A LOOP",
    voices: 1,
    noise: false,
    letters: { A: "K", B: "E" },
    look: {
      colors: {
        pad: 0x2c9900,
        storey: 0x3fd900,
        block: 0x2a9200,
        spike: 0x7dff48,
        head: 0xb8ff98,
      },
      sky: 0x000000,
      fog: 0.012,
      palette: [0x000000, 0x4aff00],
      dither: 0.95,
      lines: 256,
      pixelWidth: 0.75,
      persistence: 0.82,
      player: 0x4aff00,
      camera: { back: 10.5, up: 7, ahead: 4 },
    },
  },
];

export const machine = (id: MachineId): Machine => MACHINES.find((m) => m.id === id)!;

export const BEDROOM_LOOK: Look = {
  colors: {
    carpet: 0x5d6b52,
    wall: 0x7a6a58,
    duvet: 0x3f5fa8,
    wood: 0x8a5a34,
    drawer: 0xa5703f,
    pillow: 0xd8d2c0,
    teddy: 0xb07b3c,
    comic: 0xd9b23a,
    book: 0x8f2f2f,
    lamp: 0xc05a28,
    mug: 0xe6e2d6,
    crate: 0x3d7a68,
    cassette: 0xc9c3b0,
    chest: 0xa83c32,
    brick: 0xd23b30,
    brick2: 0x2f62b8,
    beanbag: 0xa9631f,
    bag: 0x2c3a63,
    shoe: 0xd6d6d6,
    stand: 0x4e3521,
    tv: 0x2b2420,
    clock: 0x3a2a20,
    mk6: 0xc8c6bc,
    zx81: 0x17171a,
    atom: 0xd8d0b8,
    vic20: 0xe4dcc4,
    electron: 0xdcd2b6,
    mastersys: 0x18181b,
    pcw: 0xd3cbb4,
  },
  sky: 0x070912,
  fog: 0,
  palette: [],
  dither: 0,
  lines: 400,
  pixelWidth: 1,
  persistence: 0.15,
  player: 0xffffff,
  camera: { back: 10.5, up: 8.5, ahead: 4 },
};
