/** The display over the picture: status, hints, menus and captions, all in the pixel font. */

import type { Chart } from "../sim/types.ts";
import { balanced, drawText, LINE, textWidth } from "./font.ts";

export interface Item {
  text: string;
  run: () => void;
  disabled?: boolean;
}

export interface Menu {
  title: string;
  lines: string[];
  items: Item[];
  chosen: number;
  back?: () => void;
}

export class Hud {
  readonly context: CanvasRenderingContext2D;
  /** Page pixels to a font pixel. */
  scale = 2;
  width = 0;
  height = 0;
  private readonly canvas: HTMLCanvasElement;
  private readonly spoken: HTMLElement;
  private rows: { y: number; h: number }[] = [];

  constructor(canvas: HTMLCanvasElement, spoken: HTMLElement) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d")!;
    this.spoken = spoken;
    this.resize();
  }

  resize(): void {
    const ratio = Math.min(window.devicePixelRatio, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.height * ratio);
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.scale = this.width < 700 || this.height < 420 ? 1.5 : this.width < 1500 ? 2 : 3;
  }

  clear(): void {
    this.context.clearRect(0, 0, this.width, this.height);
  }

  /** Announces text to screen readers. */
  say(text: string): void {
    if (this.spoken.textContent !== text) this.spoken.textContent = text;
  }

  text(text: string, x: number, y: number, color = "#ffffff", scale = this.scale): void {
    drawText(this.context, text, x, y, scale, color);
  }

  centred(text: string, y: number, color = "#ffffff", scale = this.scale): void {
    this.text(text, (this.width - textWidth(text, scale)) / 2, y, color, scale);
  }

  panel(x: number, y: number, w: number, h: number, alpha = 0.78): void {
    this.context.fillStyle = `rgba(0, 0, 0, ${alpha})`;
    this.context.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  /** Lines of text on a panel, centred at a height. Returns the height below it. */
  caption(text: string, y: number, color = "#ffffff"): number {
    const s = this.scale;
    const columns = Math.max(12, Math.floor((this.width * 0.86) / (6 * s)));
    const lines = balanced(text, Math.min(columns, 52));
    const w = Math.max(...lines.map((l) => textWidth(l, s)));
    const h = lines.length * LINE * s;
    this.panel((this.width - w) / 2 - 5 * s, y - 4 * s, w + 10 * s, h + 5 * s);
    lines.forEach((l, i) => this.centred(l, y + i * LINE * s, color));
    return y + h + 8 * s;
  }

  /** The charge, as a bar of blocks. */
  charge(value: number, x: number, y: number, blink: boolean): void {
    const s = this.scale;
    const cells = 20;
    this.panel(x - 3 * s, y - 3 * s, cells * 4 * s + 5 * s, 13 * s);
    for (let i = 0; i < cells; i++) {
      const on = value > (i / cells) * 100;
      this.context.fillStyle = on ? (value < 25 && blink ? "#ff5040" : "#ffffff") : "#3a3a3a";
      this.context.fillRect(x + i * 4 * s, y, 3 * s, 7 * s);
    }
  }

  /** The byte: each bit's value once it is found, and the letter when all are. */
  byte(bits: { value: number; taken: boolean }[], letter: string, right: number, y: number): void {
    const s = this.scale;
    const w = (bits.length * 8 + 14) * s;
    const x = right - w;
    this.panel(x - 3 * s, y - 3 * s, w + 5 * s, 13 * s);
    bits.forEach((b, i) =>
      this.text(b.taken ? String(b.value) : "-", x + i * 8 * s, y, b.taken ? "#ffffff" : "#777777"),
    );
    const all = bits.every((b) => b.taken);
    this.text(all ? letter : "?", x + (bits.length * 8 + 6) * s, y, all ? "#ffe34d" : "#777777");
  }

  /** A side view of what is ahead. */
  chart({ rows, row, column }: Chart, x: number, y: number, blink: boolean): void {
    const c = this.context;
    const s = this.scale;
    const [w, h] = [5 * s, 11 * s];
    this.panel(x - 3 * s, y - 3 * s, rows[0].length * w + 6 * s, rows.length * h + 5 * s);
    rows.forEach((cells, r) => {
      [...cells].forEach((cell, i) => {
        const [left, top] = [x + i * w, y + r * h];
        c.fillStyle = cell === "=" ? "#8a8a8a" : cell === "^" ? "#ff5040" : "#ffffff";
        if (cell !== " ") c.fillRect(left, top + 8 * s, w, s);
        if (cell === "#") c.fillRect(left, top, w, 9 * s);
        if (cell === "^") c.fillRect(left + s, top + 5 * s, 2 * s, 3 * s);
      });
    });
    if (!blink || column < 0 || row < 0 || row >= rows.length) return;
    c.fillStyle = "#ffe34d";
    c.fillRect(x + column * w, y + row * h + 4 * s, w, 4 * s);
  }

  menu(menu: Menu, pointer: { x: number; y: number }): void {
    const s = this.scale;
    const pitch = LINE * 1.5 * s;
    const columns = Math.min(56, Math.floor((this.width * 0.84) / (6 * s)));
    const lines = menu.lines.flatMap((l) => (l ? balanced(l, columns) : [""]));
    const widths = [
      ...lines.map((l) => textWidth(l, s)),
      ...menu.items.map((i) => textWidth(`> ${i.text}`, s)),
      textWidth(menu.title, s * 2),
    ];
    const w = Math.max(...widths) + 28 * s;
    const h = 34 * s + lines.length * LINE * s + menu.items.length * pitch + 14 * s;
    const x = (this.width - w) / 2;
    const top = Math.max(4, (this.height - h) / 2);
    this.panel(x, top, w, h, 0.9);
    this.context.strokeStyle = "#ffffff";
    this.context.lineWidth = s;
    this.context.strokeRect(x + 3 * s, top + 3 * s, w - 6 * s, h - 6 * s);
    this.centred(menu.title, top + 12 * s, "#ffffff", s * 2);
    let y = top + 34 * s;
    for (const line of lines) {
      this.centred(line, y, "#c8c8c8");
      y += LINE * s;
    }
    y += 6 * s;
    this.rows = [];
    menu.items.forEach((item, i) => {
      const inside =
        pointer.x > x &&
        pointer.x < x + w &&
        pointer.y >= y - 4 * s &&
        pointer.y < y - 4 * s + pitch;
      if (inside && !item.disabled) menu.chosen = i;
      const chosen = i === menu.chosen;
      if (chosen) {
        this.context.fillStyle = "#ffffff";
        this.context.fillRect(x + 8 * s, y - 3 * s, w - 16 * s, 13 * s);
      }
      this.centred(item.text, y, chosen ? "#000000" : item.disabled ? "#6a6a6a" : "#ffffff");
      this.rows.push({ y: y - 4 * s, h: pitch });
      y += pitch;
    });
    this.say(`${menu.title}. ${menu.lines.join(" ")} ${menu.items[menu.chosen]?.text ?? ""}`);
  }

  /** The menu item at a height, or -1. */
  itemAt(y: number): number {
    return this.rows.findIndex((r) => y >= r.y && y < r.y + r.h);
  }
}
