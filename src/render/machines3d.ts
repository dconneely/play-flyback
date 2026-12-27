/** Models of the seven machines, made after photographs of the real ones. */

import * as THREE from "three";
import type { MachineId } from "../sim/types.ts";
import {
  block,
  cable,
  decal,
  disc,
  fill,
  glass,
  keyboard,
  matt,
  painted,
  put,
  slab,
  slope,
  wedge,
  write,
} from "./shapes.ts";
import type { Key } from "./shapes.ts";
import { rgb } from "./material.ts";

export interface Model {
  group: THREE.Group;
  /** Where the power light is. */
  led: [x: number, y: number, z: number];
}

const CREAM = 0xd9d0b6;

/** Keys of ordinary width, one for each character. */
const row = (text: string): Key[] => [...text].map((c) => [c]);

function mk6(): Model {
  const [w, h, d] = [6, 0.9, 4.2];
  const group = new THREE.Group();
  const brown = matt(0x4a302b, 0.6);
  const cream = matt(0xcfc6aa, 0.5);
  put(group, slab(w, d, h, 0.35, brown), 0, 0, -d / 2);
  const line = "#e8e2d6";
  const face = decal(w - 0.2, d - 0.2, 170, (c, cw, ch) => {
    const band = c.createLinearGradient(0, 0, cw, 0);
    band.addColorStop(0, "#a9a9a6");
    band.addColorStop(0.45, "#d6d6d2");
    band.addColorStop(1, "#9b9b98");
    c.fillStyle = band;
    c.fillRect(0, ch * 0.045, cw, ch * 0.14);
    c.font = `bold ${ch * 0.1}px Georgia, serif`;
    c.textBaseline = "middle";
    c.fillStyle = "#161210";
    c.fillText("BINATONE", cw * 0.05, ch * 0.12);
    write(c, "COLOUR TV GAME MK 6", cw * 0.93, ch * 0.09, ch * 0.045, "#161210", "right");
    ["#c02a2a", "#2a9a3a", "#2a4ac0"].forEach((s, i) =>
      fill(c, s, cw * (0.86 + i * 0.022), ch * 0.125, cw * 0.022, ch * 0.04),
    );
    c.strokeStyle = line;
    c.lineWidth = 3;
    c.strokeRect(cw * 0.03, ch * 0.24, cw * 0.36, ch * 0.72);
    c.strokeRect(cw * 0.39, ch * 0.24, cw * 0.58, ch * 0.72);
    write(c, "FUNCTION", cw * 0.21, ch * 0.29, ch * 0.03, line, "center");
    const labels = ["POWER", "SOUND", "SPEED", "ANGLE", "BATSIZE", "SERVE", "MAN SERVE", "START"];
    labels.forEach((text, i) =>
      write(
        c,
        text,
        cw * (0.13 + (i % 2) * 0.16),
        ch * (0.35 + (i >> 1) * 0.15),
        17,
        line,
        "center",
      ),
    );
    // The loudspeaker's slots.
    const [sx, sy, r] = [cw * 0.54, ch * 0.5, ch * 0.17];
    c.strokeStyle = "#1c100e";
    c.lineWidth = 6;
    for (let y = -r; y <= r; y += 13) {
      const half = Math.sqrt(Math.max(0, r * r - y * y));
      c.beginPath();
      c.moveTo(sx - half, sy + y);
      c.lineTo(sx + half, sy + y);
      c.stroke();
    }
    write(c, "LEFT   PLAYER   RIGHT", sx, ch * 0.935, 17, line, "center");
    fill(c, "#120a08", cw * 0.7, ch * 0.34, 9, ch * 0.5);
    ["TENNIS", "PRACTICE", "SQUASH", "FOOTBALL", "TARGET", "SHOOTING"].forEach((name, i) => {
      const y = ch * (0.27 + i * 0.113);
      c.strokeStyle = line;
      c.lineWidth = 2.5;
      c.strokeRect(cw * 0.78, y, cw * 0.17, ch * 0.098);
      c.beginPath();
      c.moveTo(cw * 0.72, y + ch * 0.05);
      c.lineTo(cw * 0.78, y + ch * 0.05);
      c.stroke();
      write(c, name, cw * 0.865, y + ch * 0.08, 13, line, "center");
      // A player with a bat, a ball or a gun.
      const [px, py] = [cw * 0.85, y + ch * 0.022];
      c.fillStyle = line;
      c.beginPath();
      c.arc(px, py, 5, 0, 7);
      c.fill();
      c.beginPath();
      c.moveTo(px, py + 4);
      c.lineTo(px - 3, py + 18);
      c.moveTo(px, py + 8);
      c.lineTo(px + 15, py + (i === 3 ? 15 : 3));
      c.moveTo(px - 3, py + 18);
      c.lineTo(px - 9, py + 28);
      c.moveTo(px - 3, py + 18);
      c.lineTo(px + 6, py + 28);
      c.stroke();
      c.beginPath();
      c.arc(px + 30, py + 8, 3, 0, 7);
      c.fill();
    });
  });
  put(group, face, 0, h + 0.005, -d / 2);
  const at = (u: number, v: number): [number, number] => [
    (u - 0.5) * (w - 0.2),
    -d / 2 + (v - 0.5) * (d - 0.2),
  ];
  for (let i = 0; i < 6; i++) {
    const [x, z] = at(0.13 + (i % 2) * 0.16, 0.405 + (i >> 1) * 0.15);
    put(group, block(0.4, 0.08, 0.3, matt(0x2a1a17), 0.02), x, h + 0.02, z);
    const switch3 = put(group, block(0.34, 0.16, 0.2, cream, 0.05), x, h + 0.08, z);
    switch3.rotation.x = i % 3 ? 0.35 : -0.35;
  }
  for (const [i, color] of [0x2a86c8, 0xe4e0d4].entries()) {
    const [x, z] = at(0.13 + i * 0.16, 0.87);
    put(group, block(0.52, 0.24, 0.36, matt(color, 0.35), 0.09), x, h + 0.08, z);
  }
  const [kx, kz] = at(0.705, 0.42);
  put(group, block(0.34, 0.26, 0.2, cream, 0.06), kx, h + 0.12, kz);

  // The two controllers, on their leads.
  for (const [i, s] of [0.1, 2.5].entries()) {
    const [px, pz] = [-3.75, -s - 1];
    put(group, block(0.9, 0.4, 2, cream, 0.09), px, 0.2, pz);
    const plate = decal(0.74, 1.8, 150, (c, cw, ch) => {
      fill(c, "#b9b9b5", 0, 0, cw, ch);
      c.translate(cw / 2, ch * 0.32);
      c.rotate(Math.PI / 2);
      write(c, "TV GAME", 0, 0, cw * 0.26, "#1a1512", "center");
    });
    put(group, plate, px, 0.405, pz);
    put(group, disc(0.36, 0.3, brown, 0.31), px, 0.55, pz + 0.5);
    put(group, disc(0.25, 0.04, matt(0x5a3c36), 0.24), px, 0.71, pz + 0.5);
    const [jx, jz] = at(i ? 0.62 : 0.46, 0.86);
    put(group, disc(0.09, 0.2, matt(0x15110f)), jx, h + 0.1, jz);
    const lead: [number, number, number][] = [
      [jx, h + 0.15, jz],
      [jx - 0.1, h + 0.45, jz + 0.35],
      [jx - 0.6, 0.35, 0.35],
      [-2.9, 0.06, 0.4 + i * 0.12],
      [px + 0.2, 0.12, pz + 1.1],
      [px, 0.2, pz + 0.95],
    ];
    group.add(cable(lead, 0.045));
  }
  return { group, led: [at(0.05, 0)[0], h + 0.05, at(0, 0.32)[1]] };
}

function zx81(): Model {
  const w = 4.4;
  const group = new THREE.Group();
  const black = matt(0x1b1b1e, 0.55);
  const outline: [number, number][] = [
    [0, 0],
    [0, 0.36],
    [2, 0.48],
    [2.2, 0.82],
    [2.32, 0.88],
    [4.2, 0.9],
    [4.2, 0],
  ];
  group.add(wedge(w, outline, black));
  const { top, length } = slope(group, [0.06, 0.365], [1.98, 0.48]);
  const words = [
    [],
    ["PLOT", "UNPLOT", "REM", "RUN", "RAND", "RETURN", "IF", "INPUT", "POKE", "PRINT"],
    ["NEW", "SAVE", "DIM", "FOR", "GOTO", "GOSUB", "LOAD", "LIST", "LET", ""],
    ["", "COPY", "CLEAR", "CONT", "CLS", "SCROLL", "NEXT", "PAUSE", "", "BREAK"],
  ];
  // In red on each key: what it gives with SHIFT. \u00a3 is the pound sign.
  const shifted = [
    "EDIT AND THEN TO \u2190 \u2193 \u2191 \u2192 GRAPHICS RUBOUT",
    '"" OR STEP <= <> >= $ ( ) "',
    "STOP LPRINT SLOW FAST LLIST ** - + = FUNCTION",
    "_ : ; ? / * < > , \u00a3",
  ].map((keys) => keys.split(" "));
  const membrane = decal(w - 0.2, length, 230, (c, cw, ch) => {
    const legends = ["1234567890", "QWERTYUIOP", "ASDFGHJKL+", "^ZXCVBNM.*"];
    legends.forEach((text, r) =>
      [...text].forEach((key, i) => {
        const x = cw * (0.045 + [0, 0.02, 0.035, 0][r] + i * 0.0905);
        const y = ch * (0.09 + r * 0.232);
        const [kw, kh] = [cw * 0.066, ch * 0.125];
        c.fillStyle = "#c9c9c9";
        c.beginPath();
        c.roundRect(x, y, kw, kh, 7);
        c.fill();
        const name = { "^": "SHIFT", "+": "NEW LINE", "*": "SPACE" }[key];
        const ink = key === "^" ? "#c0241c" : "#141414";
        if (name) write(c, name, x + kw / 2, y + kh / 2, name.length > 6 ? 12 : 17, ink, "center");
        else {
          const mark = shifted[r][i];
          const word = mark.length > 2;
          write(c, key, x + kw * (word ? 0.5 : 0.36), y + kh * 0.62, 32, ink, "center");
          write(
            c,
            mark,
            x + kw * (word ? 0.5 : 0.8),
            y + kh * (word ? 0.17 : 0.3),
            word ? Math.min(14, 62 / mark.length) : 18,
            "#c0241c",
            "center",
          );
        }
        if (key === "*") write(c, "\u00a3", x + kw * 0.8, y + kh * 0.22, 18, "#c0241c", "center");
        const above = words[r][i];
        if (above) write(c, above, x + kw / 2, y - ch * 0.032, 15, "#dcdcdc", "center");
      }),
    );
  });
  put(top, membrane, 0, 0.006, length / 2);
  const deck = decal(w - 0.2, 1.8, 150, (c, cw, ch) => {
    write(c, "ZX81", cw * 0.05, ch * 0.86, ch * 0.17, "#d8431f");
    write(c, "SINCLAIR", cw * 0.05, ch * 0.13, ch * 0.13, "#2f2f34");
  });
  put(group, deck, 0, 0.906, -3.27).rotation.x = 0.01;
  // The memory pack, which leans on the edge connector.
  const pack = put(group, block(2.6, 1.05, 0.75, matt(0x141416, 0.5), 0.07), 0, 0.56, -4.56);
  pack.rotation.x = -0.05;
  const label = decal(2.3, 0.5, 150, (c, cw, ch) => {
    write(c, "16K RAM", cw * 0.95, ch * 0.5, ch * 0.5, "#e6e6e6", "right");
  });
  put(group, label, 0, 1.1, -4.56);
  return { group, led: [1.9, 0.93, -2.6] };
}

function atom(): Model {
  const w = 8;
  const group = new THREE.Group();
  const outline: [number, number][] = [
    [0, 0],
    [0, 0.42],
    [3, 0.94],
    [3.35, 1.17],
    [4.5, 1.2],
    [4.6, 1.1],
    [4.6, 0],
  ];
  group.add(wedge(w, outline, matt(CREAM), 0.09));
  const ribs = (wide: number, deep: number) =>
    decal(wide, deep, 60, (c, cw, ch) => {
      for (let x = 0; x < cw; x += 6) fill(c, "rgba(60, 48, 28, 0.38)", x, 0, 2, ch);
    });
  put(group, ribs(w - 0.3, 1.05), 0, 1.196, -3.97).rotation.x = 0.026;
  const { top, length } = slope(group, [0, 0.42], [3, 0.94]);
  put(top, ribs(w - 0.3, 0.42), 0, 0.004, length - 0.25);
  const panel = decal(7, 2.45, 130, (c, cw, ch) => {
    fill(c, "#101211", 0, 0, cw, ch);
    write(c, "ACORN", cw * 0.76, ch * 0.925, 27, "#4fbf6a");
    write(c, "ATOM", cw * 0.885, ch * 0.925, 27, "#4fbf6a", "left", "");
  });
  put(top, panel, 0, 0.006, 1.32);
  const keys = keyboard({
    rows: [
      { indent: 0.5, keys: [["ESC"], ...row("1234567890-:^"), ["BREAK"]] },
      { indent: 0, keys: [["<>"], ["COPY"], ...row("QWERTYUIOP@"), ["\\"], ["DEL"]] },
      { indent: 0.25, keys: [["CTRL"], ["LOCK"], ...row("ASDFGHJKL;[]"), ["RETURN", 1.4]] },
      { indent: 0.5, keys: [["SHIFT", 1.3], ...row("ZXCVBNM,./"), ["SHIFT", 1.3], ["REPT"]] },
      { indent: 3.4, keys: [["", 7.5]] },
    ],
    width: 6.6,
    depth: 2.1,
    height: 0.2,
    tones: [0x4b4f52],
    ink: "#dedede",
  });
  put(top, keys, 0, 0.01, 0.16);
  return { group, led: [3.6, 1.24, -3.5] };
}

function vic20(): Model {
  const w = 8;
  const group = new THREE.Group();
  const outline: [number, number][] = [
    [0, 0.1],
    [0.02, 0.48],
    [0.25, 0.64],
    [2.8, 1.02],
    [3.05, 1.24],
    [3.3, 1.3],
    [3.85, 1.26],
    [4, 1.05],
    [4, 0],
    [0.15, 0],
  ];
  group.add(wedge(w, outline, matt(0xe2dac4, 0.6), 0.12));
  const { top } = slope(group, [0.25, 0.64], [2.8, 1.02]);
  const bed = decal(6.3, 2.35, 60, (c, cw, ch) => fill(c, "#2a1d16", 0, 0, cw, ch));
  put(top, bed, -0.6, 0.004, 1.25);
  const keys = keyboard({
    rows: [
      { indent: 0, keys: [["<"], ...row("1234567890+-\u00a3"), ["HOME"], ["DEL"]] },
      { indent: 0, keys: [["CTRL", 1.5], ...row("QWERTYUIOP@*^"), ["RESTORE", 1.5]] },
      { indent: 0, keys: [["STOP"], ["LOCK"], ...row("ASDFGHJKL:;="), ["RETURN", 2]] },
      {
        indent: 0,
        keys: [["C="], ["SHIFT", 1.5], ...row("ZXCVBNM,./"), ["SHIFT", 1.5], ["V"], [">"]],
      },
      { indent: 3, keys: [["", 9]] },
    ],
    width: 6.2,
    depth: 2.3,
    height: 0.24,
    tones: [0x3a2920],
    ink: "#e6ddcc",
  });
  put(top, keys, -0.6, 0.01, 0.1);
  const functions = keyboard({
    rows: ["F1", "F3", "F5", "F7"].map((f) => ({ indent: 0, keys: [[f]] })),
    width: 0.8,
    depth: 1.9,
    height: 0.24,
    tones: [0xc8954f],
    ink: "#3a2a18",
  });
  put(top, functions, 3.2, 0.01, 0.1);
  const badge = decal(3.4, 0.34, 150, (c, cw, ch) => {
    fill(c, "#3a322c", 0, 0, cw, ch);
    fill(c, "#c9c5ba", 3, 3, cw * 0.62, ch - 6);
    write(c, "COMMODORE", cw * 0.04, ch * 0.52, ch * 0.6, "#26201c");
    write(c, "VIC 20", cw * 0.645, ch * 0.52, ch * 0.7, "#e9e4d6");
    ["#c23a2a", "#e08a2a", "#e6d23a", "#3a9a4a", "#3a6ac0"].forEach((s, i) =>
      fill(c, s, cw * (0.88 + i * 0.022), ch * 0.15, cw * 0.019, ch * 0.7),
    );
  });
  put(group, badge, -2, 1.305, -3.42);
  const power = decal(0.8, 0.2, 150, (c, cw, ch) =>
    write(c, "POWER", cw / 2, ch / 2, ch * 0.8, "#5a4a38", "center"),
  );
  put(group, power, 2.75, 1.305, -3.42);
  // The user port and joystick socket, in the right-hand side.
  put(group, block(0.05, 0.4, 0.8, matt(0x1a1512)), 4, 0.6, -1.4);
  put(group, block(0.05, 0.35, 0.7, matt(0x1a1512)), 4, 0.6, -2.7);
  return { group, led: [3.4, 1.32, -3.42] };
}

function electron(): Model {
  const w = 6.4;
  const group = new THREE.Group();
  const cream = matt(0xded6bd, 0.65);
  const outline: [number, number][] = [
    [0, 0],
    [0, 0.4],
    [0.06, 0.45],
    [2.12, 0.78],
    [2.18, 0.72],
    [2.24, 0.82],
    [2.95, 1],
    [3, 0.95],
    [3, 0],
  ];
  group.add(wedge(w, outline, cream));
  // The joints where the end pieces meet the case.
  for (const side of [-1, 1]) {
    put(group, block(0.025, 0.4, 0.02, matt(0x8a8066)), side * 2.86, 0.21, 0.001);
  }
  const { top, length } = slope(group, [0.06, 0.45], [2.12, 0.78]);
  const band = decal(5.7, 0.42, 160, (c, cw, ch) => {
    fill(c, "#2b2c22", 0, 0, cw, ch);
    for (let x = 0; x < cw; x += 13) fill(c, "#55573f", x, 0, 1.5, ch);
    for (let y = 0; y < ch; y += 13) fill(c, "#55573f", 0, y, cw, 1.5);
    fill(c, "#2b2c22", cw * 0.02, ch * 0.18, cw * 0.29, ch * 0.64);
    write(c, "acorn", cw * 0.03, ch * 0.52, ch * 0.42, "#f0eee0");
    c.fillStyle = "#35b04a";
    c.beginPath();
    c.arc(cw * 0.133, ch * 0.5, ch * 0.24, 0, 7);
    c.fill();
    write(c, "electron", cw * 0.165, ch * 0.52, ch * 0.42, "#f0eee0");
  });
  put(top, band, 0, 0.005, 0.27);
  const keys = keyboard({
    rows: [
      { indent: 0, keys: [["ESC"], ...row("1234567890-<>"), ["BREAK"]] },
      { indent: 0.3, keys: [["FUNC"], ...row("QWERTYUIOP^v"), ["COPY"]] },
      { indent: 0.6, keys: [["CTRL"], ...row("ASDFGHJKL;:"), ["RETURN", 1.6]] },
      { indent: 0.3, keys: [["SHIFT", 1.5], ...row("ZXCVBNM,./"), ["SHIFT", 1.5], ["DEL"]] },
      { indent: 3.2, keys: [["", 7.6]] },
    ],
    width: 5.5,
    depth: 1.45,
    height: 0.2,
    tones: [0xebe4cd],
    ink: "#33332c",
  });
  put(top, keys, 0, 0.005, length - 1.53);
  return { group, led: [-2.95, 0.68, -1.35] };
}

function mastersys(): Model {
  const w = 6.4;
  const group = new THREE.Group();
  const black = matt(0x1c1c1f, 0.45);
  const dark = matt(0x0b0b0c, 0.6);
  const outline: [number, number][] = [
    [0.3, 0],
    [0, 0.12],
    [0, 0.42],
    [0.3, 0.5],
    [0.42, 0.86],
    [2.9, 1.2],
    [3.2, 1.1],
    [3.2, 0],
  ];
  group.add(wedge(w, outline, black, 0.05));
  const { top, length } = slope(group, [0.42, 0.86], [2.9, 1.2]);
  const face = decal(w - 0.2, length, 150, (c, cw, ch) => {
    write(c, "SEGA", cw * 0.05, ch * 0.3, 40, "#f2f2f2", "left", "italic bold");
    write(c, "MASTER SYSTEM", cw * 0.18, ch * 0.3, 30, "#f2f2f2");
    fill(c, "#3a3a3e", cw * 0.05, ch * 0.42, cw * 0.36, 3);
    // The red panel, with its diagram of where things go.
    fill(c, "#c3202a", cw * 0.47, ch * 0.4, cw * 0.36, ch * 0.56);
    c.strokeStyle = c.fillStyle = "#141414";
    c.lineWidth = 4;
    c.strokeRect(cw * 0.49, ch * 0.45, cw * 0.32, ch * 0.46);
    c.beginPath();
    c.moveTo(cw * 0.52, ch * 0.68);
    c.lineTo(cw * 0.59, ch * 0.55);
    c.lineTo(cw * 0.59, ch * 0.81);
    c.fill();
    fill(c, "#141414", cw * 0.6, ch * 0.665, cw * 0.09, 8);
    write(c, "PAUSE", cw * 0.755, ch * 0.49, 15, "#f6f6f6", "center");
    write(c, "RESET", cw * 0.755, ch * 0.695, 15, "#f6f6f6", "center");
    write(c, "CARTRIDGE", cw * 0.65, ch * 0.05, 15, "#d8d8d8", "center");
  });
  put(top, face, 0, 0.005, length / 2);
  const across = (u: number) => (u - 0.5) * (w - 0.2);
  // The cartridge slot, with a cartridge in it.
  put(top, block(2.4, 0.16, 0.72, black, 0.05), across(0.65), 0.06, 0.52);
  put(top, block(1.9, 0.05, 0.2, dark, 0.01), across(0.65), 0.14, 0.52);
  put(top, block(1.7, 0.5, 0.15, matt(0x26262a, 0.5), 0.03), across(0.65), 0.34, 0.52);
  put(top, block(1.3, 0.3, 0.16, matt(0xb8202a, 0.5), 0.01), across(0.65), 0.4, 0.525);
  for (const v of [0.6, 0.83]) {
    put(top, block(0.5, 0.1, 0.2, matt(0x2c2c30, 0.4), 0.04), across(0.755), 0.05, length * v);
  }
  // Air vents at the back left, and the sockets in the front.
  for (let i = 0; i < 9; i++) {
    put(top, block(1.5, 0.012, 0.03, dark, 0.004), across(0.2), 0.004, 1.35 + i * 0.1);
  }
  for (const x of [-1.1, 0.2]) put(group, block(0.75, 0.24, 0.06, dark, 0.02), x, 0.27, 0);
  put(group, block(1.1, 0.16, 0.06, dark, 0.02), 2, 0.27, 0);
  const stripe = put(group, block(0.7, 0.1, 0.03, matt(0xc3202a), 0.01), -2.6, 0.27, 0.005);
  stripe.castShadow = false;

  // A control pad beside it.
  const pad = put(group, new THREE.Group(), 4.45, 0, -1.7);
  pad.rotation.y = Math.PI / 2 - 0.2;
  put(pad, block(2.1, 0.32, 0.95, black, 0.09), 0, 0.17, 0);
  put(pad, block(0.6, 0.07, 0.6, matt(0x2b2b2f, 0.4), 0.05), -0.62, 0.36, 0);
  put(pad, disc(0.09, 0.06, dark), -0.62, 0.42, 0);
  for (const x of [0.38, 0.78]) {
    put(pad, disc(0.17, 0.05, dark), x, 0.335, 0.12);
    put(pad, disc(0.13, 0.08, matt(0x37373c, 0.35)), x, 0.37, 0.12);
  }
  const name = decal(0.9, 0.2, 150, (c, cw, ch) =>
    write(c, "CONTROL PAD", cw / 2, ch / 2, ch * 0.62, "#f0f0f0", "center"),
  );
  put(pad, name, 0.45, 0.335, -0.28);
  const lead: [number, number, number][] = [
    [-1.1, 0.27, 0.05],
    [-0.9, 0.08, 0.5],
    [1.8, 0.06, 0.62],
    [3.7, 0.06, 0.2],
    [4.4, 0.12, -0.55],
    [4.4, 0.16, -0.75],
  ];
  group.add(cable(lead, 0.05));
  return { group, led: [-2.75, 0.4, 0.02] };
}

function pcw(): Model {
  const group = new THREE.Group();
  const cream = matt(0xd8cfb8, 0.65);
  const black = matt(0x141414, 0.5);
  // The keyboard.
  const board: [number, number][] = [
    [0, 0],
    [0, 0.26],
    [1.85, 0.46],
    [2.25, 0.56],
    [2.3, 0.5],
    [2.3, 0],
  ];
  group.add(wedge(6.8, board, cream));
  const { top } = slope(group, [0, 0.26], [1.85, 0.46]);
  const tones = [0xe9e2cf, 0xc9bfa4];
  const well = decal(6.3, 1.72, 60, (c, cw, ch) => fill(c, "#6c634f", 0, 0, cw, ch));
  put(top, well, 0, 0.004, 0.93);
  const main = keyboard({
    rows: [
      {
        indent: 0,
        keys: [["STOP", 1, 1], ...row("1234567890-="), ["DEL", 1, 1], ["<DEL", 1.2, 1]],
      },
      { indent: 0, keys: [["TAB", 1.5, 1], ...row("QWERTYUIOP[]"), ["RET", 1.7, 1]] },
      { indent: 0, keys: [["LOCK", 1.8, 1], ...row("ASDFGHJKL;<#"), ["URN", 1.4, 1]] },
      { indent: 0, keys: [["SHIFT", 2.2, 1], ...row("ZXCVBNM,./@"), ["SHIFT", 2, 1]] },
      {
        indent: 0,
        keys: [
          ["ALT", 1.4, 1],
          ["EXTRA", 1.5, 1],
          ["+", 1, 1],
          ["", 7.8],
          ["-", 1, 1],
          ["PTR", 1.2, 1],
          ["EXIT", 1.3, 1],
        ],
      },
    ],
    width: 4.7,
    depth: 1.6,
    height: 0.17,
    tones,
    ink: "#2c2a24",
  });
  put(top, main, -0.75, 0.006, 0.13);
  const side = keyboard({
    rows: [
      { indent: 0, keys: [["CAN"], ["CUT"], ["COPY"], ["PASTE"]] },
      { indent: 0, keys: [["F7"], ["EXCH"], ["DOC"], ["UNIT"]] },
      { indent: 0, keys: [["F5"], ["LINE"], ["^"], ["WORD"]] },
      { indent: 0, keys: [["F3"], ["<"], ["#"], [">"]] },
      { indent: 0, keys: [["F1"], ["RELAY"], ["v"], ["ENTER"]] },
    ],
    width: 1.45,
    depth: 1.6,
    height: 0.17,
    tones: [tones[1]],
    ink: "#2c2a24",
  });
  put(top, side, 2.4, 0.006, 0.13);
  const strip = decal(2.7, 0.2, 170, (c, cw, ch) => {
    fill(c, "#1a1a1a", 0, 0, cw, ch);
    write(c, "PERSONAL COMPUTER WORD PROCESSOR", cw / 2, ch * 0.54, ch * 0.5, "#e8e2d0", "center");
  });
  put(group, strip, -1.7, 0.525, -2.05).rotation.x = 0.24;

  // The monitor, which holds the computer and both drives.
  const face = -2.7;
  put(group, block(5, 0.5, 3.2, matt(0xb7ae96), 0.1), 0, 0.25, face - 2);
  put(group, block(7, 5.5, 1, cream, 0.22), 0, 3.25, face - 0.5);
  const rear = new THREE.CylinderGeometry(2.7, 4.6, 3, 4, 1).rotateY(Math.PI / 4);
  rear.rotateX(-Math.PI / 2).scale(1.02, 0.78, 1);
  put(group, new THREE.Mesh(rear.toNonIndexed(), cream), 0, 3.2, face - 2.45);
  rear.computeVertexNormals();
  put(group, block(5, 4.1, 0.06, matt(0xb4ab92), 0.03), -0.75, 3.55, face - 0.01);
  put(group, block(4.75, 3.85, 0.08, black, 0.03), -0.75, 3.55, face + 0.005);
  const picture = painted(512, 400, (c, cw, ch) => {
    fill(c, "#061402", 0, 0, cw, ch);
    c.font = "bold 20px monospace";
    c.fillStyle = "#4aff00";
    const lines = [
      "A>DIR",
      "A: FLYBACK  COM : BEDTIME  TXT",
      "A: ROLLER   RAM : LETTER   DOC",
      "",
      "A>_",
    ];
    lines.forEach((text, i) => c.fillText(text, 46, 66 + i * 30));
    const shade = c.createRadialGradient(cw / 2, ch / 2, ch * 0.3, cw / 2, ch / 2, cw * 0.62);
    shade.addColorStop(0, "rgba(0, 0, 0, 0)");
    shade.addColorStop(1, "rgba(0, 0, 0, 0.75)");
    c.fillStyle = shade;
    c.fillRect(0, 0, cw, ch);
  });
  const screen = glass(4.6, 3.7, 0.16, new THREE.MeshBasicMaterial({ map: picture }));
  put(group, screen, -0.75, 3.55, face + 0.05);
  for (const y of [4.6, 2.65]) {
    put(group, block(0.95, 1.75, 0.06, black, 0.02), 2.6, y, face + 0.01);
    put(group, block(0.13, 1.4, 0.05, matt(0x050505), 0.01), 2.5, y, face + 0.03);
    put(group, block(0.17, 0.42, 0.12, matt(0x232323, 0.35), 0.03), 2.85, y + 0.5, face + 0.05);
    const lamp = new THREE.MeshBasicMaterial({ color: rgb(0x7a1410) });
    put(group, block(0.08, 0.05, 0.03, lamp, 0.005), 2.85, y - 0.68, face + 0.05);
  }
  // A disc left in the upper drive.
  put(group, block(0.08, 1.25, 0.16, matt(0xcfcfc8), 0.02), 2.5, 4.6, face + 0.08);
  const badge = decal(1.5, 0.22, 170, (c, cw, ch) => {
    fill(c, "#1a1a1a", 0, 0, cw, ch);
    write(c, "PCW8512", cw / 2, ch * 0.54, ch * 0.72, "#d8d2c0", "center");
  });
  put(group, badge, 0.2, 0.92, face + 0.005).rotation.x = Math.PI / 2;
  put(group, block(0.4, 0.14, 0.1, matt(0xefe8d6), 0.03), -2.5, 0.95, face + 0.03);
  return { group, led: [-2.95, 0.95, face + 0.03] };
}

export const MODELS: Record<MachineId, () => Model> = {
  mk6,
  zx81,
  atom,
  vic20,
  electron,
  mastersys,
  pcw,
};
