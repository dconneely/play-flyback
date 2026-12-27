/**
 * What the bedroom's boxes are drawn as. Each fills its box as nearly as its shape allows, so that
 * what can be climbed and hidden behind looks as if it can. The origin is the middle of the box.
 */

import * as THREE from "three";
import { TV } from "../sim/levels/bedroom.ts";
import type { Box } from "../sim/types.ts";
import { rgb } from "./material.ts";
import {
  block,
  dice,
  disc,
  fill,
  glass,
  mapped,
  matt,
  painted,
  puff,
  put,
  write,
} from "./shapes.ts";

import { cube, droid, falcon, sketch, soldier, stereo } from "./toys.ts";

type Build = (box: Box) => THREE.Object3D;

const grains = new Map<number, THREE.Texture>();

/** Wood grain running across the texture. */
function wood(base: string, dark: string, seed: number): THREE.MeshStandardMaterial {
  const roll = dice(seed);
  const map =
    grains.get(seed) ??
    painted(512, 512, (c, w, h) => {
      fill(c, base, 0, 0, w, h);
      c.strokeStyle = dark;
      for (let i = 0; i < 110; i++) {
        const y = roll() * h;
        const sway = roll() * 14 - 7;
        c.globalAlpha = 0.06 + roll() * 0.2;
        c.lineWidth = 0.6 + roll() * 2.6;
        c.beginPath();
        c.moveTo(0, y);
        c.bezierCurveTo(w * 0.3, y + sway, w * 0.7, y - sway, w, y);
        c.stroke();
      }
      c.globalAlpha = 1;
    });
  grains.set(seed, map);
  return mapped(map, 0.55);
}

const PINE = () => wood("#9a683c", "#4a2a12", 7);

function knob(parent: THREE.Object3D, x: number, y: number, z: number, r = 0.18): void {
  put(parent, new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), matt(0xc9a45a, 0.3)), x, y, z);
}

function headboard({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const pine = PINE();
  put(group, block(w, h * 0.86, d * 0.55, pine, 0.15), 0, -h * 0.07, 0);
  put(group, block(w, 0.7, d, pine, 0.3), 0, h / 2 - 0.35, 0);
  for (const x of [-1, 1]) put(group, block(0.9, h, d, pine, 0.25), x * (w / 2 - 0.45), 0, 0);
  return group;
}

function desk({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const pine = PINE();
  put(group, block(w, 0.6, d, pine, 0.12), 0, h / 2 - 0.3, 0);
  put(group, block(w - 0.5, h - 0.5, d - 0.9, matt(0x1c130d)), 0, -0.3, -0.25);
  for (const side of [-1, 1]) {
    const x = side * (w / 2 - 2.6);
    put(group, block(4.9, h - 0.6, d - 0.5, pine, 0.08), x, -0.3, 0);
    for (let i = 0; i < 3; i++) {
      const y = h / 2 - 1.9 - i * 2.6;
      put(group, block(4.3, 2.3, 0.3, pine, 0.1), x, y, d / 2 - 0.2);
      knob(group, x, y, d / 2 + 0.05);
    }
  }
  return group;
}

function drawers({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const pine = PINE();
  const face = wood("#a8744a", "#50301a", 11);
  put(group, block(w, 0.5, d, pine, 0.12), 0, h / 2 - 0.25, 0);
  put(group, block(w - 0.4, h - 0.5, d - 0.3, pine, 0.05), 0, -0.25, -0.1);
  // In line with the drawers that are pulled out as steps.
  for (let column = 0; column < 4; column++) {
    for (let i = 0; i < 4; i++) {
      const x = -6 + column * 3.6;
      const y = -h / 2 + 1.7 + i * 2;
      if (i === column) {
        put(group, block(3.3, 1.7, 0.1, matt(0x0f0a07), 0.02), x, y, d / 2 - 0.22);
        continue;
      }
      put(group, block(3.3, 1.75, 0.3, face, 0.1), x, y, d / 2 - 0.15);
      knob(group, x, y, d / 2 + 0.08, 0.15);
    }
  }
  return group;
}

/** An open drawer with clothes in it. It reaches below its box, as only its top is stood on. */
function drawer({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const pine = wood("#a8744a", "#50301a", 11);
  const deep = 1.5;
  const y = h / 2 - deep / 2;
  put(group, block(w, deep, 0.3, pine, 0.1), 0, y, d / 2 - 0.15);
  for (const x of [-1, 1]) put(group, block(0.2, deep, d, pine, 0.04), x * (w / 2 - 0.1), y, 0);
  put(group, block(w - 0.3, deep - 0.2, d - 0.2, matt(0x20150d)), 0, y - 0.1, 0);
  [0x7a3f4a, 0x4a6a8a, 0xb8a06a].forEach((color, i) =>
    put(
      group,
      puff(w - 0.5, 0.5, d / 3, 5, matt(color, 0.95)),
      0,
      h / 2 - 0.27,
      (i - 1) * (d / 3.3),
    ),
  );
  knob(group, 0, y, d / 2 + 0.05, 0.15);
  return group;
}

function woodwork(box: Box): THREE.Object3D {
  if (box.d < 3) return headboard(box);
  return box.h > 10 ? drawers(box) : desk(box);
}

function bed({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const cover = painted(512, 1024, (c, cw, ch) => {
    fill(c, "#33508f", 0, 0, cw, ch);
    // Triangles and lines, in the taste of the time.
    const colors = ["#c84a3c", "#e2b340", "#5fa8a0", "#dfe3ee"];
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 4; x++) {
        const [px, py] = [x * 128 + (y % 2) * 64, y * 128];
        c.fillStyle = colors[(x + y * 3) % 4];
        c.beginPath();
        c.moveTo(px + 20, py + 90);
        c.lineTo(px + 64, py + 22);
        c.lineTo(px + 108, py + 90);
        c.fill();
        c.strokeStyle = "#8fa4d4";
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(px, py + 112);
        for (let i = 1; i <= 8; i++) c.lineTo(px + i * 16, py + 112 + (i % 2) * 11);
        c.stroke();
      }
    }
  });
  put(group, block(w - 0.4, 1.3, d - 0.2, PINE(), 0.12), 0, -h / 2 + 0.95, 0);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const leg = block(0.8, 1, 0.8, PINE(), 0.1);
      put(group, leg, x * (w / 2 - 0.7), -h / 2 + 0.5, z * (d / 2 - 0.7));
    }
  }
  put(group, block(w - 0.3, 1.6, d - 0.2, matt(0xd4cfc0, 0.95), 0.4), 0, -h / 2 + 2.2, 0);
  put(group, block(w, 2.3, d * 0.8, mapped(cover, 0.95), 0.75), 0, h / 2 - 1.15, d * 0.1);
  put(group, block(w - 0.1, 2.05, d * 0.2, matt(0xdedacb, 0.95), 0.5), 0, h / 2 - 1.03, -d * 0.4);
  put(group, block(w + 0.05, 2.2, 2, matt(0x8fa4d4, 0.95), 0.7), 0, h / 2 - 1.09, -d * 0.27);
  return group;
}

function pillow({ w, h, d }: Box): THREE.Object3D {
  const map = painted(256, 256, (c, cw, ch) => {
    fill(c, "#dfdccf", 0, 0, cw, ch);
    for (let x = 0; x < cw; x += 32) fill(c, "#a8b6d4", x, 0, 8, ch);
  });
  return puff(w, h, d, 3.4, mapped(map, 0.95));
}

function teddy({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const fur = matt(0xa8723a, 1);
  const pale = matt(0xd2a86c, 1);
  const black = matt(0x120c08, 0.3);
  const ball = (x: number, y: number, z: number, r: number, m: THREE.Material, sy = 1) =>
    put(
      group,
      new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18).scale(1, sy, 1), m),
      x,
      y * h - h / 2,
      z,
    );
  ball(0, 0.32, -0.1, w * 0.4, fur, 1.15);
  ball(0, 0.31, d * 0.16, w * 0.27, pale, 1.15);
  ball(0, 0.75, 0, w * 0.35, fur, 0.95);
  ball(0, 0.69, d * 0.27, w * 0.16, pale, 0.8);
  ball(0, 0.715, d * 0.41, 0.09, black, 0.7);
  for (const s of [-1, 1]) {
    ball(s * w * 0.29, 0.93, 0, w * 0.13, fur);
    ball(s * w * 0.29, 0.93, 0.13, w * 0.08, pale);
    ball(s * w * 0.13, 0.79, d * 0.31, 0.075, black);
    ball(s * w * 0.38, 0.42, 0.25, w * 0.14, fur, 1.7);
    ball(s * w * 0.27, 0.11, d * 0.27, w * 0.18, fur);
    ball(s * w * 0.27, 0.11, d * 0.42, w * 0.11, pale);
  }
  const bow = matt(0xb03038, 0.7);
  ball(0, 0.56, d * 0.27, 0.13, bow);
  for (const s of [-1, 1]) ball(s * 0.26, 0.565, d * 0.25, 0.2, bow, 0.65);
  return group;
}

/** A pile of books, or one standing up if the box is tall and narrow. */
function books({ x, w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const roll = dice(Math.round(Math.abs(x) * 100) + 5);
  const colors = [0x8f2f2f, 0x2f4f7f, 0x3f6f4a, 0xb08a3a, 0x5a3a6a, 0x9a5a2a, 0x2a6a72];
  const pages = matt(0xe2dac2, 0.95);
  const count = Math.max(1, Math.round(h / 0.75));
  const thick = h / count;
  for (let i = 0; i < count; i++) {
    const book = put(group, new THREE.Group(), 0, -h / 2 + (i + 0.5) * thick, 0);
    // The top one fills the box, as it is the one stood on.
    const size = i === count - 1 ? 1 : 0.88 + roll() * 0.11;
    book.rotation.y = i === count - 1 ? 0 : (roll() - 0.5) * 0.1;
    const color = colors[Math.floor(roll() * colors.length)];
    const [bw, bd] = [w * size, d * size];
    const cover = matt(color, 0.6);
    put(book, block(bw - 0.12, thick * 0.8, bd - 0.14, pages, 0.02), 0, 0, -0.05);
    for (const s of [-1, 1]) {
      put(book, block(bw, thick * 0.11, bd, cover, 0.03), 0, s * thick * 0.44, 0);
    }
    const spine = painted(256, 48, (c, cw, ch) => {
      fill(c, `#${color.toString(16).padStart(6, "0")}`, 0, 0, cw, ch);
      fill(c, "#d8b860", 16, 0, 5, ch);
      fill(c, "#d8b860", cw - 21, 0, 5, ch);
      const title = ["BASIC", "ATLAS", "SPACE", "BIRDS", "MACHINE CODE", "DINOSAURS"][
        Math.floor(roll() * 6)
      ];
      write(c, title, cw / 2, ch / 2, 25, "#f0e2b8", "center");
    });
    put(book, block(bw, thick * 0.96, 0.1, mapped(spine, 0.6), 0.03), 0, 0, bd / 2 - 0.05);
  }
  return group;
}

function comics({ x, w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const roll = dice(Math.round(Math.abs(x) * 10) + 3);
  const count = Math.round(h / 0.13);
  const papers = [0xd8d2be, 0xc9b98a, 0xb8c4c8, 0xd0a890].map((c) => matt(c, 0.8));
  for (let i = 0; i < count - 1; i++) {
    const sheet = block(w * 0.94, 0.12, d * 0.94, papers[i % 4], 0.02);
    put(group, sheet, 0, -h / 2 + (i + 0.5) * 0.13, 0).rotation.y = (roll() - 0.5) * 0.12;
  }
  const front = painted(320, 420, (c, cw, ch) => {
    fill(c, "#e0b22e", 0, 0, cw, ch);
    fill(c, "#b8302a", 0, 0, cw, ch * 0.2);
    write(c, "ZAP!", cw / 2, ch * 0.11, 74, "#fff2c0", "center", "italic bold");
    c.fillStyle = "#2a3a6a";
    c.fillRect(18, ch * 0.24, cw - 36, ch * 0.62);
    c.fillStyle = "#f0f0ff";
    for (let i = 0; i < 50; i++)
      c.fillRect(20 + roll() * (cw - 42), ch * (0.25 + roll() * 0.6), 2, 2);
    // A rocket.
    c.fillStyle = "#e8e8e8";
    c.beginPath();
    c.ellipse(cw / 2, ch * 0.52, 34, 92, 0.35, 0, 7);
    c.fill();
    c.fillStyle = "#e06a2a";
    c.beginPath();
    c.ellipse(cw / 2 - 38, ch * 0.76, 16, 38, 0.35, 0, 7);
    c.fill();
    write(c, "GAMES TO TYPE IN", cw / 2, ch * 0.93, 26, "#3a1a10", "center");
  });
  const top = [2, 3, 4, 5].map(() => papers[0] as THREE.Material);
  put(
    group,
    block(w, 0.12, d, [papers[0], papers[0], mapped(front, 0.45), ...top.slice(1)], 0.01),
    0,
    h / 2 - 0.06,
    0,
  );
  return group;
}

function lamp({ w, h }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const paint = matt(0xc4552a, 0.35);
  const metal = matt(0xb0b0ac, 0.3);
  put(group, disc(w / 2, 0.35, paint, w * 0.42), 0, -h / 2 + 0.18, 0);
  const arm = (x0: number, y0: number, x1: number, y1: number) => {
    const rod = disc(0.07, Math.hypot(x1 - x0, y1 - y0), metal);
    put(group, rod, (x0 + x1) / 2, (y0 + y1) / 2, 0).rotation.z = -Math.atan2(x1 - x0, y1 - y0);
  };
  arm(0, -h / 2 + 0.3, -0.65, 0.3);
  arm(-0.65, 0.3, 0.2, h / 2 - 0.45);
  put(group, new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), paint), -0.65, 0.3, 0);
  const shade = new THREE.CylinderGeometry(0.22, 0.85, 1.25, 26, 1, true);
  const skin = matt(0xc4552a, 0.35);
  skin.side = THREE.DoubleSide;
  put(group, new THREE.Mesh(shade, skin), 0.4, h / 2 - 0.75, 0).rotation.z = 0.5;
  return group;
}

/** A digital alarm clock. The room draws its figures, as they change. */
function alarm({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  put(group, block(w, h * 0.92, d, matt(0x5a3c26, 0.5), 0.12), 0, -h * 0.04, 0);
  put(group, block(w * 0.92, h * 0.74, 0.08, matt(0x0c0808, 0.15), 0.03), 0, -h * 0.04, d / 2);
  for (const x of [-0.6, 0, 0.6]) {
    put(group, block(0.4, 0.12, 0.3, matt(0xc9c3b0, 0.4), 0.03), x, h * 0.45, 0);
  }
  return group;
}

function mug({ w, h }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const map = painted(512, 256, (c, cw, ch) => {
    fill(c, "#e8e4d8", 0, 0, cw, ch);
    fill(c, "#c0392b", 0, ch * 0.12, cw, ch * 0.09);
    fill(c, "#2f5fa0", 0, ch * 0.79, cw, ch * 0.09);
    for (const x of [0.25, 0.75]) write(c, "No. 1", cw * x, ch * 0.5, 70, "#2a2a2a", "center");
  });
  const r = w * 0.44;
  const outside = new THREE.CylinderGeometry(r, r * 0.94, h, 32, 1, true);
  const china = mapped(map, 0.25);
  china.side = THREE.DoubleSide;
  group.add(new THREE.Mesh(outside, china));
  put(group, disc(r * 0.96, 0.05, matt(0x5a3a22, 0.2)), 0, h / 2 - 0.35, 0);
  put(group, disc(r * 0.94, 0.08, matt(0xe8e4d8)), 0, -h / 2 + 0.04, 0);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 8, 32), matt(0xe8e4d8, 0.25));
  put(group, rim, 0, h / 2 - 0.05, 0).rotation.x = Math.PI / 2;
  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(h * 0.24, 0.13, 10, 24),
    matt(0xe8e4d8, 0.25),
  );
  put(group, handle, r + h * 0.13, 0, 0);
  return group;
}

/** A box of planks: the toy crate, and the toy chest with its lid and corners. */
function planks(color: number, trim: number | null): Build {
  return ({ w, h, d }) => {
    const group = new THREE.Group();
    const grain = wood("#d8d0c4", "#6a5a4a", 5);
    grain.color = rgb(color);
    const dark = grain.clone();
    dark.color = rgb(color).multiplyScalar(0.55);
    put(group, block(w - 0.4, h - 0.1, d - 0.4, dark, 0.02), 0, 0, 0);
    const count = Math.round(h / 1.1);
    const high = h / count;
    for (let i = 0; i < count; i++) {
      const y = -h / 2 + (i + 0.5) * high;
      for (const s of [-1, 1]) {
        put(group, block(w, high - 0.12, 0.22, grain, 0.05), 0, y, s * (d / 2 - 0.11));
        put(group, block(0.22, high - 0.12, d, grain, 0.05), s * (w / 2 - 0.11), y, 0);
      }
    }
    put(group, block(w, 0.24, d, grain, 0.08), 0, h / 2 - 0.12, 0);
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        const post = trim === null ? grain : matt(trim, 0.35);
        const corner = block(0.55, h - 0.15, 0.55, post, 0.08);
        put(group, corner, x * (w / 2 - 0.24), -0.08, z * (d / 2 - 0.24));
      }
    }
    if (trim !== null) {
      put(group, block(1, 0.9, 0.2, matt(trim, 0.35), 0.06), 0, h / 2 - 0.7, d / 2 + 0.02);
      const sign = painted(512, 128, (c, cw, ch) => {
        c.clearRect(0, 0, cw, ch);
        write(c, "TOYS", cw / 2, ch / 2, 104, "#f2dc9a", "center");
      });
      const letters = mapped(sign, 0.8);
      letters.transparent = true;
      put(group, new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), letters), 0, -0.7, d / 2 + 0.03);
    }
    return group;
  };
}

function cassetteFace(title: string, color: string): THREE.CanvasTexture {
  return painted(400, 256, (c, w, h) => {
    fill(c, "#26262a", 0, 0, w, h);
    fill(c, "#e9e3d0", 26, 20, w - 52, h * 0.62);
    fill(c, color, 26, 20, w - 52, 34);
    fill(c, color, 26, h * 0.6, w - 52, 14);
    write(c, title, w / 2, 76, 27, "#2a2a2a", "center");
    write(c, "A", 48, 38, 24, "#ffffff", "center");
    c.fillStyle = "#26262a";
    c.beginPath();
    c.roundRect(w * 0.23, h * 0.39, w * 0.54, h * 0.2, 22);
    c.fill();
    for (const x of [0.33, 0.67]) {
      c.fillStyle = "#f2f2ee";
      c.beginPath();
      c.arc(w * x, h * 0.49, 19, 0, 7);
      c.fill();
      c.fillStyle = "#26262a";
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        c.arc(w * x + Math.cos(i * 1.047) * 13, h * 0.49 + Math.sin(i * 1.047) * 13, 4, 0, 7);
        c.fill();
      }
    }
    c.fillStyle = "#3a3a40";
    c.beginPath();
    c.moveTo(w * 0.2, h);
    c.lineTo(w * 0.25, h * 0.77);
    c.lineTo(w * 0.75, h * 0.77);
    c.lineTo(w * 0.8, h);
    c.fill();
  });
}

function cassettes({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const shell = matt(0x26262a, 0.4);
  if (d < 1) {
    // One standing on its edge.
    const face = mapped(cassetteFace("GAMES 1", "#c0392b"), 0.4);
    group.add(block(w, h, d * 0.75, [shell, shell, shell, shell, face, face], 0.06));
    // It is thicker along the edge where the tape shows.
    put(group, block(w * 0.62, h * 0.21, d, shell, 0.04), 0, -h * 0.395, 0);
    return group;
  }
  const names = ["GAMES 2", "HOMEWORK", "TOP 40", "MY PROGRAMS", "SIDE B"];
  const colors = ["#2f6fb0", "#c0392b", "#3a8a4a", "#b07a1a", "#7a4a9a"];
  const count = 5;
  for (let i = 0; i < count; i++) {
    const last = i === count - 1;
    const edge = painted(256, 40, (c, cw, ch) => {
      fill(c, "#e9e3d0", 0, 0, cw, ch);
      fill(c, colors[i], 0, 0, 34, ch);
      write(c, names[i], 48, ch / 2, 25, "#2a2a2a");
    });
    const sides = [shell, shell, mapped(cassetteFace(names[i], colors[i]), 0.3), shell];
    const ends = [mapped(edge, 0.4), shell];
    const tape = block(w * (last ? 1 : 0.95), h / count - 0.03, d * (last ? 1 : 0.95), [
      ...sides,
      ...ends,
    ]);
    put(group, tape, 0, -h / 2 + ((i + 0.5) * h) / count, 0).rotation.y = last
      ? 0
      : (i % 3) * 0.04 - 0.04;
  }
  return group;
}

/** A building brick, with studs. */
function brick(color: number): Build {
  return ({ w, h, d }) => {
    const group = new THREE.Group();
    const plastic = matt(color, 0.25);
    group.add(block(w, h, d, plastic, 0.06));
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        put(group, disc(w * 0.16, 0.16, plastic), x * w * 0.25, h / 2 + 0.06, z * d * 0.25);
      }
    }
    return group;
  };
}

function beanbag({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const map = painted(1024, 512, (c, cw, ch) => {
    fill(c, "#a8601e", 0, 0, cw, ch);
    // Corduroy, in six panels.
    for (let x = 0; x < cw; x += 8) fill(c, "rgba(40, 18, 4, 0.28)", x, 0, 3, ch);
    for (let x = 0; x < cw; x += cw / 6) fill(c, "#5e3410", x, 0, 9, ch);
  });
  const bag = puff(w, h, d, 3, mapped(map, 1));
  const at = bag.geometry.attributes.position;
  for (let i = 0; i < at.count; i++) {
    // It sags: wider below, and dented where somebody sat.
    const up = at.getY(i) / h + 0.5;
    const pinch = 1 - 0.13 * up * up;
    const dent = up > 0.8 ? 0.18 * Math.cos(at.getX(i)) * Math.cos(at.getZ(i)) : 0;
    at.setXYZ(i, at.getX(i) * pinch, at.getY(i) - Math.max(0, dent), at.getZ(i) * pinch);
  }
  bag.geometry.computeVertexNormals();
  group.add(bag);
  return group;
}

function schoolbag({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const canvas = matt(0x2c3f72, 0.9);
  const strap = matt(0x8a5a2c, 0.6);
  const buckle = matt(0xc8c4b4, 0.25);
  put(group, puff(w, h * 0.94, d * 0.86, 6, canvas), 0, -h * 0.03, -d * 0.06);
  put(group, puff(w * 1.0, h * 0.5, d * 0.92, 8, matt(0x243462, 0.9)), 0, h * 0.24, 0);
  put(group, puff(w * 0.8, h * 0.36, d * 0.34, 5, canvas), 0, -h * 0.26, d * 0.33);
  for (const s of [-1, 1]) {
    put(group, block(0.28, h * 0.62, 0.08, strap, 0.03), s * w * 0.25, h * 0.08, d * 0.47);
    put(group, block(0.42, 0.34, 0.12, buckle, 0.04), s * w * 0.25, -h * 0.12, d * 0.48);
  }
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 8, 20, Math.PI), strap);
  put(group, handle, 0, h / 2 - 0.12, 0);
  return group;
}

function trainer({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const foot = (y0: number, y1: number, inset: number, outline: [number, number][]) => {
    const shape = new THREE.Shape();
    outline.forEach(([x, y], i) => {
      const [px, py] = [(x - 0.5) * w, y0 + y * (y1 - y0) - h / 2];
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    });
    const thick = d - inset * 2;
    return new THREE.ExtrudeGeometry(shape, {
      depth: thick - 0.3,
      bevelSize: 0.15,
      bevelThickness: 0.15,
      bevelOffset: -0.15,
      bevelSegments: 4,
    }).translate(0, 0, -thick / 2 + 0.15);
  };
  const upper: [number, number][] = [
    [0.02, 0],
    [0.02, 0.9],
    [0.08, 1],
    [0.36, 0.95],
    [0.55, 0.68],
    [0.82, 0.5],
    [0.96, 0.3],
    [0.98, 0],
  ];
  const sole: [number, number][] = [
    [0, 0.1],
    [0, 1],
    [1, 1],
    [1, 0.4],
    [0.95, 0],
    [0.05, 0],
  ];
  group.add(new THREE.Mesh(foot(0, 0.34, 0, sole), matt(0xe6e2d4, 0.8)));
  group.add(new THREE.Mesh(foot(0.2, h, 0.12, upper), matt(0xd8d8da, 0.7)));
  const blue = matt(0x2f55a0, 0.6);
  for (let i = 0; i < 3; i++) {
    const stripe = block(0.14, 0.55, d - 0.18, blue, 0.02);
    put(group, stripe, -0.25 + i * 0.32, -0.08, 0).rotation.z = 0.5;
  }
  put(group, puff(w * 0.26, 0.12, d * 0.55, 3, matt(0x1c1c22, 0.95)), -w * 0.28, h / 2 - 0.03, 0);
  for (let i = 0; i < 4; i++) {
    const lace = block(0.09, 0.07, d * 0.5, matt(0xf4f2ea), 0.03);
    put(group, lace, 0.02 + i * 0.27, h * (0.36 - i * 0.075), 0).rotation.z = -0.4;
  }
  return group;
}

function stand({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const teak = wood("#6a4428", "#2a160a", 13);
  put(group, block(w, 0.35, d, teak, 0.08), 0, h / 2 - 0.18, 0);
  put(group, block(w - 0.3, h - 0.6, d - 0.4, teak, 0.05), 0, 0, 0);
  put(group, block(w - 0.8, 0.3, d - 1, matt(0x140c08)), 0, -h / 2 + 0.15, 0);
  for (const s of [-1, 1]) {
    put(group, block(w / 2 - 0.5, h - 0.95, 0.2, teak, 0.06), (s * (w - 0.4)) / 4, 0, d / 2 - 0.12);
    knob(group, s * 0.5, 0.1, d / 2 + 0.06, 0.13);
  }
  return group;
}

/** The set, without the picture on its tube. */
function television({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const veneer = wood("#7a4c2a", "#2e180a", 17);
  const plastic = matt(0x1d1a19, 0.4);
  const chrome = matt(0xb8b6ae, 0.25);
  put(group, block(w, h, d * 0.62, veneer, 0.25), 0, 0, d * 0.19);
  put(group, block(w * 0.8, h * 0.78, d * 0.45, plastic, 0.5), 0, 0, -d * 0.27);
  const front = d / 2;
  put(group, block(w - 0.5, h - 0.5, 0.2, plastic, 0.09), 0, 0, front - 0.06);
  put(
    group,
    block(TV.w * 0.72, TV.h * 0.82, 0.16, matt(0x0c0b0b, 0.3), 0.07),
    -1.4,
    0,
    front + 0.02,
  );
  // Channel buttons, two dials and the loudspeaker.
  for (let i = 0; i < 6; i++) {
    const button = block(0.42, 0.34, 0.22, chrome, 0.06);
    put(group, button, 4.35 + (i % 2) * 0.75, 3.9 - (i >> 1) * 0.55, front + 0.1);
  }
  for (const y of [1.55, 0.1]) {
    put(group, disc(0.5, 0.12, plastic), 4.72, y, front + 0.06).rotation.x = Math.PI / 2;
    put(group, disc(0.4, 0.35, chrome, 0.34), 4.72, y, front + 0.2).rotation.x = Math.PI / 2;
    put(group, block(0.07, 0.3, 0.05, plastic, 0.01), 4.72, y + 0.14, front + 0.39);
  }
  for (let i = 0; i < 9; i++) {
    put(
      group,
      block(1.7, 0.1, 0.08, matt(0x4a4642, 0.4), 0.03),
      4.72,
      -1.4 - i * 0.32,
      front + 0.05,
    );
  }
  // A loop aerial on top.
  put(group, disc(0.7, 0.35, plastic, 0.55), -2, h / 2 + 0.17, 0);
  const loop = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.06, 8, 40), chrome);
  put(group, loop, -2, h / 2 + 1.4, 0);
  for (const s of [-1, 1]) {
    const rod = disc(0.045, 4.4, chrome);
    put(group, rod, -2 + s * 1.35, h / 2 + 2, -0.1).rotation.z = -s * 0.65;
  }
  return group;
}

/** What to draw for boxes of each colour. The rest are drawn as boxes. */
export const FURNITURE: Record<string, Build> = {
  duvet: bed,
  wood: woodwork,
  drawer,
  pillow,
  teddy,
  comic: comics,
  book: books,
  lamp,
  mug,
  clock: alarm,
  crate: planks(0x3f8a74, null),
  chest: planks(0xb84438, 0xc9a45a),
  cassette: cassettes,
  brick: brick(0xd23b30),
  brick2: brick(0x2f62b8),
  beanbag,
  bag: schoolbag,
  shoe: trainer,
  stand,
  tv: television,
  falcon,
  droid,
  soldier,
  sketch,
  cube,
  stereo,
};

/** The television's tube: the material is changed when the set comes on. */
export function tube(material: THREE.Material): THREE.Mesh {
  return glass(TV.w * 0.69, TV.h * 0.77, 0.3, material);
}

export function carpet(): THREE.MeshStandardMaterial {
  const roll = dice(23);
  const map = painted(2048, 1570, (c, w, h) => {
    fill(c, "#4f5c46", 0, 0, w, h);
    const [across, down] = [10, 8];
    const [tw, th] = [w / across, h / down];
    for (let y = 0; y < down; y++) {
      for (let x = 0; x < across; x++) {
        const [cx, cy] = [(x + 0.5) * tw, (y + 0.5) * th];
        const rings =
          (x + y) % 2 === 0
            ? ["#8a5a34", "#c48a44", "#7a3f28", "#dba85a"]
            : ["#3f4c3a", "#6f7f5a", "#4a5a42", "#93a070"];
        rings.forEach((color, i) => {
          c.fillStyle = color;
          c.beginPath();
          c.roundRect(
            cx - tw * (0.42 - i * 0.1),
            cy - th * (0.42 - i * 0.1),
            tw * (0.84 - i * 0.2),
            th * (0.84 - i * 0.2),
            tw * (0.3 - i * 0.06),
          );
          c.fill();
        });
      }
    }
    // The pile.
    for (let i = 0; i < 90000; i++) {
      const light = roll() < 0.5;
      const color = light ? "rgba(255, 240, 210, 0.09)" : "rgba(0, 0, 0, 0.13)";
      fill(c, color, roll() * w, roll() * h, 2, 4);
    }
  });
  return mapped(map, 1);
}

/** Wallpaper for a wall of a given size. */
export function wallpaper(width: number, height: number): THREE.MeshStandardMaterial {
  const map = painted(256, 256, (c, w, h) => {
    fill(c, "#8c7f66", 0, 0, w, h);
    for (let x = 0; x < w; x += 64) {
      fill(c, "#7d705a", x, 0, 32, h);
      fill(c, "#a08f6e", x + 32, 0, 3, h);
    }
    c.fillStyle = "#b57a48";
    for (const [x, y] of [
      [16, 32],
      [80, 96],
      [144, 32],
      [208, 96],
      [16, 160],
      [80, 224],
      [144, 160],
      [208, 224],
    ]) {
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? 4 : 13;
        c.lineTo(x + Math.cos(i * 0.785) * r, y + Math.sin(i * 0.785) * r);
      }
      c.fill();
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(width / 6, height / 6);
  return mapped(map, 0.95);
}
