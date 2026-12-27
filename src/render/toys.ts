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
  wedge,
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

/** One level of a solid: its height, half its width and depth, and how far its middle is moved. */
type Level = [y: number, w: number, d: number, z?: number, x?: number];

/** A smooth solid through levels, from the lowest. More than 2 makes them squarer than ovals. */
function loft(levels: Level[], material: THREE.Material, power = 2.3): THREE.Mesh {
  const line = levels.map(([y]) => new THREE.Vector2(1, y));
  const geometry = new THREE.LatheGeometry(line, 28);
  const at = geometry.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const [, w, d, z = 0, x = 0] = levels[i % levels.length];
    const [ax, az] = [-at.getX(i), -at.getZ(i)];
    const size = (Math.abs(ax) ** power + Math.abs(az) ** power) ** (1 / power);
    at.setX(i, x + (ax / size) * w);
    at.setZ(i, z + (az / size) * d);
  }
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

/** The Millennium Falcon, nose towards the camera, so that its right-hand side is at the left. */
export function falcon({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const hull = matt(0xbdbbb2, 0.7);
  const dark = matt(0x4c4c4c, 0.7);
  const r = w * 0.46;
  const back = -d / 2 + r;
  // One picture of the whole ship from above, a hundred and sixty dots to the unit.
  const scale = 160;
  const plates = painted(w * scale, d * scale, (c, cw, ch) => {
    const roll = dice(77);
    fill(c, "#bdbbb2", 0, 0, cw, ch);
    const [cx, cy, R] = [cw / 2, r * scale, r * scale];
    c.lineWidth = 2;
    // The saucer's plates lie in rings, and are cut by lines from the middle.
    for (let ring = 0; ring < 5; ring++) {
      const [near, far] = [0.3 + ring * 0.14, 0.44 + ring * 0.14];
      const count = 14 + ring * 5;
      for (let i = 0; i < count; i++) {
        const [a, b] = [(i / count) * Math.PI * 2, ((i + 1) / count) * Math.PI * 2];
        const chance = roll();
        const g = 165 + Math.floor(roll() * 38);
        const plain = `rgb(${g},${g},${g - 8})`;
        c.fillStyle = chance < 0.05 ? "#8f4a38" : chance < 0.1 ? "#a3966c" : plain;
        c.strokeStyle = "rgba(50, 50, 50, 0.45)";
        c.beginPath();
        c.arc(cx, cy, R * near, a, b);
        c.arc(cx, cy, R * far, b, a, true);
        c.closePath();
        c.fill();
        c.stroke();
      }
    }
    // The prongs, with plates across them and a round pit in each.
    for (let y = cy + R * 0.7; y < ch; y += 34) {
      for (let x = 0; x < cw; x += 62) {
        const g = 170 + Math.floor(roll() * 32);
        fill(c, `rgb(${g},${g},${g - 8})`, x, y, 60, 32);
      }
    }
    const pit = (x: number, y: number, size: number) => {
      c.fillStyle = "#33332f";
      c.beginPath();
      c.arc(x, y, size, 0, 7);
      c.fill();
      c.strokeStyle = "#8d8b83";
      c.lineWidth = 5;
      c.stroke();
      c.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        const reach = Math.sqrt(size * size - (i * size * 0.3) ** 2) * 0.85;
        c.beginPath();
        c.moveTo(x - reach, y + i * size * 0.3);
        c.lineTo(x + reach, y + i * size * 0.3);
        c.stroke();
      }
    };
    for (const s of [-1, 1]) pit(cx + s * R * 0.33, cy + R * 1.2, R * 0.09);
    // Six round vents towards the stern.
    for (const x of [-0.31, 0, 0.31]) {
      pit(cx + x * R, cy - R * (x ? 0.68 : 0.76), R * 0.12);
      pit(cx + x * R, cy - R * (x ? 0.38 : 0.47), R * 0.12);
    }
  });
  const skin = mapped(plates, 0.7);
  /** Lays the picture on a part from above, wherever the part is. */
  const plated = (geometry: THREE.BufferGeometry, z: number) => {
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      uv.setXY(i, position.getX(i) / w + 0.5, 0.5 - (position.getZ(i) + z) / d);
    }
    return new THREE.Mesh(geometry, skin);
  };
  const upper = new THREE.CylinderGeometry(r * 0.3, r, h * 0.3, 44);
  const lower = new THREE.CylinderGeometry(r, r * 0.4, h * 0.26, 44);
  put(group, plated(upper, back), 0, h * 0.14, back);
  put(group, disc(r * 0.98, h * 0.12, dark), 0, -h * 0.07, back);
  put(group, new THREE.Mesh(lower, hull), 0, -h * 0.26, back);

  // The two prongs at the front, in two layers with a dark gap between.
  for (const s of [-1, 1]) {
    for (const [top, inset, deep, material] of [
      [0.06, 0, 0.1, skin],
      [-0.03, 0.06, 0.1, dark],
      [-0.1, 0, 0.12, hull],
    ] as const) {
      const [inner, tip] = [0.25 + inset, d - r * 1.72 - inset];
      const shape = new THREE.Shape();
      shape.moveTo(s * inner, 0).lineTo(s * (r * 0.74 - inset), 0);
      shape.lineTo(s * (r * 0.42 - inset), tip - 0.16).lineTo(s * (r * 0.37 - inset), tip);
      shape.lineTo(s * inner, tip);
      const prong = new THREE.ExtrudeGeometry(shape, {
        depth: h * deep,
        bevelSize: 0.03,
        bevelThickness: 0.03,
        bevelOffset: -0.03,
      });
      prong.rotateX(Math.PI / 2);
      const z = back + r * 0.72;
      const mesh = material === skin ? plated(prong, z) : new THREE.Mesh(prong, material);
      put(group, mesh, 0, h * top, z);
    }
    // The docking rings at the sides.
    put(group, disc(h * 0.2, w * 0.07, hull), s * r, -h * 0.03, back).rotation.z = Math.PI / 2;
    const port = put(group, disc(h * 0.13, 0.03, dark), s * (r + w * 0.037), -h * 0.03, back);
    port.rotation.z = Math.PI / 2;
  }
  put(group, block(0.5, h * 0.2, d - r * 1.35, dark, 0.04), 0, -h * 0.07, back + r * 0.85);

  // Raised passages run down from the middle to the prongs and to both sides.
  const fall = Math.atan2(h * 0.3, r * 0.7);
  for (const [turn, wide, reach] of [
    [0, 0.56, 1.02],
    [Math.PI / 2, 0.42, 0.96],
    [-Math.PI / 2, 0.42, 0.96],
  ]) {
    const passage = put(group, new THREE.Group(), 0, 0, back);
    passage.rotation.y = turn;
    const [near, far] = [r * 0.22, r * reach];
    const middle = (near + far) / 2;
    const y = h * 0.29 - (middle - r * 0.3) * Math.tan(fall);
    const roof = put(passage, block(wide, 0.13, far - near, hull, 0.03), 0, y, middle);
    roof.rotation.x = fall;
    for (let i = 0; i < 4; i++) {
      put(roof, block(wide * 0.72, 0.02, 0.05, dark, 0.005), 0, 0.07, (i - 1) * 0.32);
    }
  }

  // The cockpit, out on the ship's right-hand side, with a framed window.
  const pod = -r * 0.95;
  const nose = back + r * 1.02;
  limb(group, [-r * 0.6, 0, back + r * 0.2], [pod, 0, back + r * 0.68], 0.3, 0.3, hull);
  limb(group, [pod, 0, back + r * 0.6], [pod, 0, nose], 0.3, 0.33, hull);
  limb(group, [pod, 0, nose], [pod, 0, nose + 0.42], 0.31, 0.14, matt(0x20262c, 0.15));
  for (let i = 0; i < 8; i++) {
    const [x, y] = [Math.cos(i * 0.785), Math.sin(i * 0.785)];
    const from: [number, number, number] = [pod + x * 0.32, y * 0.32, nose];
    limb(group, from, [pod + x * 0.15, y * 0.15, nose + 0.42], 0.022, 0.018, hull);
  }
  const frame = new THREE.TorusGeometry(0.14, 0.025, 8, 20);
  put(group, new THREE.Mesh(frame, hull), pod, 0, nose + 0.42);

  // The dish is shallow, with a darker face, a rim and a post, or it would look like a ball.
  const dish = put(group, new THREE.Group(), r * 0.5, h * 0.4, back + r * 0.52);
  dish.rotation.x = 0.9;
  const bowl = new THREE.LatheGeometry(
    [0, 0.12, 0.24, 0.36, 0.46].map((out) => new THREE.Vector2(out, out * out * 0.6)),
    28,
  );
  const face = matt(0x8b8a82, 0.7);
  face.side = THREE.DoubleSide;
  put(dish, new THREE.Mesh(bowl, face));
  const rim = new THREE.TorusGeometry(0.46, 0.03, 8, 32);
  put(dish, new THREE.Mesh(rim, hull), 0, 0.127, 0).rotation.x = Math.PI / 2;
  put(dish, disc(0.025, 0.26, dark), 0, 0.13, 0);
  put(dish, ball(0.05, dark), 0, 0.27, 0);
  put(group, disc(0.07, h * 0.3, dark), r * 0.5, h * 0.24, back + r * 0.5);

  // The gun turret, the engines and the landing legs.
  put(group, disc(r * 0.24, h * 0.06, hull, r * 0.2), 0, h * 0.32, back);
  put(group, disc(r * 0.15, h * 0.07, dark, r * 0.1), 0, h * 0.37, back);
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
  const blue = matt(0x2448a0, 0.4);
  const silver = matt(0xb4b8bc, 0.25);
  const [ink, line] = ["#2448a0", "#9a9c9c"];
  const r = w * 0.32;
  // The body's panels. The front is the middle of the picture.
  const panels = painted(1024, 366, (c, cw, ch) => {
    fill(c, "#e4e4e0", 0, 0, cw, ch);
    const front = cw / 2;
    const outline = (x: number, y: number, pw: number, ph: number) => {
      c.strokeStyle = line;
      c.lineWidth = 3;
      c.strokeRect(front + x, y, pw, ph);
    };
    fill(c, line, 0, 20, cw, 3);
    // Two slots for arms, which are wider at their ends.
    for (const y of [38, 76]) {
      fill(c, ink, front - 92, y + 5, 150, 16);
      fill(c, ink, front - 92, y, 44, 26);
      fill(c, ink, front + 14, y, 44, 26);
    }
    outline(-104, 118, 78, 150);
    fill(c, ink, front - 96, 126, 62, 134);
    for (const y of [160, 224]) {
      c.fillStyle = "#c4c8cc";
      c.beginPath();
      c.arc(front - 65, y, 25, 0, 7);
      c.fill();
      for (let i = -1; i < 2; i++) fill(c, "#54585c", front - 85, y + i * 13 - 2, 40, 5);
    }
    outline(-10, 118, 92, 150);
    c.fillStyle = "#8e9296";
    c.beginPath();
    c.arc(front + 36, 150, 13, 0, 7);
    c.fill();
    outline(98, 40, 60, 228);
    outline(-104, 284, 78, 62);
    fill(c, "#8e9296", front - 94, 293, 58, 44);
    c.fillStyle = ink;
    c.beginPath();
    c.arc(front + 50, 316, 28, 0, 7);
    c.fill();
    // The back and the sides are plainer.
    for (const x of [-470, -380, -290, 200, 290, 380]) outline(x, 48, 76, 270);
    for (const x of [-450, 400]) fill(c, ink, front + x, 70, 36, 90);
  });
  put(group, disc(r, h * 0.48, mapped(panels, 0.45)), 0, -h * 0.02, 0).rotation.y = Math.PI;
  put(group, disc(r * 0.72, h * 0.07, silver, r), 0, -h * 0.295, 0);
  // The dome, whose front is a quarter of the way across the picture.
  const top = painted(1024, 256, (c, cw, ch) => {
    fill(c, "#b4b8bc", 0, 0, cw, ch);
    for (let i = 0; i < 16; i++) fill(c, ink, i * 64 + 6, 178, 52, 44);
    for (let i = 0; i < 8; i++) fill(c, ink, i * 128 + 14, 84, 100, 74);
    fill(c, ink, 0, 26, cw, 34);
    fill(c, "#6e7276", 0, 238, cw, 5);
  });
  const dome = new THREE.SphereGeometry(r, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  put(group, new THREE.Mesh(dome, mapped(top, 0.3)), 0, h * 0.235, 0);
  put(group, disc(r * 1.01, h * 0.015, silver), 0, h * 0.226, 0);
  // Its eye, its light and its projector.
  put(group, block(r * 0.5, r * 0.42, r * 0.4, blue, 0.03), 0, h * 0.37, r * 0.66);
  put(group, ball(r * 0.15, matt(0x08080a, 0.1)), 0, h * 0.372, r * 0.86);
  put(group, ball(r * 0.09, matt(0xd02a20, 0.2)), -r * 0.12, h * 0.285, r * 0.94);
  put(group, ball(r * 0.14, silver), r * 0.36, h * 0.29, r * 0.85);
  put(group, ball(r * 0.07, matt(0x08080a, 0.1)), r * 0.4, h * 0.29, r * 0.96);

  // Each leg hangs from a round shoulder, and has a foot that widens to the floor.
  const [round, thin] = [d * 0.23, d * 0.12];
  const arch = Array.from({ length: 9 }, (_, i): [number, number] => {
    const a = (i / 8) * Math.PI;
    return [Math.cos(a) * round, h * 0.13 + Math.sin(a) * round];
  });
  const leg: [number, number][] = [
    ...arch,
    [-round, h * 0.03],
    [-thin, -h * 0.03],
    [-thin, -h * 0.3],
    [-thin * 1.5, -h * 0.37],
    [thin * 1.5, -h * 0.37],
    [thin, -h * 0.3],
    [thin, -h * 0.03],
    [round, h * 0.03],
  ];
  const foot: [number, number][] = [
    [-d * 0.34, -h * 0.5],
    [-d * 0.34, -h * 0.47],
    [-d * 0.17, -h * 0.35],
    [d * 0.17, -h * 0.35],
    [d * 0.34, -h * 0.47],
    [d * 0.34, -h * 0.5],
  ];
  for (const s of [-1, 1]) {
    const x = s * w * 0.4;
    put(group, wedge(w * 0.1, leg, white, 0.02), x, 0, 0);
    put(group, wedge(w * 0.18, foot, white, 0.02), x, 0, 0);
    const hub = put(group, disc(d * 0.1, 0.03, blue), s * w * 0.452, h * 0.13, 0);
    hub.rotation.z = Math.PI / 2;
    put(group, block(0.03, h * 0.22, d * 0.12, blue, 0.01), s * w * 0.452, -h * 0.14, 0);
    put(group, block(0.03, h * 0.06, d * 0.2, silver, 0.01), s * w * 0.452, -h * 0.32, 0);
  }
  return group;
}

/** An Action Man, dressed as the Soldier: jersey, camouflage trousers, black beret and scar. */
export function soldier({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  const skin = matt(0xcb8f66, 0.5);
  const jersey = matt(0x5a5733, 0.95);
  const patches = painted(256, 256, (c, cw, ch) => {
    const roll = dice(34);
    fill(c, "#aaa266", 0, 0, cw, ch);
    for (const color of ["#2f6044", "#74402a", "#22241c"]) {
      c.fillStyle = color;
      for (let i = 0; i < 26; i++) {
        const [px, py, turn] = [roll() * cw, roll() * ch, roll() * 3];
        for (const [dx, dy] of [
          [0, 0],
          [9, 6],
        ]) {
          c.beginPath();
          c.ellipse(px + dx, py + dy, 8 + roll() * 9, 4 + roll() * 4, turn, 0, 7);
          c.fill();
        }
      }
    }
  });
  const cloth = mapped(patches, 0.95);
  const boot = matt(0x121214, 0.35);
  const y = (part: number) => part * h - h / 2;
  const x = w / 2.4;
  /** A solid whose heights are given as parts of the figure's height. */
  const body = (levels: Level[], material: THREE.Material, power?: number) =>
    put(group, loft(levels.map(([part, ...rest]) => [y(part), ...rest]), material, power));

  for (const s of [-1, 1]) {
    // Boots with round toes, and trousers that hang over them.
    const foot = s * 0.43 * x;
    put(group, block(0.42, 0.07, 0.94, boot, 0.03), foot, y(0) + 0.035, d * 0.13);
    put(group, puff(0.42, 0.42, 0.92, 2.8, boot), foot, y(0) + 0.24, d * 0.13);
    limb(group, [foot, y(0.03), -0.05], [foot, y(0.165), -0.03], 0.22, 0.25, boot);
    limb(group, [foot, y(0.14), -0.02], [s * 0.36 * x, y(0.285), 0.03], 0.27, 0.27, cloth);
    put(group, ball(0.275, cloth), s * 0.36 * x, y(0.285), 0.03);
    limb(group, [s * 0.36 * x, y(0.285), 0.03], [s * 0.27 * x, y(0.475), 0], 0.27, 0.33, cloth);
    put(group, block(0.09, h * 0.055, 0.32, cloth, 0.03), s * 0.62 * x, y(0.39), 0.02);
    // The shoulders, with a strap on each.
    put(group, puff(0.54, 0.56, 0.56, 2.2, jersey), s * 0.72 * x, y(0.745), 0);
    const strap = put(group, block(0.4, 0.04, 0.17, jersey, 0.015), s * 0.52 * x, y(0.79), 0);
    strap.rotation.z = s * -0.42;
  }
  body(
    [
      [0.435, 0.02, 0.02],
      [0.445, 0.4, 0.28],
      [0.49, 0.55, 0.36],
      [0.52, 0.52, 0.34],
    ],
    cloth,
  );
  // The jersey is widest at the chest, drawn in by the belt, and loose again below it.
  body(
    [
      [0.47, 0.5, 0.34],
      [0.475, 0.57, 0.39],
      [0.52, 0.58, 0.39],
      [0.575, 0.51, 0.35],
      [0.6, 0.52, 0.36],
      [0.65, 0.63, 0.41, 0.02],
      [0.705, 0.73, 0.45, 0.04],
      [0.75, 0.74, 0.41, 0.02],
      [0.785, 0.62, 0.32],
      [0.81, 0.33, 0.27],
      [0.815, 0.02, 0.02],
    ],
    jersey,
    2.5,
  );
  body(
    [
      [0.568, 0.5, 0.33],
      [0.569, 0.54, 0.38],
      [0.604, 0.55, 0.39],
      [0.605, 0.5, 0.33],
    ],
    matt(0x86704a, 0.9),
    2.5,
  );
  put(group, block(0.2, 0.18, 0.04, matt(0xc0a050, 0.25), 0.02), 0, y(0.587), 0.39);
  // The scarf at his neck, in two rolls.
  const scarf = matt(0x4b4c2a, 0.95);
  put(group, puff(0.74, 0.22, 0.66, 2.4, scarf), 0, y(0.808), 0.01);
  put(group, puff(0.62, 0.2, 0.58, 2.4, scarf), 0, y(0.826), 0);
  limb(group, [0, y(0.8), -0.04], [0, y(0.85), -0.04], 0.22, 0.21, skin);

  // One arm hangs, and the other is raised in the famous grip.
  for (const [s, elbow, wrist] of [
    [-1, [0.93, 0.615, 0], [0.92, 0.49, 0.2]],
    [1, [0.94, 0.62, 0.08], [0.78, 0.69, 0.62]],
  ] as const) {
    const joint: [number, number, number] = [s * elbow[0] * x, y(elbow[1]), elbow[2]];
    const end: [number, number, number] = [s * wrist[0] * x, y(wrist[1]), wrist[2]];
    limb(group, [s * 0.77 * x, y(0.745), 0], joint, 0.255, 0.22, jersey);
    put(group, ball(0.22, jersey), ...joint);
    limb(group, joint, end, 0.22, 0.17, jersey);
    // The hand is half closed: a palm, four curled fingers and a thumb.
    const hand = put(group, new THREE.Group(), ...end);
    hand.scale.setScalar(1.25);
    if (s > 0) hand.rotation.set(-2.2, 0, 0);
    put(hand, puff(0.17, 0.32, 0.26, 2.6, skin), 0, -0.16, 0.02);
    for (let i = 0; i < 4; i++) {
      const across = 0.11 - i * 0.065;
      limb(hand, [0, -0.28, across], [-s * 0.12, -0.34, across], 0.036, 0.034, skin);
      limb(hand, [-s * 0.12, -0.34, across], [-s * 0.17, -0.25, across], 0.034, 0.028, skin);
    }
    limb(hand, [-s * 0.03, -0.12, 0.13], [-s * 0.16, -0.2, 0.15], 0.042, 0.032, skin);
  }

  // The head, measured from the chin, with a square jaw.
  const head = put(group, new THREE.Group(), 0, y(0.82), 0.02);
  head.rotation.y = -0.18;
  put(
    head,
    loft(
      [
        [0, 0.02, 0.02, 0.14],
        [0.015, 0.17, 0.12, 0.15],
        [0.07, 0.25, 0.21, 0.12],
        [0.16, 0.31, 0.31, 0.045],
        [0.28, 0.35, 0.37, -0.005],
        [0.42, 0.375, 0.395, -0.02],
        [0.56, 0.38, 0.4, -0.03],
        [0.7, 0.38, 0.41, -0.03],
        [0.95, 0.3, 0.33, -0.05],
        [1.05, 0.02, 0.02, -0.05],
      ],
      skin,
      2.4,
    ),
  );
  put(
    head,
    loft(
      [
        [0.295, 0.02, 0.01, 0.36],
        [0.305, 0.07, 0.07, 0.365],
        [0.345, 0.075, 0.095, 0.36],
        [0.4, 0.05, 0.08, 0.355],
        [0.52, 0.036, 0.045, 0.35],
        [0.58, 0.03, 0.01, 0.35],
      ],
      skin,
      2,
    ),
  );
  const lips = matt(0xb0684e, 0.5);
  put(head, puff(0.23, 0.04, 0.07, 2.2, lips), 0, 0.212, 0.335);
  put(head, puff(0.19, 0.05, 0.08, 2.2, lips), 0, 0.172, 0.33);
  // Flocked hair, which comes down in front of the ears.
  const hair = matt(0x2c1a10, 1);
  const crop: Level[] = [
    [0.3, 0.02, 0.02, -0.2],
    [0.31, 0.3, 0.2, -0.22],
    [0.4, 0.395, 0.33, -0.12],
    [0.55, 0.405, 0.36, -0.09],
    [0.72, 0.405, 0.4, -0.05],
    [0.95, 0.35, 0.36, -0.05],
    [1.1, 0.02, 0.02, -0.05],
  ];
  put(head, loft(crop, hair, 2.4));
  const white = matt(0xf2f0ea, 0.3);
  for (const s of [-1, 1]) {
    put(head, puff(0.15, 0.08, 0.06, 2.2, white), s * 0.155, 0.505, 0.34);
    put(head, puff(0.072, 0.076, 0.05, 2.2, matt(0x2f62a8, 0.2)), s * 0.155, 0.505, 0.354);
    put(head, puff(0.032, 0.034, 0.03, 2.2, matt(0x08080a, 0.2)), s * 0.155, 0.505, 0.37);
    put(head, block(0.17, 0.014, 0.05, hair, 0.005), s * 0.155, 0.549, 0.352);
    const brow = put(head, block(0.18, 0.034, 0.05, hair, 0.012), s * 0.165, 0.612, 0.345);
    brow.rotation.set(0, s * 0.25, s * 0.1);
    put(head, puff(0.08, 0.2, 0.14, 2.5, skin), s * 0.41, 0.43, -0.07);
  }
  const scar = put(head, block(0.018, 0.16, 0.03, matt(0x9a5442, 0.5), 0.006), -0.245, 0.32, 0.28);
  scar.rotation.set(0, -0.6, 0.3);
  // The beret has a band, stands up over the badge, and hangs down on the other side.
  const beret = matt(0x161619, 0.6);
  const crown: Level[] = [
    [0.68, 0.38, 0.4, -0.02],
    [0.685, 0.43, 0.45, -0.02],
    [0.79, 0.44, 0.46, -0.02],
    [0.83, 0.5, 0.49, -0.03, -0.04],
    [0.93, 0.53, 0.5, -0.04, -0.05],
    [1.08, 0.47, 0.46, -0.05, -0.01],
    [1.24, 0.33, 0.35, -0.05, 0.05],
    [1.35, 0.16, 0.18, -0.05, 0.08],
    [1.385, 0.02, 0.02, -0.05, 0.09],
  ];
  put(head, loft(crown, beret, 2.2));
  const badge = put(head, puff(0.13, 0.19, 0.05, 2.2, matt(0xc8ccd0, 0.25)), 0.15, 0.89, 0.44);
  badge.rotation.set(-0.15, 0.25, 0);
  return group;
}

/** An Etch A Sketch, with somebody's drawing of the room's computer on it. */
export function sketch({ w, h, d }: Box): THREE.Object3D {
  const group = new THREE.Group();
  put(group, slab(w - 0.1, d - 0.1, 0.2, 0.3, matt(0x141416)), 0, -h / 2, 0);
  put(group, slab(w, d, h - 0.1, 0.34, matt(0xc4201e, 0.35), 0.12), 0, -h / 2 + 0.1, 0);
  const face = decal(w - 0.3, d - 0.3, 150, (c, cw, ch) => {
    write(c, "MAGIC", cw * 0.21, ch * 0.075, 26, "#e8c25a", "center", "italic bold");
    write(c, "ETCH A SKETCH", cw * 0.5, ch * 0.075, 44, "#e8c25a", "center", "italic bold");
    write(c, "SCREEN", cw * 0.79, ch * 0.075, 26, "#e8c25a", "center", "italic bold");
    c.fillStyle = "#a9aba4";
    c.beginPath();
    c.roundRect(cw * 0.13, ch * 0.14, cw * 0.74, ch * 0.63, 14);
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
    points.forEach(([px, y], i) => {
      const x = 0.5 + (px - 0.5) * 0.9;
      if (i) c.lineTo(x * cw, y * ch);
      else c.moveTo(x * cw, y * ch);
    });
    c.stroke();
    write(c, "HORIZONTAL", cw * 0.26, ch * 0.92, 17, "#e8c25a", "center");
    write(c, "VERTICAL", cw * 0.74, ch * 0.92, 17, "#e8c25a", "center");
  });
  put(group, face, 0, h / 2 + 0.005, 0);
  const white = matt(0xeeece4, 0.35);
  for (const s of [-1, 1]) {
    // A knob is a tapered stem on a wide flange, close to the corner.
    const at = put(group, new THREE.Group(), s * (w / 2 - 0.5), h / 2, d / 2 - 0.5);
    put(at, disc(0.33, 0.07, white, 0.31), 0, 0.035, 0);
    put(at, disc(0.23, 0.36, white, 0.185), 0, 0.23, 0);
    for (let i = 0; i < 16; i++) {
      const ridge = put(at, block(0.03, 0.3, 0.03, white, 0.008), 0, 0.2, 0);
      ridge.position.x = Math.cos(i * 0.393) * 0.21;
      ridge.position.z = Math.sin(i * 0.393) * 0.21;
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
