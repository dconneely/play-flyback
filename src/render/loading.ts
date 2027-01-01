/**
 * How each machine started a game. The times are far shorter than the real ones. The sources are in
 * docs/research/0001-how-the-machines-loaded-a-game.md.
 */

import type { Machine } from "../machines.ts";
import type { MachineId, Side } from "../sim/types.ts";
import { ADVANCE, LINE } from "./font.ts";
import type { Hud } from "./hud.ts";

/** What fills the screen in place of text. */
type Stage = "field" | "stripes" | "cartridge" | "title" | "lines";

export type Noise = "key" | "tape" | "disc" | "click" | "bat";

type Step =
  /** Typed at a prompt, one key at a time. A ZX81 key can be a whole word. */
  | { keys: string[]; prompt?: string }
  | { print: string; seconds?: number }
  /** Something that takes time, with a line of text that may change as it goes. */
  | { seconds: number; noise?: Noise; stage?: Stage; line?: (share: number) => string };

const KEY_SECONDS = 0.1;
const PRINT_SECONDS = 0.12;

const typed = (text: string, prompt = ""): Step => ({ keys: [...text], prompt });
const hex = (n: number) => n.toString(16).toUpperCase().padStart(2, "0");

/** The blocks that the Electron counts as it loads them. */
const BLOCKS = 10;

export function steps(id: MachineId, side: Side): Step[] {
  const name = `FLYBACK-${side}`;
  switch (id) {
    case "mk6":
      return [{ seconds: 2.4, stage: "field" }];
    case "zx81":
      return [
        { keys: ["LOAD ", '"', side, '"'] },
        { print: "", seconds: 0.2 },
        { seconds: 1.8, stage: "stripes", noise: "tape" },
        { print: "0/0", seconds: 0.4 },
      ];
    case "atom":
      return [
        { print: "ACORN ATOM" },
        typed(`*RUN"${name}"`, ">"),
        { print: "PLAY TAPE", seconds: 0.4 },
        { seconds: 1.6, noise: "tape" },
      ];
    case "vic20":
      // A cartridge starts by itself.
      if (side === "B") {
        return [
          { seconds: 1.1, stage: "cartridge" },
          { seconds: 1.4, stage: "title", noise: "click" },
        ];
      }
      return [
        { print: "**** CBM BASIC V2 ****" },
        { print: "3583 BYTES FREE" },
        { print: "" },
        { print: "READY.", seconds: 0.2 },
        typed("LOAD"),
        { print: "PRESS PLAY ON TAPE", seconds: 0.4 },
        { print: "OK" },
        { print: "SEARCHING", seconds: 0.4 },
        { print: "FOUND FLYBACK" },
        { print: "LOADING" },
        { seconds: 1.2, noise: "tape" },
        { print: "READY.", seconds: 0.2 },
        typed("RUN"),
      ];
    case "electron":
      return [
        { print: "ACORN ELECTRON" },
        { print: "" },
        { print: "BASIC" },
        { print: "", seconds: 0.1 },
        typed('CHAIN""', ">"),
        { print: "SEARCHING", seconds: 0.5 },
        { print: "" },
        { print: "LOADING" },
        { print: "" },
        {
          seconds: 1.8,
          noise: "tape",
          line: (share) => `${name}  ${hex(Math.min(BLOCKS, Math.floor(share * (BLOCKS + 1))))}`,
        },
      ];
    case "mastersys":
      return [
        { seconds: 1.1, stage: "cartridge" },
        { seconds: 1.4, stage: "title", noise: "click" },
      ];
    case "pcw":
      return [
        { seconds: 1.5, stage: "lines", noise: "disc" },
        { print: "CP/M PLUS 1.4" },
        { print: "", seconds: 0.3 },
        typed("FLYBACK", "A>"),
        { print: "", seconds: 0.1 },
        { seconds: 0.6, noise: "disc" },
      ];
  }
}

export interface Moment {
  lines: string[];
  /** Whether the last line is being typed. */
  typing: boolean;
  /** The number of keys pressed so far. */
  keys: number;
  /** Which step it is, or -1 when they have all finished. */
  step: number;
  stage: Stage | null;
  /** How much of the step is done, from 0 to 1. */
  share: number;
}

const secondsOf = (s: Step) =>
  "keys" in s ? (s.keys.length + 1) * KEY_SECONDS : (s.seconds ?? PRINT_SECONDS);

/** What the screen shows at a time. */
export function momentAt(list: Step[], time: number): Moment {
  const lines: string[] = [];
  let keys = 0;
  let left = time;
  for (const [step, s] of list.entries()) {
    const seconds = secondsOf(s);
    const share = Math.min(1, left / seconds);
    const now = left < seconds;
    if ("keys" in s) {
      const count = now ? Math.floor(left / KEY_SECONDS) : s.keys.length;
      keys += count;
      lines.push((s.prompt ?? "") + s.keys.slice(0, count).join(""));
    } else if ("print" in s) lines.push(s.print);
    else if (s.line) lines.push(s.line(share));
    if (now) {
      const stage = "stage" in s ? (s.stage ?? null) : null;
      return { lines, typing: "keys" in s, keys, step, stage, share };
    }
    left -= seconds;
  }
  return { lines, typing: false, keys, step: -1, stage: null, share: 1 };
}

interface Paper {
  paper: string;
  ink: string;
  border: string;
  /** Characters across the screen. */
  columns: number;
}

const PAPERS: Record<MachineId, Paper> = {
  mk6: { paper: "#00a000", ink: "#ffffff", border: "#00a000", columns: 32 },
  zx81: { paper: "#ffffff", ink: "#000000", border: "#ffffff", columns: 32 },
  atom: { paper: "#263016", ink: "#30d200", border: "#000000", columns: 32 },
  vic20: { paper: "#ffffff", ink: "#1a34ff", border: "#4df0ff", columns: 22 },
  electron: { paper: "#000000", ink: "#ffffff", border: "#000000", columns: 40 },
  mastersys: { paper: "#000000", ink: "#ffffff", border: "#000000", columns: 32 },
  // It had 90, which would be too small to read here.
  pcw: { paper: "#000000", ink: "#4aff00", border: "#000000", columns: 40 },
};

interface Case {
  shell: string;
  label: string;
  body: string;
  trim: string;
}

/** The colours of the cartridges, and of the machines that take them. */
const CASES: Partial<Record<MachineId, Case>> = {
  mastersys: { shell: "#1c1c22", label: "#c81e32", body: "#2c2c34", trim: "#c81e32" },
  vic20: { shell: "#3a2c24", label: "#1a34ff", body: "#d8cdb4", trim: "#8a7a60" },
};

export class Loading {
  private time = 0;
  private before = { step: -1, keys: 0, hits: 0 };
  private readonly list: Step[];
  private readonly id: MachineId;
  private readonly side: Side;
  private readonly name: string;
  private readonly part: string;

  constructor({ id, name, parts }: Machine, side: Side) {
    this.id = id;
    this.side = side;
    this.name = name;
    this.part = parts[side];
    this.list = steps(id, side);
  }

  /** Moves on, and returns the noises that begin. The result is null when it has finished. */
  update(dt: number): { noise: Noise; seconds: number }[] | null {
    this.time += dt;
    const { step, keys, share } = momentAt(this.list, this.time);
    if (step < 0) return null;
    const out: { noise: Noise; seconds: number }[] = [];
    const s = this.list[step];
    if (keys > this.before.keys) out.push({ noise: "key", seconds: 0 });
    if (step !== this.before.step && "noise" in s && s.noise) {
      out.push({ noise: s.noise, seconds: s.seconds });
    }
    const hits = this.id === "mk6" ? Math.floor(share * CROSSINGS) : 0;
    if (hits > this.before.hits) out.push({ noise: "bat", seconds: 0 });
    this.before = { step, keys, hits };
    return out;
  }

  draw(hud: Hud, flicker: boolean): void {
    const { context: c, width, height } = hud;
    const { paper, ink, border, columns } = PAPERS[this.id];
    const { lines: all, typing, stage, share } = momentAt(this.list, this.time);
    // The picture is four by three, inside a border.
    const h = Math.min(height * 0.86, width * 0.9 * 0.75);
    const w = (h * 4) / 3;
    const [x, y] = [(width - w) / 2, (height - h) / 2];
    c.fillStyle = border;
    c.fillRect(0, 0, width, height);
    c.fillStyle = paper;
    c.fillRect(x, y, w, h);
    const scale = Math.max(1, Math.floor((w / (columns * ADVANCE)) * 2) / 2);
    const pitch = LINE * scale;
    // A full screen scrolls.
    const lines = all.slice(-Math.max(1, Math.floor(h / pitch) - (typing ? 1 : 2)));

    if (stage === "stripes") stripes(hud, share, this.time, flicker);
    else if (stage === "lines") bootLines(hud, [x, y, w, h], share, flicker);
    else if (stage === "field") this.field(hud, x, y, w, h, share);
    else if (stage === "cartridge") this.cartridge(hud, x, y, w, h, share);
    else if (stage === "title") {
      const big = scale * 2;
      hud.centred(this.name, y + h * 0.4, ink, big);
      hud.centred(this.part, y + h * 0.4 + LINE * big * 1.6, CASES[this.id]!.label, scale);
    } else {
      // The ZX81 types along the bottom of the screen, and the rest from the top.
      const zx81 = this.id === "zx81";
      const top = zx81 ? y + h - pitch * (lines.length + 1) : y + pitch;
      lines.forEach((line, i) => hud.text(line, x + scale * 2, top + i * pitch, ink, scale));
      const last = lines.length - 1;
      const at = x + scale * 2 + (typing ? lines[last].length * ADVANCE * scale : 0);
      const row = top + (typing ? last : last + 1) * pitch;
      if (zx81 && typing) {
        // K until there is a keyword, and L after it.
        c.fillStyle = ink;
        c.fillRect(at - scale, row - scale, (ADVANCE + 1) * scale, 9 * scale);
        hud.text(lines[last] ? "L" : "K", at, row, paper, scale);
      } else if (!zx81 && (!flicker || Math.floor(this.time * 4) % 2 === 0)) {
        c.fillStyle = ink;
        const solid = this.id === "vic20" || this.id === "atom" || this.id === "pcw";
        if (solid) c.fillRect(at, row, 5 * scale, 7 * scale);
        else c.fillRect(at, row + 6 * scale, 5 * scale, scale);
      }
    }
    hud.say(`Loading ${this.name}, ${this.part}.`);
  }

  /** Tennis, which plays as soon as the switch is on. */
  private field(hud: Hud, x: number, y: number, w: number, h: number, share: number): void {
    const { context: c } = hud;
    const unit = h / 60;
    const rect = (color: string, u: number, v: number, a: number, b: number) => {
      c.fillStyle = color;
      c.fillRect(x + u * w - (a * unit) / 2, y + v * h - (b * unit) / 2, a * unit, b * unit);
    };
    for (const v of [0.06, 0.94]) rect("#ffffff", 0.5, v, w / unit, 1.4);
    for (let v = 0.1; v < 0.92; v += 0.06) rect("#ffffff", 0.5, v, 0.8, 1.8);
    // The ball crosses, and each bat is there to meet it.
    const run = share * CROSSINGS;
    const part = run % 1;
    const across = Math.floor(run) % 2 === 0 ? part : 1 - part;
    const wave = (t: number) => 0.5 + 0.26 * Math.sin(t * 2.1 + 0.5);
    rect("#ffff00", 0.07, wave(Math.round(run / 2) * 2), 1.4, 9);
    rect("#0000ff", 0.93, wave(Math.round((run - 1) / 2) * 2 + 1), 1.4, 9);
    const [from, to] = [wave(Math.floor(run)), wave(Math.floor(run) + 1)];
    rect("#ffffff", 0.08 + across * 0.84, from + (to - from) * part, 1.6, 1.6);
    const size = Math.max(2, Math.floor(unit));
    hud.centred(`0   ${this.side === "A" ? 0 : 1}`, y + h * 0.12, "#ffffff", size * 1.5);
    hud.caption(`${this.part}. NO PROGRAM TO LOAD: SWITCH ON AND PLAY`, y + h * 0.8);
  }

  /** The cartridge going into its slot. */
  private cartridge(hud: Hud, x: number, y: number, w: number, h: number, share: number): void {
    const { context: c } = hud;
    const rect = (color: string, u: number, v: number, a: number, b: number) => {
      c.fillStyle = color;
      c.fillRect(x + u * w, y + v * h, a * w, b * h);
    };
    const { shell, label, body, trim } = CASES[this.id]!;
    const slide = Math.min(1, share * 1.35);
    const down = 0.1 + 0.3 * slide * slide;
    rect(shell, 0.35, down, 0.3, 0.38);
    rect(label, 0.38, down + 0.04, 0.24, 0.2);
    const scale = Math.max(1, Math.floor(w / 300));
    hud.centred("FLYBACK", y + (down + 0.1) * h, "#ffffff", scale);
    hud.centred(this.part, y + (down + 0.1) * h + LINE * scale, "#ffffff", scale);
    // The console is in front, so that the cartridge goes down behind its edge.
    rect(body, 0.14, 0.62, 0.72, 0.2);
    rect("#0c0c10", 0.32, 0.62, 0.36, 0.025);
    rect(trim, 0.14, 0.78, 0.72, 0.015);
    rect(slide === 1 ? "#ff3020" : "#401010", 0.8, 0.7, 0.025, 0.02);
  }
}

/** Times that the ball crosses the field while the MK 6 is starting. */
const CROSSINGS = 4;

/**
 * The tape's signal, which also reached the television: thin lines, then broad ones. Without
 * `flicker` they are still, and close in brightness, because strong stripes can cause seizures too.
 */
function stripes(hud: Hud, share: number, now: number, flicker: boolean): void {
  const { context: c, width, height } = hud;
  const time = flicker ? now : 0;
  c.fillStyle = flicker ? "#ffffff" : "#808080";
  c.fillRect(0, 0, width, height);
  c.fillStyle = flicker ? "#000000" : "#707070";
  const data = share > 0.3;
  const pitch = data ? height / 34 : height / 90;
  const drift = (time * 9 * pitch) % (pitch * 2);
  for (let i = -2; i * pitch < height; i += 2) {
    // The data's lines differ in breadth from bit to bit.
    const broad = data ? 0.6 + 0.8 * Math.abs(Math.sin(i * 12.9 + Math.floor(time * 14))) : 1;
    c.fillRect(0, i * pitch + drift, width, pitch * broad);
  }
}

/**
 * The PCW's screen starts bright, and black lines come down it as the disc is read. Without `flicker`
 * the two are close in brightness, as for `stripes`.
 */
function bootLines(
  hud: Hud,
  [x, y, w, h]: [number, number, number, number],
  share: number,
  flicker: boolean,
): void {
  const { context: c } = hud;
  const rows = 40;
  c.fillStyle = flicker ? "#4aff00" : "#268000";
  c.fillRect(x, y, w, h);
  c.fillStyle = flicker ? "#000000" : "#217000";
  // It reads a track at a time, so they come in groups.
  const shown = Math.ceil(share * 1.15 * 10) * (rows / 10);
  for (let i = 0; i < Math.min(rows, shown); i++) {
    c.fillRect(x, y + (i * h) / rows, w, h / rows / 2);
  }
}
