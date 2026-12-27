/** Models of the seven machines, made after photographs of the real ones. */

import * as THREE from "three";
import type { MachineId } from "../sim/types.ts";
import {
  bezel,
  block,
  cable,
  decal,
  disc,
  fill,
  funnel,
  glass,
  hipped,
  keyboard,
  matt,
  narrowed,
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
  const w = 6;
  const group = new THREE.Group();
  const brown = matt(0x4a302b, 0.6);
  const cream = matt(0xcfc6aa, 0.5);
  // A cream base that is narrower at the bottom, under a sloping brown lid.
  const base: [number, number][] = [
    [0.8, 0],
    [0.08, 0.36],
    [4.1, 1.27],
    [3.55, 0],
  ];
  group.add(wedge(w - 0.16, base, cream));
  const { top, length: d } = slope(group, [0, 0.55], [4.2, 1.45]);
  put(top, slab(w, d, 0.22, 0.3, brown), 0, -0.22, d / 2);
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
  put(top, face, 0, 0.005, d / 2);
  const at = (u: number, v: number): [number, number] => [
    (u - 0.5) * (w - 0.2),
    d / 2 + (v - 0.5) * (d - 0.2),
  ];
  for (let i = 0; i < 6; i++) {
    const [x, z] = at(0.13 + (i % 2) * 0.16, 0.405 + (i >> 1) * 0.15);
    put(top, block(0.4, 0.08, 0.3, matt(0x2a1a17), 0.02), x, 0.02, z);
    const switch3 = put(top, block(0.34, 0.16, 0.2, cream, 0.05), x, 0.08, z);
    switch3.rotation.x = i % 3 ? 0.35 : -0.35;
  }
  for (const [i, color] of [0x2a86c8, 0xe4e0d4].entries()) {
    const [x, z] = at(0.13 + i * 0.16, 0.87);
    put(top, block(0.52, 0.24, 0.36, matt(color, 0.35), 0.09), x, 0.08, z);
  }
  const [kx, kz] = at(0.705, 0.42);
  put(top, block(0.34, 0.26, 0.2, cream, 0.06), kx, 0.12, kz);
  top.updateMatrix();
  const above = (u: number, v: number, y: number) => {
    const [x, z] = at(u, v);
    return new THREE.Vector3(x, y, z).applyMatrix4(top.matrix).toArray();
  };

  // The two controllers, on their leads.
  for (const [i, s] of [0.1, 2.5].entries()) {
    const [px, pz] = [-3.75, -s - 1];
    put(group, block(0.9, 0.4, 2, cream, 0.09), px, 0.2, pz);
    const plate = decal(0.74, 1.8, 150, (c, cw, ch) => {
      fill(c, "#b9b9b5", 0, 0, cw, ch);
      c.translate(cw / 2, ch * 0.26);
      c.rotate(Math.PI / 2);
      write(c, "TV GAME", 0, 0, cw * 0.2, "#1a1512", "center");
    });
    put(group, plate, px, 0.405, pz);
    put(group, disc(0.36, 0.3, brown, 0.31), px, 0.55, pz + 0.5);
    put(group, disc(0.25, 0.04, matt(0x5a3c36), 0.24), px, 0.71, pz + 0.5);
    const u = i ? 0.62 : 0.46;
    const [jx, jz] = at(u, 0.86);
    put(top, disc(0.09, 0.2, matt(0x15110f)), jx, 0.1, jz);
    const lead: [number, number, number][] = [
      above(u, 0.86, 0.15),
      above(u - 0.02, 0.94, 0.4),
      [jx - 0.6, 0.35, 0.35],
      [-2.9, 0.06, 0.4 + i * 0.12],
      [px + 0.2, 0.12, pz + 1.1],
      [px, 0.2, pz + 0.95],
    ];
    group.add(cable(lead, 0.045));
  }
  return { group, led: above(0.05, 0.32, 0.05) };
}

/** The raised "sinclair", letter by letter: lines on a grid one high, and the letter's width. */
const SINCLAIR: [lines: string, width: number][] = [
  ["10 00 05 15 12 02", 1.5],
  ["00 02, 0a 0b", 0],
  ["02 00 10 12", 1.5],
  ["10 00 02 12", 1.5],
  ["0a 02", 0],
  ["00 10 12 02 05 15", 1.5],
  ["00 02, 0a 0b", 0],
  ["02 00 10", 1.5],
];
/** Heights on that grid, from the top of an l to the bottom of the line. */
const LEVELS: Record<string, number> = { a: -0.5, b: -0.36, 0: 0, 5: 0.5, 2: 1 };

function sinclair(c: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  let left = x;
  for (const [lines, width] of SINCLAIR) {
    c.beginPath();
    for (const line of lines.split(", ")) {
      line.split(" ").forEach(([across, level], i) => {
        const at = [left + Number(across) * width * size, y + LEVELS[level] * size] as const;
        if (i) c.lineTo(...at);
        else c.moveTo(...at);
      });
    }
    c.stroke();
    left += (width + 0.42) * size;
  }
}

function zx81(): Model {
  const w = 4.4;
  const group = new THREE.Group();
  const black = matt(0x1d1d20, 0.5);
  // Two shells, which meet along a line that climbs to the back. The lower one leans in.
  const lower: [number, number][] = [
    [0.4, 0],
    [0.05, 0.13],
    [0, 0.2],
    [3.4, 0.36],
    [4.6, 0.62],
    [4.6, 0],
  ];
  const under = wedge(w, lower, black, 0.03);
  group.add(narrowed(under, (y) => 0.16 * Math.max(0, 1 - y / 0.36)));
  // Behind the keys is a small rise, then a deck that is almost level until it turns up.
  const upper: [number, number][] = [
    [0, 0.2],
    [0, 0.36],
    [0.06, 0.41],
    [1.85, 0.57],
    [2.06, 0.71],
    [3.55, 0.79],
    [3.72, 0.81],
    [3.88, 0.85],
    [4.03, 0.9],
    [4.5, 1.07],
    [4.57, 1.03],
    [4.6, 0.62],
    [3.4, 0.36],
  ];
  group.add(narrowed(wedge(w, upper, black, 0.03), (y) => 0.12 * Math.max(0, y - 0.36)));

  const { top, length } = slope(group, [0.06, 0.41], [1.85, 0.57]);
  const above = [
    "",
    "PLOT UNPLOT REM RUN RAND RETURN IF INPUT POKE PRINT",
    "NEW SAVE DIM FOR GOTO GOSUB LOAD LIST LET _",
    "_ COPY CLEAR CONT CLS SCROLL NEXT PAUSE _ BREAK",
  ].map((words) => words.split(" "));
  const below = [
    "",
    "SIN COS TAN INT RND STR$ CHR$ CODE PEEK TAB",
    "ARCSIN ARCCOS ARCTAN SGN ABS SQR VAL LEN USR _",
    "_ LN EXP AT INKEY$ NOT \u03c0 _ _ _",
  ].map((words) => words.split(" "));
  // In red on each key: what it gives with SHIFT. \u00a3 is the pound sign.
  const shifted = [
    "EDIT AND THEN TO \u2190 \u2193 \u2191 \u2192 GRAPHICS RUBOUT",
    '"" OR STEP <= <> >= $ ( ) "',
    "STOP LPRINT SLOW FAST LLIST ** - + = FUNCTION",
    "_ : ; ? / * < > , \u00a3",
  ].map((marks) => marks.split(" "));
  // The block graphics: a bit for each quarter that is black.
  const quarters = [[1, 2, 8, 4, 5, 12, 3, 10], [14, 13, 7, 11, 9, 6], []];
  const membrane = decal(w - 0.24, length - 0.1, 250, (c, cw, ch) => {
    c.fillStyle = "#0c0c0e";
    c.beginPath();
    c.roundRect(0, 0, cw, ch, 22);
    c.fill();
    c.fillStyle = "#25282f";
    c.beginPath();
    c.roundRect(5, 5, cw - 10, ch - 10, 18);
    c.fill();
    const legends = ["1234567890", "QWERTYUIOP", "ASDFGHJKL+", "^ZXCVBNM.*"];
    legends.forEach((text, r) =>
      [...text].forEach((key, i) => {
        const [kw, kh] = [cw * 0.073, ch * 0.135];
        const x = cw * ([0.036, 0.084, 0.106, 0.066][r] + i * 0.0888);
        const y = ch * (0.08 + r * 0.225);
        const middle = x + kw / 2;
        const red = "#cf2a1e";
        c.fillStyle = "#dcdad4";
        c.beginPath();
        c.roundRect(x, y, kw, kh, 8);
        c.fill();
        const word = (words: string[], at: number) => {
          if (words[i] && words[i] !== "_") write(c, words[i], middle, at, 15, "#e4e4e4", "center");
        };
        word(above[r], y - ch * 0.024);
        word(below[r], y + kh + ch * 0.024);
        if (key === "^") {
          write(c, "SHIFT", middle, y + kh / 2, 21, red, "center");
          return;
        }
        const mark = shifted[r][i];
        const size = mark.length > 2 ? Math.min(17, 78 / mark.length) : 22;
        write(c, mark, x + kw - 5, y + kh * 0.22, size, red, "right");
        const name = { "+": "NEW LINE", "*": "SPACE" }[key];
        if (name) {
          write(c, name, middle, y + kh * 0.68, name.length > 6 ? 14 : 18, "#141414", "center");
          return;
        }
        write(c, key, x + kw * 0.12, y + kh * 0.6, 37, "#141414");
        const bits = quarters[r]?.[i];
        const [gx, gy, half] = [x + kw * 0.62, y + kh * 0.46, 10];
        if (bits) {
          fill(c, "#141414", gx - 2, gy - 2, half * 2 + 4, half * 2 + 4);
          for (let q = 0; q < 4; q++) {
            if (bits & (1 << q)) continue;
            fill(c, "#f4f3ee", gx + (q % 2) * half, gy + (q >> 1) * half, half, half);
          }
        } else if (r === 2 && i < 6) fill(c, "#85847f", gx, gy, half * 2, half * 2);
      }),
    );
  });
  put(top, membrane, 0, 0.006, length / 2 + 0.01);

  const deck = slope(group, [2.06, 0.71], [3.55, 0.79]);
  const name = decal(1.1, 0.36, 200, (c, cw, ch) => {
    write(c, "ZX81", cw * 0.05 + 2, ch * 0.5 + 3, ch * 0.72, "#08080a");
    write(c, "ZX81", cw * 0.05, ch * 0.5, ch * 0.72, "#e2481f");
  });
  put(deck.top, name, -1.52, 0.006, deck.length - 0.3);
  const brow = slope(group, [4.03, 0.9], [4.5, 1.07]);
  const maker = decal(2.3, 0.42, 200, (c, _cw, ch) => {
    c.lineWidth = 7;
    for (const [color, shift] of [
      ["#050506", 3],
      ["#4a4a52", 0],
    ] as const) {
      c.strokeStyle = color;
      sinclair(c, 12 + shift, ch * 0.44 + shift, ch * 0.42);
    }
  });
  put(brow.top, maker, -0.9, 0.006, 0.25);

  // The sockets in the left-hand side: the television, then EAR, MIC and power.
  const dark = matt(0x050506);
  const side = -w / 2 + 0.005;
  put(group, block(0.05, 0.3, 0.3, dark, 0.04), side, 0.43, -3.38);
  const socket = put(group, disc(0.085, 0.07, matt(0xd8d0b4, 0.4)), side, 0.45, -3.38);
  socket.rotation.z = Math.PI / 2;
  for (const s of [2.95, 2.63, 2.31]) {
    const hole = put(group, disc(0.13, 0.05, dark), side, 0.36, -s);
    hole.rotation.z = Math.PI / 2;
  }

  // The memory pack, which stands on the edge connector, at the right of the back.
  const pack = put(group, new THREE.Group(), 1.05, 0, -4.92);
  pack.rotation.x = -0.04;
  put(pack, block(2.1, 1.95, 0.55, matt(0x19191c, 0.45), 0.09), 0, 1.02, 0);
  const label = decal(1.8, 0.2, 200, (c, cw, ch) => {
    write(c, "ZX 16K RAM", cw * 0.03, ch * 0.5, ch * 0.8, "#e2481f");
  });
  put(pack, label, 0, 1.72, 0.28).rotation.x = Math.PI / 2;
  return { group, led: [1.95, 1, -4.25] };
}

function atom(): Model {
  const [w, d] = [8, 4.9];
  const group = new THREE.Group();
  const cream = matt(CREAM);
  // The slope with the keys ends at a knee, and the rest is nearly level. There is no step.
  const [lip, knee, end]: [number, number][] = [
    [0.12, 0.62],
    [2.72, 1.14],
    [4.78, 1.3],
  ];
  const outline: [number, number][] = [
    [0.1, 0],
    [0, 0.12],
    [0, 0.5],
    lip,
    knee,
    end,
    [d, 1.18],
    [d, 0],
  ];
  group.add(wedge(w, outline, cream, 0.08));
  const { top, length } = slope(group, lip, knee);
  const deck = slope(group, knee, end);
  // Ridges run from the back to the knee, and again over the front edge, between plain ends.
  const groove = matt(0xa59b7e);
  const ridges = (parent: THREE.Object3D, long: number, y: number, z: number) => {
    const count = 54;
    const ridge = new THREE.BoxGeometry(0.075, 0.03, long);
    const mesh = new THREE.InstancedMesh(ridge, cream, count);
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, matrix.makeTranslation((i - (count - 1) / 2) * 0.128, 0, 0));
    }
    put(parent, mesh, 0, y, z);
    put(parent, block(count * 0.128, 0.01, long, groove, 0.002), 0, y - 0.013, z);
  };
  ridges(deck.top, deck.length - 0.03, 0.015, deck.length / 2);
  ridges(top, 0.2, 0.012, length - 0.1);
  const front = put(group, new THREE.Group(), 0, 0.36, 0.004);
  front.rotation.x = Math.PI / 2;
  ridges(front, 0.36, 0.004, -0.02);
  // The two halves of the case meet along a line that climbs to the back.
  const joint = matt(0x9d9274);
  for (const side of [-1, 1]) {
    const seam = put(group, block(0.02, 0.025, 4.9, joint, 0.004), side * 4, 0.5, -d / 2);
    seam.rotation.x = 0.17;
  }
  // The sockets at the back.
  const hollow = matt(0x1c1a15);
  put(group, block(3.2, 0.22, 0.04, hollow, 0.01), 1.8, 0.82, -d);
  put(group, block(0.8, 0.2, 0.04, hollow, 0.01), -1.3, 0.8, -d);
  for (const x of [-2.1, -2.6]) put(group, block(0.32, 0.32, 0.04, hollow, 0.1), x, 0.75, -d);

  const deep = length - 0.22;
  const panel = decal(6.95, deep, 130, (c, cw, ch) => {
    fill(c, "#101211", 0, 0, cw, ch);
    write(c, "ACORN", cw * 0.755, ch * 0.915, 30, "#4fbf6a", "left", "italic bold");
    write(c, "ATOM", cw * 0.885, ch * 0.915, 30, "#4fbf6a", "left", "");
  });
  put(top, panel, 0, 0.006, deep / 2 + 0.01);
  // Every key but the space bar is the same size, and the rows start at different places.
  const keys = keyboard({
    rows: [
      { indent: 0.5, keys: [["ESC"], ...row("1234567890-:^"), ["BREAK"]] },
      { indent: 0, keys: [["<>"], ["COPY"], ...row("QWERTYUIOP@"), ["\\"], ["DELETE"]] },
      { indent: 0.25, keys: [["^v"], ["CTRL"], ...row("ASDFGHJKL;[]"), ["RETURN"]] },
      { indent: 0.75, keys: [["LOCK"], ["SHIFT"], ...row("ZXCVBNM,./"), ["SHIFT"], ["REPT"]] },
      { indent: 3.8, keys: [["", 7.7]] },
    ],
    width: 6.2,
    depth: 2.02,
    height: 0.24,
    tones: [0x3b3f42],
    ink: "#e6e6e6",
  });
  put(top, keys, -0.3, 0.01, 0.2);
  return { group, led: [3.72, 1.27, -4.2] };
}

function vic20(): Model {
  const w = 8;
  const group = new THREE.Group();
  // Low and rounded at the front, and highest at the ribs along the back.
  const outline: [number, number][] = [
    [0.22, 0],
    [0.03, 0.26],
    [0, 0.5],
    [0.06, 0.64],
    [0.2, 0.75],
    [0.4, 0.81],
    [3.02, 1.25],
    [3.14, 1.35],
    [3.8, 1.45],
    [3.95, 1.38],
    [4, 1.2],
    [3.9, 0],
  ];
  group.add(wedge(w, outline, matt(0xe2dac4, 0.6), 0.09));
  put(group, block(w + 0.01, 0.02, 3.92, matt(0xa9a088), 0.005), 0, 0.36, -1.96);
  const { top } = slope(group, [0.4, 0.81], [3.02, 1.25]);
  // Each row of keys starts part of a key along from the one behind it.
  const keys = keyboard({
    rows: [
      { indent: 0.5, keys: [["<"], ...row("1234567890+-\u00a3"), ["HOME"], ["DEL"]] },
      { indent: 0.5, keys: [["CTRL", 1.5], ...row("QWERTYUIOP@*^"), ["RESTORE", 1.5]] },
      { indent: 0.25, keys: [["STOP"], ["LOCK"], ...row("ASDFGHJKL:;="), ["RETURN", 2]] },
      {
        indent: 0.25,
        keys: [["C="], ["SHIFT", 1.5], ...row("ZXCVBNM,./"), ["SHIFT", 1.5], ["V"], [">"]],
      },
      { indent: 3.25, keys: [["", 8.5]] },
    ],
    width: 6.2,
    depth: 1.95,
    height: 0.27,
    tones: [0x3a2920],
    ink: "#e6ddcc",
    well: "#1d130e",
  });
  put(top, keys, -0.55, 0.01, 0.12);
  const functions = keyboard({
    rows: ["F1", "F3", "F5", "F7"].map((f) => ({ indent: 0, keys: [[f]] })),
    width: 0.6,
    depth: 1.56,
    height: 0.27,
    tones: [0xc8954f],
    ink: "#3a2a18",
    well: "#5a4020",
  });
  put(top, functions, 3.2, 0.01, 0.12);
  const back = slope(group, [3.14, 1.35], [3.8, 1.45]);
  const ribs = decal(w - 0.3, 0.6, 100, (c, cw, ch) => {
    for (let i = 0; i < 5; i++) fill(c, "rgba(70, 58, 36, 0.5)", 0, ch * (0.08 + i * 0.2), cw, 3);
  });
  put(back.top, ribs, 0, 0.004, back.length / 2);
  const badge = decal(3.4, 0.34, 150, (c, cw, ch) => {
    fill(c, "#3a322c", 0, 0, cw, ch);
    write(c, "COMMODORE", cw * 0.04, ch * 0.52, ch * 0.6, "#d6d2c8");
    write(c, "VIC 20", cw * 0.645, ch * 0.52, ch * 0.7, "#e9e4d6");
    ["#c23a2a", "#e08a2a", "#e6d23a", "#3a9a4a", "#3a6ac0"].forEach((s, i) =>
      fill(c, s, cw * (0.88 + i * 0.022), ch * 0.15, cw * 0.019, ch * 0.7),
    );
  });
  put(back.top, badge, -2, 0.012, 0.32);
  const power = decal(0.8, 0.2, 150, (c, cw, ch) =>
    write(c, "POWER", cw / 2, ch / 2, ch * 0.8, "#5a4a38", "center"),
  );
  put(back.top, power, 2.75, 0.012, 0.32);
  // The user port and joystick socket, in the right-hand side.
  put(group, block(0.05, 0.4, 0.8, matt(0x1a1512)), 4, 0.66, -2.3);
  put(group, block(0.05, 0.35, 0.7, matt(0x1a1512)), 4, 0.66, -3.2);
  return { group, led: [3.4, 1.44, -3.46] };
}

function electron(): Model {
  const w = 6.4;
  const group = new THREE.Group();
  const cream = matt(0xded6bd, 0.65);
  // One slope from the front to the back, where it turns down.
  const outline: [number, number][] = [
    [0.04, 0],
    [0, 0.3],
    [0, 0.42],
    [0.1, 0.5],
    [2.7, 1],
    [3, 0.78],
    [3, 0],
  ];
  group.add(wedge(w, outline, cream));
  const { top, length } = slope(group, [0.1, 0.5], [2.7, 1]);
  // The joints: round the case, and where the end pieces meet it.
  const joint = matt(0x8a8066);
  put(group, block(w + 0.01, 0.02, 3, joint, 0.005), 0, 0.24, -1.5);
  for (const side of [-1, 1]) {
    put(group, block(0.025, 0.4, 0.02, joint), side * 2.86, 0.23, 0.001);
    put(top, block(0.025, 0.012, length, joint, 0.004), side * 2.86, 0, length / 2);
  }
  const band = decal(5.68, 0.46, 160, (c, cw, ch) => {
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
  put(top, band, 0, 0.007, 0.27);
  const keys = keyboard({
    rows: [
      { indent: 0, keys: [["ESC"], ...row("1234567890-<>"), ["BREAK"]] },
      { indent: 0.45, keys: [["FUNC"], ...row("QWERTYUIOP^v"), ["COPY"]] },
      { indent: 0.75, keys: [["CTRL"], ...row("ASDFGHJKL;:"), ["RETURN", 1.6]] },
      { indent: 0.75, keys: [["SHIFT", 1.5], ...row("ZXCVBNM,./"), ["SHIFT", 1.5], ["DEL"]] },
      { indent: 3.6, keys: [["", 8.5]] },
    ],
    width: 5.4,
    depth: 1.75,
    height: 0.2,
    tones: [0xebe4cd],
    ink: "#33332c",
    well: "#8d836a",
  });
  put(top, keys, 0.05, 0.007, 0.56);
  return { group, led: [-2.7, 0.76, -1.36] };
}

function mastersys(): Model {
  const w = 6.4;
  const group = new THREE.Group();
  const black = matt(0x1c1c1f, 0.45);
  const dark = matt(0x0b0b0c, 0.6);
  const grey = matt(0x55555a, 0.5);
  const outline: [number, number][] = [
    [0.12, 0],
    [0.12, 0.14],
    [0, 0.16],
    [0, 0.52],
    [0.04, 0.56],
    [3.16, 0.6],
    [3.2, 0.56],
    [3.2, 0],
  ];
  group.add(wedge(w, outline, black, 0.03));
  // The top is a low pyramid: black at the front, and grey at the sides and back.
  const roof = hipped(
    [
      [0.03, 0.55, 3.17],
      [2.1, 1.14, 2.35],
      [2.55, 1.2, 2.3],
      [3.17, 0.6, 3.17],
    ],
    [black, grey, grey],
    grey,
  );
  group.add(roof);
  const { top, length } = slope(group, [0.03, 0.55], [2.1, 1.14]);
  const face = decal(4.6, length, 170, (c, cw, ch) => {
    write(c, "SEGA", cw * 0.03, ch * 0.13, 42, "#f2f2f2", "left", "italic bold");
    write(c, "MASTER SYSTEM", cw * 0.19, ch * 0.14, 25, "#f2f2f2", "left", "");
    // The red panel, with its diagram of where things go.
    const [px, pw] = [cw * 0.535, cw * 0.445];
    fill(c, "#c3202a", px, 0, pw, ch * 0.96);
    write(c, "CARTRIDGE INPUT", px + pw / 2, ch * 0.09, 18, "#f6e6e2", "center");
    fill(c, "#101012", px, ch * 0.17, pw, ch * 0.17);
    write(c, "RESET", px + pw * 0.3, ch * 0.255, 17, "#f6f6f6", "center");
    write(c, "PAUSE", px + pw * 0.7, ch * 0.255, 17, "#f6f6f6", "center");
    c.strokeStyle = "#f0d8d4";
    c.lineWidth = 2.5;
    for (const [x, y] of [
      [0.12, 0.44],
      [0.44, 0.47],
      [0.12, 0.8],
      [0.44, 0.78],
    ]) {
      c.strokeRect(px + pw * x, ch * y, pw * 0.2, ch * 0.08);
    }
    c.beginPath();
    c.moveTo(px + pw * 0.22, ch * 0.52);
    c.lineTo(px + pw * 0.22, ch * 0.8);
    c.moveTo(px + pw * 0.54, ch * 0.55);
    c.lineTo(px + pw * 0.54, ch * 0.78);
    c.moveTo(px + pw * 0.4, ch * 0.66);
    c.lineTo(px + pw * 0.7, ch * 0.66);
    c.stroke();
    c.fillStyle = "#101012";
    c.beginPath();
    c.moveTo(px + pw * 0.12, ch * 0.55);
    c.lineTo(px + pw * 0.4, ch * 0.66);
    c.lineTo(px + pw * 0.12, ch * 0.77);
    c.fill();
    fill(c, "#101012", px + pw * 0.7, ch * 0.6, pw * 0.2, ch * 0.13);
  });
  put(top, face, 0, 0.005, length / 2);
  const middle = 1.18;
  for (const x of [-0.5, 0.5]) {
    const button = block(0.92, 0.07, 0.24, matt(0x232327, 0.4), 0.03);
    put(top, button, middle + x, 0.02, length * 0.255);
  }
  // The cartridge slot, with a cartridge in it.
  put(group, block(2.1, 0.12, 0.5, black, 0.03), middle, 1.17, -2.32);
  put(group, block(1.9, 0.03, 0.24, dark, 0.01), middle, 1.23, -2.32);
  put(group, block(1.7, 0.6, 0.17, matt(0x26262a, 0.5), 0.03), middle, 1.48, -2.32);
  put(group, block(1.35, 0.34, 0.19, matt(0xb8202a, 0.5), 0.01), middle, 1.55, -2.32);
  // Air vents along the back.
  const rear = slope(group, [3.17, 0.6], [2.55, 1.2]);
  const vents = decal(4.4, rear.length * 0.6, 100, (c, cw, ch) => {
    for (let x = 0; x < cw; x += 12) {
      for (let y = 0; y < 3; y++) fill(c, "#0b0b0c", x, ch * (0.06 + y * 0.34), 7, ch * 0.22);
    }
  });
  put(rear.top, vents, 0, 0.006, rear.length / 2);
  // Along the front: the power button, two sockets and the card slot, under a red line.
  const label = (text: string, w: number, x: number, back: string) => {
    const plate = decal(w, 0.11, 200, (c, cw, ch) => {
      fill(c, "#e8e8e8", 0, 0, cw, ch);
      fill(c, back, 2, 2, cw - 4, ch - 4);
      write(c, text, cw / 2, ch * 0.55, ch * 0.7, "#f2f2f2", "center");
    });
    put(group, plate, x, 0.45, 0.008).rotation.x = Math.PI / 2;
  };
  label("POWER", 0.5, -2.6, "#c3202a");
  label("CONTROL 1", 0.55, -0.85, "#141416");
  label("CONTROL 2", 0.55, -0.2, "#141416");
  label("CARD INPUT", 0.75, 2.35, "#141416");
  put(group, block(6.3, 0.018, 0.02, matt(0xc3202a), 0.004), 0, 0.53, 0);
  put(group, block(0.6, 0.18, 0.06, matt(0x2c2c30, 0.4), 0.02), -2.6, 0.28, 0);
  for (const x of [-0.85, -0.2]) put(group, block(0.42, 0.18, 0.03, dark, 0.02), x, 0.29, 0);
  put(group, block(1, 0.24, 0.03, dark, 0.01), 1.15, 0.4, 0);
  // Ribs down the ends.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      put(group, block(0.03, 0.42, 0.06, dark, 0.01), side * 3.2, 0.32, -0.9 - i * 0.16);
    }
  }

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
    [-0.2, 0.29, 0.03],
    [-0.1, 0.08, 0.5],
    [1.8, 0.06, 0.62],
    [3.7, 0.06, 0.2],
    [4.4, 0.12, -0.55],
    [4.4, 0.16, -0.75],
  ];
  group.add(cable(lead, 0.05));
  return { group, led: [-2.95, 0.29, 0.02] };
}

function pcw(): Model {
  const group = new THREE.Group();
  const cream = matt(0xd8cfb8, 0.65);
  const black = matt(0x141414, 0.5);
  // The keyboard.
  const board: [number, number][] = [
    [0.05, 0],
    [0, 0.1],
    [0, 0.26],
    [1.88, 0.47],
    [1.9, 0.52],
    [2.25, 0.56],
    [2.3, 0.5],
    [2.3, 0],
  ];
  group.add(wedge(7.3, board, cream));
  const { top } = slope(group, [0, 0.26], [1.88, 0.47]);
  const tones = [0xe9e2cf, 0xc9bfa4];
  const well = decal(6.3, 1.72, 60, (c, cw, ch) => fill(c, "#6c634f", 0, 0, cw, ch));
  put(top, well, 0, 0.004, 0.96);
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
  put(top, main, -0.75, 0.006, 0.16);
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
  put(top, side, 2.4, 0.006, 0.16);
  // The maker's name was in white, black and red on silver.
  const maker = (c: CanvasRenderingContext2D, x: number, y: number, size: number) => {
    write(c, "AMST", x, y, size, "#f4f1e8", "left", "900");
    const wide = c.measureText("AMST").width;
    write(c, "RAD", x + wide, y, size, "#c8342c", "left", "900");
    return x + wide + c.measureText("RAD").width;
  };
  const strip = decal(3, 0.2, 200, (c, cw, ch) => {
    fill(c, "#74787a", 0, 0, cw, ch);
    const x = maker(c, 12, ch * 0.54, ch * 0.7);
    write(c, "Personal Computer Word Processor", x + 16, ch * 0.54, ch * 0.5, "#f0ede2");
  });
  put(group, strip, -1.95, 0.548, -2.08).rotation.x = 0.114;

  // The monitor, which holds the computer and both drives, on its plinth.
  const face = -2.7;
  const foot: [number, number][] = [
    [0, 0],
    [0, 0.14],
    [0.1, 0.2],
    [2.9, 0.34],
    [3.1, 0],
  ];
  put(group, wedge(5.7, foot, matt(0xc6bda4, 0.65), 0.04), 0, 0, face - 0.2);
  put(group, block(4, 0.5, 2, matt(0xb7ae96), 0.1), 0, 0.4, face - 1.9);
  // The front has a square recess with the tube at the bottom of it, and its chin bows down.
  const [mx, my] = [-0.44, 3.3];
  const recess = { w: 5.1, h: 3.92, x: mx, y: 0.05, corner: 0.12 };
  put(group, bezel([7, 5.3, 1], recess, cream, 0.14, 0.1), 0, my, face);
  const rim = { w: 4.92, h: 3.8, x: mx, y: 0.05, corner: 0.48 };
  put(group, bezel([6.4, 4.8, 0.3], rim, matt(0xc9c0a8, 0.65), 0.08), 0, my, face - 0.2);
  put(group, funnel([6.9, 5.2], [6.5, 4.8], 1.3, cream), 0, my, face - 0.9);
  put(group, funnel([6.3, 4.6], [4.2, 3.4], 1.7, cream), 0, my, face - 2.2);
  // Slots for cooling, across the top.
  const slots = decal(5, 0.7, 60, (c, cw, ch) => {
    for (let x = 0; x < cw; x += 12) fill(c, "#4d4736", x, 0, 5, ch);
  });
  put(group, slots, 0, my + 2.51, face - 1.55).rotation.x = -0.152;
  const picture = painted(512, 400, (c, cw, ch) => {
    // An unlit tube is a grey-green, lighter towards the top.
    const unlit = c.createLinearGradient(0, 0, 0, ch);
    unlit.addColorStop(0, "#1d3324");
    unlit.addColorStop(1, "#0c1a10");
    c.fillStyle = unlit;
    c.fillRect(0, 0, cw, ch);
    c.font = "bold 20px monospace";
    c.fillStyle = "#4aff00";
    const lines = [
      "A>DIR",
      "A: FLYBACK  COM : BEDTIME  TXT",
      "A: ROLLER   RAM : LETTER   DOC",
      "",
      "A>_",
    ];
    lines.forEach((text, i) => c.fillText(text, 62, 84 + i * 30));
    const shade = c.createRadialGradient(cw / 2, ch / 2, ch * 0.3, cw / 2, ch / 2, cw * 0.62);
    shade.addColorStop(0, "rgba(0, 0, 0, 0)");
    shade.addColorStop(1, "rgba(0, 0, 0, 0.6)");
    c.fillStyle = shade;
    c.fillRect(0, 0, cw, ch);
    // The window's reflection, bent by the curve of the glass.
    const shine = c.createLinearGradient(0, ch * 0.08, 0, ch * 0.6);
    shine.addColorStop(0, "rgba(190, 215, 205, 0.34)");
    shine.addColorStop(1, "rgba(190, 215, 205, 0.02)");
    c.fillStyle = shine;
    c.beginPath();
    c.moveTo(cw * 0.6, ch * 0.13);
    c.quadraticCurveTo(cw * 0.76, ch * 0.12, cw * 0.88, ch * 0.17);
    c.quadraticCurveTo(cw * 0.93, ch * 0.36, cw * 0.92, ch * 0.56);
    c.quadraticCurveTo(cw * 0.8, ch * 0.5, cw * 0.65, ch * 0.5);
    c.quadraticCurveTo(cw * 0.65, ch * 0.3, cw * 0.6, ch * 0.13);
    c.fill();
  });
  // The tube bulges, and its edges are inside the surround.
  const screen = glass(5.2, 4.1, 0.5, new THREE.MeshBasicMaterial({ map: picture }), true);
  put(group, screen, mx, my + 0.05, face - 0.5);
  for (const y of [4.24, 2.32]) {
    put(group, block(0.68, 1.74, 0.06, black, 0.02), 2.84, y, face + 0.01);
    put(group, block(0.11, 1.45, 0.05, matt(0x050505), 0.01), 2.7, y, face + 0.03);
    put(group, block(0.2, 0.75, 0.05, matt(0x080808), 0.01), 2.82, y - 0.05, face + 0.025);
    put(group, block(0.13, 0.36, 0.12, matt(0x2a2a2a, 0.35), 0.03), 3.02, y + 0.58, face + 0.05);
    const lamp = new THREE.MeshBasicMaterial({ color: rgb(0x7a1410) });
    put(group, block(0.07, 0.07, 0.03, lamp, 0.005), 3.05, y - 0.68, face + 0.05);
  }
  // A disc left in the upper drive.
  put(group, block(0.08, 1.25, 0.16, matt(0xcfcfc8), 0.02), 2.7, 4.24, face + 0.08);
  const badge = decal(1.7, 0.22, 200, (c, cw, ch) => {
    fill(c, "#74787a", 0, 0, cw, ch);
    const x = maker(c, 10, ch * 0.54, ch * 0.7);
    write(c, "PCW8512", x + 12, ch * 0.54, ch * 0.64, "#f6f3ea", "left", "italic bold");
  });
  put(group, badge, 0, 0.88, face + 0.005).rotation.x = Math.PI / 2;
  const power = decal(0.75, 0.18, 200, (c, cw, ch) => {
    c.strokeStyle = "#5d5644";
    c.lineWidth = 3;
    c.strokeRect(2, 2, cw - 4, ch - 4);
    write(c, "Power", cw * 0.07, ch * 0.54, ch * 0.55, "#4a4434");
  });
  put(group, power, -2.75, 0.92, face + 0.005).rotation.x = Math.PI / 2;
  put(group, block(0.28, 0.08, 0.08, matt(0xefe8d6), 0.02), -2.58, 0.92, face + 0.02);
  // The keyboard's lead, which plugs into the side.
  const lead: [number, number, number][] = [
    [3.45, 0.3, -2.25],
    [3.8, 0.12, -2.4],
    [4.1, 0.08, -2.9],
    [4.05, 0.5, -3.5],
    [3.6, 1.3, -3.6],
    [3.4, 1.35, -3.6],
  ];
  group.add(cable(lead, 0.06, 0xcfc6ae));
  return { group, led: [-3.2, 0.92, face + 0.02] };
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
