/** Things in the distance that cannot be touched, made from each machine's own kind of picture. */

import * as THREE from "three";
import type { Look } from "../machines.ts";
import { GLYPHS } from "../sim/levels/vic20.ts";
import type { Sim } from "../sim/sim.ts";
import type { MachineId } from "../sim/types.ts";
import { pixel } from "./font.ts";
import { boxMaterial, rgb } from "./material.ts";
import type { WorldUniforms } from "./material.ts";

interface Scenery {
  mesh: THREE.Object3D;
  update?: (time: number) => void;
}

interface Block {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: number;
}

const CUBE = new THREE.BoxGeometry(1, 1, 1);

/** A repeatable random sequence, so that a world looks the same on every visit. */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return state / 0x7fffffff;
  };
}

function blocks(list: Block[], shared: WorldUniforms): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(CUBE, boxMaterial(shared, "plain"), list.length);
  // The edge lines are for things that can be touched.
  (mesh.material as THREE.ShaderMaterial).uniforms.size.value.set(1000, 1000, 1000);
  // Beside the path, not in the way of it.
  (mesh.material as THREE.ShaderMaterial).uniforms.cutaway = { value: 0 };
  mesh.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  list.forEach((b, i) => {
    matrix.makeScale(b.w, b.h, b.d).setPosition(b.x, b.y, b.z);
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, rgb(b.color));
  });
  return mesh;
}

/** Text or a pattern as upright blocks, centred on x. */
function written(text: string, x: number, y: number, z: number, unit: number, color: number) {
  const out: Block[] = [];
  const width = (text.length * 6 - 1) * unit;
  [...text].forEach((char, i) => {
    for (let row = 0; row < 7; row++) {
      for (let column = 0; column < 5; column++) {
        if (!pixel(char, column, row)) continue;
        out.push({
          x: x - width / 2 + (i * 6 + column + 0.5) * unit,
          y: y + (6.5 - row) * unit,
          z,
          w: unit,
          h: unit,
          d: unit,
          color,
        });
      }
    }
  });
  return out;
}

export function scenery(id: MachineId, sim: Sim, look: Look, shared: WorldUniforms): Scenery[] {
  const next = random(id.length * 7919 + 3);
  const end = -sim.level.exit.z;
  const along = (count: number, make: (f: number, side: -1 | 1) => Block[]) =>
    Array.from({ length: count }, (_, i) =>
      make((i / count) * (end + 40) - 10, i % 2 ? 1 : -1),
    ).flat();

  switch (id) {
    case "mk6": {
      // The score, in the chip's blocks of three by five, standing beyond the field.
      const groups = [0, 1, 2, 3].map((n) =>
        blocks(written(String(n), 0, 9, -(end + 26), 2.4, look.colors.line), shared),
      );
      return groups.map((mesh, n) => ({
        mesh,
        update: () => {
          mesh.visible = sim.level.status(sim).endsWith(`SCORE ${n}`);
        },
      }));
    }
    case "zx81": {
      // The bottom of the screen in K mode, and the grey block graphics.
      const list = [
        ...written("0/0", -24, 1, -(end + 16), 1, 0x000000),
        ...along(70, (f, side) => {
          const h = 1 + Math.floor(next() * 5) * 1.5;
          return [
            {
              x: side * (27 + Math.floor(next() * 8) * 3),
              y: h / 2 - 4,
              z: -f,
              w: 3,
              h,
              d: 3,
              color: next() < 0.5 ? 0x000000 : 0x909090,
            },
          ];
        }),
      ];
      return [{ mesh: blocks(list, shared) }];
    }
    case "atom": {
      // Semigraphics cells, two wide and three high.
      const colors = [0x30d200, 0xc1e500, 0x4c3ab4, 0x9a3236];
      const list = along(90, (f, side) => {
        const color = colors[Math.floor(next() * 4)];
        const x = side * (16 + next() * 30);
        const y = -14 + next() * 26;
        return [0, 1, 2, 3, 4, 5]
          .filter(() => next() < 0.6)
          .map((i) => ({
            x: x + (i % 2) * 2,
            y: y + Math.floor(i / 2) * 1.6,
            z: -f,
            w: 1.95,
            h: 1.55,
            d: 1,
            color,
          }));
      });
      return [{ mesh: blocks(list, shared) }];
    }
    case "vic20": {
      // The cyan border, and giant characters floating in it.
      const suits = Object.values(GLYPHS);
      const colors = [0xb61f21, 0x1a34ff, 0xca5400, 0x44e237, 0xb43fff, 0x4df0ff];
      const list = along(46, (f, side) => {
        const glyph = suits[Math.floor(next() * suits.length)];
        const color = colors[Math.floor(next() * colors.length)];
        const x = side * (15 + next() * 26);
        const y = -8 + next() * 26;
        const out: Block[] = [];
        glyph.forEach((bits, row) => {
          for (let c = 0; c < 8; c++) {
            if (!((bits >> (7 - c)) & 1)) continue;
            out.push({ x: x + c * 0.7, y: y - row * 0.7, z: -f, w: 0.7, h: 0.7, d: 0.7, color });
          }
        });
        return out;
      });
      return [{ mesh: blocks(list, shared) }];
    }
    case "electron": {
      // The tape's bands of colour run along both sides.
      const colors = [0xff0000, 0x00ffff, 0xffff00, 0x0000ff];
      const list = along(120, (f, side) => [
        {
          x: side * 22,
          y: -7 + next() * 3,
          z: -f,
          w: 3 + next() * 9,
          h: 0.5 + next() * 9,
          d: 0.7,
          color: colors[Math.floor(next() * 4)],
        },
      ]);
      const mesh = blocks(list, shared);
      return [
        {
          mesh,
          update: () => {
            mesh.visible = !sim.level.mono;
          },
        },
      ];
    }
    case "mastersys": {
      // Hills in tiles, and clouds.
      const list = along(130, (f, side) => {
        const near = 13 + Math.floor(next() * 9) * 3;
        const h = 2 + Math.floor(near / 6 + next() * 3) * 1.5;
        const hill = {
          x: side * near,
          y: h / 2 - 5,
          z: -f,
          w: 3,
          h,
          d: 3.5,
          color: next() < 0.6 ? 0x00aa00 : 0x55aa00,
        };
        if (next() > 0.25) return [hill];
        const x = side * (12 + next() * 40);
        const y = 14 + next() * 10;
        return [
          hill,
          { x, y, z: -f, w: 7, h: 1.4, d: 2, color: 0xffffff },
          { x: x + 1, y: y + 1.2, z: -f, w: 4, h: 1.4, d: 2, color: 0xffffff },
        ];
      });
      return [{ mesh: blocks(list, shared) }];
    }
    case "pcw": {
      const lines = ["DEAR SIR", "PAGE 1", "END OF FILE", "A>DIR", "DRIVE IS M:", "INSERT DISC"];
      const list = along(16, (f, side) =>
        written(
          lines[Math.floor(next() * lines.length)],
          side * (24 + next() * 14),
          -14 + next() * 34,
          -f - 12,
          0.42,
          0x4aff00,
        ),
      );
      return [{ mesh: blocks(list, shared) }];
    }
  }
}
