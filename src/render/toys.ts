/** Toys of the time, modelled for this game. The origin is the middle of each one's box. */

import * as THREE from "three";
import type { Box } from "../sim/types.ts";
import { rgb } from "./material.ts";
import {
  block,
  cable,
  decal,
  dice,
  disc,
  fill,
  mapped,
  matt,
  painted,
  puff,
  put,
  slab,
  write,
} from "./shapes.ts";

const ball = (r: number, material: THREE.Material) =>
  new THREE.Mesh(new THREE.SphereGeometry(r, 22, 16), material);

/** A cylinder between two points. */
function limb(
  parent: THREE.Object3D,
  from: [number, number, number],
  to: [number, number, number],
  r0: number,
  r1: number,
  material: THREE.Material,
): void {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const along = b.clone().sub(a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, along.length(), 16), material);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize());
  mesh.position.copy(a.add(b).multiplyScalar(0.5));
  parent.add(mesh);
}

/** The Millennium Falcon, nose towards the camera. */
export function falcon({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const hull = matt(0xc4c2ba, 0.7);
  const dark = matt(0x5a5a5a, 0.7);
  const r = w * 0.46;
  const back = -d / 2 + r;
  const plates = painted(1024, 1024, (c, cw, ch) => {
    const roll = dice(77);
    fill(c, "#c4c2ba", 0, 0, cw, ch);
    c.strokeStyle = "rgba(60, 60, 60, 0.55)";
    c.lineWidth = 2;
    for (let i = 0; i < 190; i++) {
      const [x, y, pw, ph] = [roll() * cw, roll() * ch, 18 + roll() * 90, 14 + roll() * 60];
      const g = 150 + Math.floor(roll() * 60);
      c.globalAlpha = 0.4;
      fill(c, roll() < 0.05 ? "#8a3a2a" : `rgb(${g}, ${g}, ${g - 6})`, x, y, pw, ph);
      c.globalAlpha = 1;
      c.strokeRect(x, y, pw, ph);
    }
    for (let i = 0; i < 24; i++) {
      c.beginPath();
      c.moveTo(cw / 2, ch / 2);
      c.lineTo(cw / 2 + Math.cos(i * 0.262) * cw, ch / 2 + Math.sin(i * 0.262) * ch);
      c.stroke();
    }
    // Six round vents towards the stern.
    c.fillStyle = "#3c3c3c";
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.arc(cw * (0.35 + (i % 3) * 0.15), ch * (0.17 + (i > 2 ? 0.11 : 0)), 38, 0, 7);
      c.fill();
    }
  });
  const skin = mapped(plates, 0.7);
  const upper = new THREE.CylinderGeometry(r * 0.34, r, h * 0.3, 44);
  const lower = new THREE.CylinderGeometry(r, r * 0.4, h * 0.26, 44);
  put(group, new THREE.Mesh(upper, skin), 0, h * 0.14, back);
  put(group, disc(r, h * 0.12, dark), 0, -h * 0.07, back);
  put(group, new THREE.Mesh(lower, hull), 0, -h * 0.26, back);

  // The two prongs at the front.
  for (const s of [-1, 1]) {
    const shape = new THREE.Shape();
    shape.moveTo(s * 0.25, 0).lineTo(s * r * 0.72, 0);
    shape.lineTo(s * r * 0.36, d - r * 1.72).lineTo(s * 0.25, d - r * 1.72);
    const prong = new THREE.ExtrudeGeometry(shape, {
      depth: h * 0.26,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      bevelOffset: -0.05,
    });
    prong.rotateX(Math.PI / 2);
    put(group, new THREE.Mesh(prong, hull), 0, h * 0.06, back + r * 0.72);
    put(group, block(r * 0.26, h * 0.1, 0.9, dark, 0.03), s * r * 0.36, h * 0.07, back + r * 1.25);
    // The docking rings at the sides.
    put(group, disc(h * 0.2, w * 0.08, hull), s * r, -h * 0.05, back).rotation.z = Math.PI / 2;
  }
  put(group, block(0.5, h * 0.2, d - r * 1.35, dark, 0.04), 0, -h * 0.07, back + r * 0.85);

  // The cockpit, out on the right-hand side.
  limb(group, [r * 0.62, 0, back + r * 0.45], [r * 0.98, 0, back + r * 0.95], 0.26, 0.26, hull);
  limb(group, [r * 0.98, 0, back + r * 0.9], [r * 0.98, 0, back + r * 1.3], 0.3, 0.27, hull);
  limb(
    group,
    [r * 0.98, 0, back + r * 1.3],
    [r * 0.98, 0, back + r * 1.52],
    0.27,
    0.13,
    matt(0x20262c, 0.15),
  );
  // The dish, the gun turret and the engines.
  // The dish is shallow, with a darker face, a rim and a post, so that it does not look like a ball.
  const dish = put(group, new THREE.Group(), -r * 0.42, h * 0.45, back + r * 0.5);
  dish.rotation.x = 0.7;
  const bowl = new THREE.LatheGeometry(
    [0, 0.15, 0.3, 0.45, 0.58].map((out) => new THREE.Vector2(out, out * out * 0.6)),
    28,
  );
  const face = matt(0x77766f, 0.7);
  face.side = THREE.DoubleSide;
  put(dish, new THREE.Mesh(bowl, face));
  for (const [ring, up] of [
    [0.58, 0.2],
    [0.33, 0.075],
  ]) {
    const rim = new THREE.TorusGeometry(ring, ring > 0.5 ? 0.04 : 0.015, 8, 32);
    put(dish, new THREE.Mesh(rim, hull), 0, up, 0).rotation.x = Math.PI / 2;
  }
  put(dish, disc(0.035, 0.34, dark), 0, 0.17, 0);
  put(dish, ball(0.07, dark), 0, 0.35, 0);
  put(group, disc(0.07, h * 0.24, dark), -r * 0.42, h * 0.3, back + r * 0.5);
  put(group, disc(r * 0.17, h * 0.12, dark, r * 0.12), 0, h * 0.33, back);
  for (const s of [-1, 1])
    limb(group, [s * 0.09, h * 0.4, back], [s * 0.09, h * 0.46, back + 0.6], 0.03, 0.025, dark);
  const engine = new THREE.CylinderGeometry(
    r * 1.01,
    r * 1.01,
    h * 0.1,
    40,
    1,
    true,
    Math.PI * 0.68,
    Math.PI * 0.64,
  );
  const glow = new THREE.MeshBasicMaterial({ color: rgb(0x9fd0ff) });
  put(group, new THREE.Mesh(engine, glow), 0, -h * 0.07, back);
  // Landing legs.
  for (const [x, z] of [
    [-0.5, 0.5],
    [0.5, 0.5],
    [0, -0.55],
  ]) {
    put(group, disc(0.08, h * 0.2, dark), x * r, -h * 0.4, back + z * r);
    put(group, block(0.42, 0.06, 0.55, dark, 0.02), x * r, -h / 2 + 0.03, back + z * r);
  }
  return group;
}

/** The barrel-shaped droid, R2-D2, as a small figure. */
export function droid({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const white = matt(0xe4e4e0, 0.45);
  const blue = matt(0x2850a8, 0.4);
  const silver = matt(0xb4b8bc, 0.25);
  const r = w * 0.33;
  put(group, disc(r, h * 0.48, white), 0, -h * 0.02, 0);
  put(group, disc(r * 0.8, h * 0.06, silver, r), 0, -h * 0.29, 0);
  const dome = new THREE.SphereGeometry(r, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  put(group, new THREE.Mesh(dome, silver), 0, h * 0.24, 0);
  put(group, disc(r * 1.015, h * 0.025, blue), 0, h * 0.235, 0);
  // Its eye, lights and panels.
  put(group, block(r * 0.6, r * 0.5, r * 0.3, blue, 0.03), 0, h * 0.36, r * 0.72);
  put(group, ball(r * 0.17, matt(0x08080a, 0.1)), 0, h * 0.365, r * 0.88);
  put(group, ball(r * 0.09, matt(0xd02a20, 0.2)), r * 0.42, h * 0.3, r * 0.86);
  for (const [x, y, pw, ph] of [
    [0, 0.13, 0.9, 0.07],
    [0, 0.05, 0.9, 0.07],
    [-0.28, -0.1, 0.34, 0.14],
    [0.28, -0.1, 0.34, 0.14],
  ]) {
    put(group, block(pw * r, ph * h, 0.06, blue, 0.02), x * r, y * h, r * 0.965);
  }
  for (const s of [-1, 1]) {
    put(group, block(w * 0.13, h * 0.2, d * 0.36, white, 0.05), s * w * 0.42, h * 0.13, 0);
    put(group, block(w * 0.11, h * 0.42, d * 0.2, white, 0.04), s * w * 0.42, -h * 0.13, 0);
    put(group, block(w * 0.05, h * 0.26, d * 0.1, blue, 0.02), s * w * 0.47, -h * 0.12, 0);
    put(group, block(w * 0.16, h * 0.14, d * 0.66, white, 0.05), s * w * 0.42, -h * 0.43, d * 0.02);
  }
  return group;
}

/** An Action Man, on guard: green jersey, beret and scar. */
export function soldier({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const skin = matt(0xc98f68, 0.55);
  const jersey = matt(0x4c5a34, 0.95);
  const cloth = matt(0x5e5a3a, 0.95);
  const boot = matt(0x16130f, 0.4);
  const web = matt(0xa89a6a, 0.85);
  const y = (part: number) => part * h - h / 2;
  const x = w / 2.4;
  for (const s of [-1, 1]) {
    put(group, block(0.5 * x, h * 0.045, d * 0.72, boot, 0.09), s * 0.45 * x, y(0.023), d * 0.1);
    limb(group, [s * 0.45 * x, y(0.02), 0], [s * 0.43 * x, y(0.14), 0], 0.21, 0.24, boot);
    limb(group, [s * 0.43 * x, y(0.13), 0], [s * 0.38 * x, y(0.29), 0.04], 0.27, 0.27, cloth);
    limb(group, [s * 0.38 * x, y(0.28), 0.04], [s * 0.27 * x, y(0.5), 0], 0.28, 0.36, cloth);
    put(group, block(0.18, h * 0.05, 0.34, cloth, 0.05), s * 0.62 * x, y(0.39), 0);
    put(group, ball(0.26, jersey), s * 0.72 * x, y(0.785), 0);
  }
  // Body, belt and collar.
  put(group, puff(1.35 * x, h * 0.15, d * 0.42, 3.5, cloth), 0, y(0.5), 0);
  put(group, puff(1.6 * x, h * 0.3, d * 0.46, 3.2, jersey), 0, y(0.675), 0);
  put(group, disc(0.55 * x, 0.2, web), 0, y(0.545), 0).scale.z = 0.72;
  put(group, block(0.26, 0.24, 0.08, matt(0xb8a468, 0.3), 0.03), 0, y(0.545), d * 0.24);
  for (const s of [-1, 1]) {
    put(group, block(0.36, 0.36, 0.2, web, 0.05), s * 0.42 * x, y(0.53), d * 0.22);
    const strap = [
      [0.36, 0.55, 0.205],
      [0.38, 0.62, 0.24],
      [0.4, 0.72, 0.238],
      [0.42, 0.8, 0.18],
    ].map(([across, up, out]): [number, number, number] => [s * across * x, y(up), out * d]);
    strap.slice(1).forEach((to, i) => limb(group, strap[i], to, 0.06, 0.06, web));
    put(group, block(0.4, 0.09, 0.3, web, 0.03), s * 0.6 * x, y(0.825), 0);
  }
  limb(group, [0, y(0.8), 0], [0, y(0.87), 0], 0.2, 0.18, skin);

  // One arm hangs, and the other is raised in the famous grip.
  limb(group, [-0.76 * x, y(0.78), 0], [-0.98 * x, y(0.62), 0.02], 0.22, 0.2, jersey);
  limb(group, [-0.98 * x, y(0.62), 0.02], [-0.94 * x, y(0.5), 0.2], 0.2, 0.15, jersey);
  put(group, puff(0.26, 0.4, 0.3, 3, skin), -0.93 * x, y(0.465), 0.24);
  limb(group, [0.76 * x, y(0.78), 0], [0.98 * x, y(0.63), 0.1], 0.22, 0.2, jersey);
  limb(group, [0.98 * x, y(0.63), 0.1], [0.8 * x, y(0.7), d * 0.42], 0.2, 0.15, jersey);
  put(group, puff(0.3, 0.34, 0.3, 3, skin), 0.77 * x, y(0.715), d * 0.47);

  // The head, with painted eyes, and the scar on the right cheek.
  const head = put(group, new THREE.Group(), 0, y(0.905), 0.02);
  head.rotation.y = -0.18;
  put(head, puff(0.66, 0.92, 0.72, 2.5, skin));
  put(head, puff(0.42, 0.26, 0.4, 3, skin), 0, -0.32, 0.12);
  put(head, puff(0.13, 0.24, 0.16, 2.4, skin), 0, -0.03, 0.37);
  const hair = matt(0x3a2414, 1);
  put(head, puff(0.7, 0.62, 0.72, 2.6, hair), 0, 0.14, -0.07);
  const white = matt(0xf2f0ea, 0.3);
  for (const s of [-1, 1]) {
    put(head, puff(0.13, 0.075, 0.05, 2.4, white), s * 0.15, 0.06, 0.335);
    put(head, puff(0.055, 0.07, 0.04, 2.4, matt(0x2a4a7a, 0.2)), s * 0.15, 0.06, 0.358);
    put(head, block(0.16, 0.035, 0.05, hair, 0.01), s * 0.15, 0.14, 0.335);
    put(head, puff(0.09, 0.2, 0.14, 2.5, skin), s * 0.34, 0.02, 0);
  }
  put(head, block(0.2, 0.03, 0.04, matt(0x8a4a3a, 0.5), 0.01), 0, -0.21, 0.335);
  const scar = put(head, block(0.025, 0.17, 0.03, matt(0x8f4a3c, 0.5), 0.008), -0.2, -0.1, 0.3);
  scar.rotation.z = 0.25;
  const beret = matt(0x6a1f24, 0.95);
  put(head, puff(0.98, 0.26, 0.92, 2.6, beret), 0.09, 0.42, -0.02).rotation.z = -0.2;
  put(head, disc(0.36, 0.08, matt(0x1a1412)), 0, 0.31, -0.01);
  put(head, block(0.12, 0.14, 0.04, matt(0xd8c070, 0.25), 0.02), -0.16, 0.42, 0.4);
  return group;
}

/** An Etch A Sketch, with somebody's drawing of the room's computer on it. */
export function sketch({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  put(group, slab(w, d, h, 0.45, matt(0xc4201e, 0.35), 0.14), 0, -h / 2, 0);
  const face = decal(w - 0.3, d - 0.3, 150, (c, cw, ch) => {
    write(c, "MAGIC", cw * 0.17, ch * 0.075, 30, "#e8c25a", "center", "italic bold");
    write(c, "ETCH A SKETCH", cw * 0.5, ch * 0.075, 44, "#e8c25a", "center", "italic bold");
    write(c, "SCREEN", cw * 0.84, ch * 0.075, 30, "#e8c25a", "center", "italic bold");
    c.fillStyle = "#a9aba4";
    c.beginPath();
    c.roundRect(cw * 0.09, ch * 0.15, cw * 0.82, ch * 0.62, 22);
    c.fill();
    c.strokeStyle = "rgba(40, 10, 8, 0.8)";
    c.lineWidth = 6;
    c.stroke();
    // One line, never lifted, and mostly level or upright.
    c.strokeStyle = "#4a4c48";
    c.lineWidth = 4;
    c.beginPath();
    const points = [
      [0.13, 0.72],
      [0.3, 0.72],
      [0.3, 0.6],
      [0.26, 0.6],
      [0.26, 0.24],
      [0.66, 0.24],
      [0.66, 0.6],
      [0.3, 0.6],
      [0.3, 0.55],
      [0.31, 0.55],
      [0.31, 0.29],
      [0.56, 0.29],
      [0.56, 0.55],
      [0.31, 0.55],
      [0.31, 0.45],
      [0.36, 0.45],
      [0.36, 0.39],
      [0.4, 0.39],
      [0.4, 0.45],
      [0.45, 0.45],
      [0.45, 0.35],
      [0.49, 0.35],
      [0.49, 0.45],
      [0.56, 0.45],
      [0.6, 0.45],
      [0.6, 0.33],
      [0.63, 0.33],
      [0.63, 0.41],
      [0.6, 0.41],
      [0.6, 0.6],
      [0.62, 0.6],
      [0.62, 0.72],
      [0.74, 0.72],
      [0.8, 0.62],
      [0.86, 0.72],
      [0.88, 0.72],
    ];
    points.forEach(([x, y], i) => (i ? c.lineTo(x * cw, y * ch) : c.moveTo(x * cw, y * ch)));
    c.stroke();
    write(c, "HORIZONTAL", cw * 0.24, ch * 0.955, 17, "#e8c25a", "center");
    write(c, "VERTICAL", cw * 0.76, ch * 0.955, 17, "#e8c25a", "center");
  });
  put(group, face, 0, h / 2 + 0.005, 0);
  const white = matt(0xeeece4, 0.35);
  for (const s of [-1, 1]) {
    const at = put(group, new THREE.Group(), s * w * 0.385, h / 2, d * 0.375);
    put(at, disc(0.4, 0.22, white, 0.36), 0, 0.11, 0);
    for (let i = 0; i < 18; i++) {
      const ridge = block(0.04, 0.18, 0.05, white, 0.01);
      put(at, ridge, Math.cos(i * 0.349) * 0.385, 0.1, Math.sin(i * 0.349) * 0.385);
    }
  }
  return group;
}

/** A Rubik's Cube, a few turns from solved. */
export function cube({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const roll = dice(1980);
  const colors = [0xc41e2a, 0x1f8a45, 0x1f4fb0, 0xe87a1c, 0xf0d02a, 0xf0f0ec];
  const stickers = colors.map((c) => matt(c, 0.3));
  const black = matt(0x101010, 0.35);
  const unit = w / 3;
  for (const [i, j, k] of Array.from({ length: 27 }, (_, n) => [
    n % 3,
    Math.floor(n / 3) % 3,
    Math.floor(n / 9),
  ])) {
    const at = [(i - 1) * unit, (j - 1) * (h / 3), (k - 1) * (d / 3)] as const;
    put(group, block(unit * 0.97, unit * 0.97, unit * 0.97, black, 0.05), ...at);
    const sticker = (side: number) => stickers[roll() < 0.5 ? side : Math.floor(roll() * 6)];
    const s = unit * 0.8;
    const out = unit * 0.49;
    if (j === 2) put(group, block(s, 0.02, s, sticker(4), 0.008), at[0], at[1] + out, at[2]);
    if (k === 2) put(group, block(s, s, 0.02, sticker(0), 0.008), at[0], at[1], at[2] + out);
    if (i === 2) put(group, block(0.02, s, s, sticker(2), 0.008), at[0] + out, at[1], at[2]);
    if (i === 0) put(group, block(0.02, s, s, sticker(1), 0.008), at[0] - out, at[1], at[2]);
    if (k === 0) put(group, block(s, s, 0.02, sticker(3), 0.008), at[0], at[1], at[2] - out);
  }
  return group;
}

/** A personal stereo, with headphones that have orange pads. */
export function stereo({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const blue = matt(0x2f4f8a, 0.3);
  const silver = matt(0xb9bcc0, 0.25);
  const pads = matt(0xe07a28, 1);
  put(group, block(w, h * 0.8, d, blue, 0.1), 0, -h * 0.1, 0);
  put(group, block(w * 0.98, h * 0.12, d * 0.3, silver, 0.03), 0, h * 0.3, -d * 0.33);
  const lid = decal(w * 0.9, d * 0.6, 140, (c, cw, ch) => {
    fill(c, "#1c2740", cw * 0.1, ch * 0.14, cw * 0.62, ch * 0.6);
    fill(c, "#dcd6c2", cw * 0.16, ch * 0.24, cw * 0.5, ch * 0.4);
    write(c, "TOP 40", cw * 0.41, ch * 0.45, 26, "#7a2a2a", "center");
    write(c, "STEREO", cw * 0.86, ch * 0.45, 20, "#d8dce4", "center");
  });
  put(group, lid, 0, h * 0.305, d * 0.14);
  for (let i = 0; i < 4; i++) {
    put(group, block(0.3, 0.12, 0.1, silver, 0.03), -w * 0.3 + i * 0.4, 0, d / 2 + 0.03);
  }
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.05, 8, 36, Math.PI * 1.1), silver);
  const floor = -h / 2;
  put(group, band, w * 0.5 + 1.5, floor + 0.12, 0).rotation.set(-Math.PI / 2, 0, -0.16);
  for (const s of [-1, 1]) {
    put(group, disc(0.42, 0.24, pads), w * 0.5 + 1.5 + s * 1.12, floor + 0.14, 0.25);
    put(group, disc(0.25, 0.07, matt(0x1a1a1c)), w * 0.5 + 1.5 + s * 1.12, floor + 0.29, 0.25);
  }
  const lead: [number, number, number][] = [
    [w / 2, 0, -0.3],
    [w / 2 + 0.1, floor + 0.06, 0.8],
    [w / 2 + 0.55, floor + 0.05, 1.3],
    [w / 2 + 0.4, floor + 0.08, 0.6],
  ];
  group.add(cable(lead, 0.035));
  return group;
}
