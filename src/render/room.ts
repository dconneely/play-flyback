/** The bedroom: ordinary materials, moonlight, and the light from the landing. */

import * as THREE from "three";
import { BEDROOM_LOOK, MACHINES } from "../machines.ts";
import { DOOR, LANDING, PLACES, ROOM, TV } from "../sim/levels/bedroom.ts";
import type { BedroomLevel } from "../sim/levels/bedroom.ts";
import type { Sim } from "../sim/sim.ts";
import type { Box, MachineId } from "../sim/types.ts";
import { drawText, textWidth } from "./font.ts";
import { rgb } from "./material.ts";
import { carpet, FURNITURE, tube, wallpaper } from "./furniture.ts";
import { MODELS } from "./machines3d.ts";
import { bake, block, cable, disc, fill, matt, painted, put } from "./shapes.ts";
import type { Paint } from "./shapes.ts";
import { WorldView } from "./world.ts";

const CUBE = new THREE.BoxGeometry(1, 1, 1);

function poster(title: string, back: string, ink: string, shape: Paint): THREE.CanvasTexture {
  return painted(
    96,
    128,
    (c, w, h) => {
      fill(c, back, 0, 0, w, h);
      shape(c, w, h);
      drawText(c, title, (w - textWidth(title, 1)) / 2, h - 16, 1, ink);
    },
    true,
  );
}

/** The first level brings back a line, and each one more widens it, until the picture is whole. */
function broadcast(share: number): THREE.CanvasTexture {
  return painted(256, 200, (c, w, h) => {
    fill(c, "#8c8c8c", 0, 0, w, h);
    for (let x = 0; x <= w; x += 16) fill(c, "#e8e8e8", x, 0, 1, h);
    for (let y = 4; y <= h; y += 16) fill(c, "#e8e8e8", 0, y, w, 1);
    ["#f0f0f0", "#e8e020", "#20d8e0", "#20c840", "#d030c8", "#d83028", "#2838d0"].forEach(
      (bar, i) => fill(c, bar, 44 + i * 24, 36, 24, 52),
    );
    fill(c, "#101010", 44, 88, 168, 26);
    drawText(c, "FLYBACK", 87, 94, 2, "#ffffff");
    for (let i = 0; i < 7; i++) {
      const grey = i * 42;
      fill(c, `rgb(${grey}, ${grey}, ${grey})`, 44 + i * 24, 114, 24, 26);
    }
    for (let x = 0; x < 168; x += 1)
      if (x % (8 - Math.floor(x / 28)) < 2) fill(c, "#f0f0f0", 44 + x, 140, 1, 24);
    const dark = (h * (1 - share)) / 2;
    fill(c, "#0d110c", 0, 0, w, dark);
    fill(c, "#0d110c", 0, h - dark, w, dark);
  });
}

/** What never moves is made once, as the room is the same on every visit. */
let furnished: { still: THREE.Group; leds: Map<MachineId, THREE.Vector3> } | null = null;

/** Lays a texture flat across the front of a shape. */
function spread(geometry: THREE.BufferGeometry): void {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const { position } = geometry.attributes;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    uv[i * 2] = (position.getX(i) - min.x) / (max.x - min.x);
    uv[i * 2 + 1] = (position.getY(i) - min.y) / (max.y - min.y);
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

export class RoomView extends WorldView {
  private readonly room: BedroomLevel;
  private readonly landing: THREE.SpotLight;
  private readonly door = new THREE.Group();
  private readonly crack: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  private readonly glow: THREE.PointLight;
  private readonly screens: { id: MachineId; mesh: THREE.Mesh; light: THREE.Mesh }[] = [];
  private readonly tv: THREE.MeshBasicMaterial;
  private readonly tvLight: THREE.PointLight;
  private readonly open: boolean;
  /** Models that never move. */
  private readonly still: THREE.Object3D[] = [];
  private readonly leds = new Map<MachineId, THREE.Vector3>();
  private doorBefore = 0;

  constructor(sim: Sim, beaten: ReadonlySet<MachineId>, second: ReadonlySet<MachineId>) {
    super(sim, BEDROOM_LOOK, "bedroom");
    this.realistic = true;
    const open = beaten.size === MACHINES.length;
    this.open = open;
    this.room = sim.level as BedroomLevel;

    this.scene.add(new THREE.HemisphereLight(rgb(0x8f93ac), rgb(0x54443a), 2.2));
    // The moon, through a window in the wall that is not drawn.
    const moon = new THREE.DirectionalLight(rgb(0xc3cbe8), 2.3);
    moon.position.set(-18, 40, 30);
    moon.target.position.set(4, 0, -26);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    Object.assign(moon.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, far: 120 });
    moon.shadow.bias = -0.0008;
    // Nothing that casts a shadow by moonlight moves, so it is drawn once.
    moon.shadow.autoUpdate = false;
    moon.shadow.needsUpdate = true;
    this.scene.add(moon, moon.target);

    this.landing = new THREE.SpotLight(rgb(0xffd08a), 0, 0, 1.25, 0.15, 0);
    this.landing.position.set(LANDING.x, LANDING.y, LANDING.z);
    this.landing.target.position.set(-10, 0, LANDING.z);
    this.landing.castShadow = true;
    this.landing.shadow.mapSize.set(2048, 2048);
    // A short range keeps the shadow's edge where the simulation says that it is.
    this.landing.shadow.camera.near = 2;
    this.landing.shadow.camera.far = 90;
    this.landing.shadow.bias = -0.0002;
    this.landing.shadow.autoUpdate = false;
    this.scene.add(this.landing, this.landing.target);

    const width = DOOR.to - DOOR.from;
    const paint = matt(0xd9d2c2, 0.6);
    put(this.door, block(0.5, DOOR.height, width, paint, 0.05), 0, DOOR.height / 2, -width / 2);
    for (const [y, h] of [
      [5.2, 7],
      [14.4, 8.4],
    ]) {
      for (const s of [0.28, 0.72]) {
        put(this.door, block(0.62, h, width * 0.34, matt(0xc6beac, 0.6), 0.1), 0, y, -width * s);
      }
    }
    const brass = matt(0xc9a45a, 0.25);
    put(this.door, disc(0.35, 1.1, brass), 0, 9.6, -width + 0.8).rotation.z = Math.PI / 2;
    this.door.position.set(ROOM.half + 0.3, 0, -DOOR.from);
    this.scene.add(this.door);
    this.crack = new THREE.Mesh(CUBE, new THREE.MeshBasicMaterial({ color: rgb(0xffc060) }));
    this.crack.scale.set(0.3, 0.35, width);
    this.crack.position.set(ROOM.half - 0.05, 0.18, -(DOOR.from + width / 2));
    this.scene.add(this.crack);

    this.glow = new THREE.PointLight(rgb(0xdfe8ff), 7, 11, 1.3);
    this.scene.add(this.glow);

    this.tv = new THREE.MeshBasicMaterial({ map: broadcast(beaten.size / MACHINES.length) });
    const picture = tube(this.tv);
    spread(picture.geometry);
    put(this.scene, picture, -1.4, TV.y + TV.h / 2, -TV.f + 0.1);
    this.tvLight = new THREE.PointLight(rgb(0xbfd4ff), open ? 60 : 0, 40, 1.4);
    this.tvLight.position.set(0, 9, -33);
    this.tvLight.visible = open;
    this.scene.add(this.tvLight);
    this.addWindow();
    this.addClock(beaten.size + second.size);
    this.dressMachines(beaten, second);
    this.dressRoom();
  }

  override build(): this {
    super.build();
    furnished ??= { still: bake(this.still), leds: this.leds };
    for (const o of this.still) o.removeFromParent();
    this.scene.add(furnished.still);
    return this;
  }

  protected override model(box: Box): THREE.Object3D | null {
    if (furnished && FURNITURE[box.color]) return new THREE.Object3D();
    const model = FURNITURE[box.color]?.(box) ?? null;
    if (model) {
      this.shade(model);
      this.still.push(model);
    }
    return model;
  }

  protected override material(box: Box): THREE.MeshStandardMaterial {
    if (box.color === "carpet") return carpet();
    if (box.color === "wall") return wallpaper(Math.max(box.w, box.d), box.h);
    return matt(BEDROOM_LOOK.colors[box.color] ?? 0xff00ff);
  }

  /** Has everything solid in a model cast a shadow, and everything receive them. */
  private shade(model: THREE.Object3D): void {
    model.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.receiveShadow = true;
      o.castShadow = !(o.material as THREE.Material).transparent;
    });
  }

  override update(alpha: number, dt: number, time: number): void {
    super.update(alpha, dt, time);
    const { room } = this;
    this.door.rotation.y = -room.door * 1.5;
    this.landing.intensity = room.door * 5;
    // The dot casts no shadow, so this changes only as the door moves.
    this.landing.shadow.needsUpdate = room.door !== this.doorBefore;
    this.doorBefore = room.door;
    const coming = room.phase !== "quiet";
    this.crack.visible = coming && room.door < 0.05;
    this.crack.material.color.copy(rgb(0xffc060)).multiplyScalar(0.7 + 0.3 * Math.sin(time * 11));
    this.glow.position.copy(this.dot.position).setY(this.dot.position.y + 0.8);
    if (this.open) {
      const level = 0.8 + 0.2 * Math.sin(time * 5);
      this.tv.color.setRGB(level, level, level);
    }
    for (const { id, mesh, light } of this.screens) {
      const near = room.near === id;
      mesh.scale.setScalar(near ? 1.12 + Math.sin(time * 8) * 0.04 : 1);
      mesh.position.y = (mesh.userData.y as number) + Math.sin(time * 2 + mesh.position.x) * 0.15;
      light.visible = near || Math.floor(time * 1.5 + mesh.position.x) % 2 === 0;
    }
  }

  protected override follow(x: number, y: number, z: number, dt: number, time: number): void {
    super.follow(x, y, z, dt, time);
    // Stay in the room, apart from the side that has no wall.
    const c = this.camera.position;
    c.x = Math.max(1 - ROOM.half, Math.min(ROOM.half - 1, c.x));
    c.z = Math.max(1 - ROOM.depth, c.z);
  }

  /** The bars of the window, which are seen only by their shadows, and the wall over the door. */
  private addWindow(): void {
    const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    const bar = (x: number, y: number, w: number, h: number) => {
      const mesh = new THREE.Mesh(CUBE, unseen);
      mesh.scale.set(w, h, 0.3);
      mesh.castShadow = true;
      put(this.scene, mesh, x, y, 2);
    };
    for (let i = 0; i < 9; i++) bar(-44 + i * 10, 26, i % 2 ? 0.4 : 0.9, 56);
    for (let i = 0; i < 5; i++) bar(-4, 3 + i * 11, 84, i % 2 ? 0.4 : 0.9);

    const [width, h] = [DOOR.to - DOOR.from, ROOM.height - DOOR.height];
    const over = new THREE.Mesh(new THREE.BoxGeometry(1, h, width), wallpaper(width, h));
    over.receiveShadow = true;
    put(this.scene, over, ROOM.half + 0.5, DOOR.height + h / 2, -DOOR.from - width / 2);
  }

  /** The figures of the alarm clock: it gets later with every level that is beaten. */
  private addClock(levels: number): void {
    const minutes = 47 + levels * 9;
    const text = `${8 + Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
    const map = painted(
      64,
      18,
      (c, w, h) => {
        fill(c, "#0c0404", 0, 0, w, h);
        drawText(c, text, (w - textWidth(text, 2)) / 2, 2, 2, "#ff2a18");
      },
      true,
    );
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 0.65),
      new THREE.MeshBasicMaterial({ map }),
    );
    put(this.scene, face, 14.8, 11.6, -38.2 + 0.06);
  }

  private dressMachines(beaten: ReadonlySet<MachineId>, second: ReadonlySet<MachineId>): void {
    for (const { id, x, y, f, size } of PLACES) {
      const [, h, d] = size;
      if (!furnished) {
        const { group, led } = MODELS[id]();
        group.position.set(x, y, -f + d / 2);
        this.shade(group);
        this.still.push(group);
        this.scene.add(group);
        this.leds.set(id, new THREE.Vector3(...led).add(group.position));
      }

      const { name, look } = MACHINES.find((m) => m.id === id)!;
      const text = `${name}${second.has(id) ? " **" : beaten.has(id) ? " *" : ""}`;
      const sign = painted(
        textWidth(text, 2) + 16,
        30,
        (c, sw, sh) => {
          fill(c, "#000000", 0, 0, sw, sh);
          const ink = look.palette[0] === 0x000000 && id !== "pcw" ? 0xffffff : look.player;
          drawText(c, text, 8, 8, 2, `#${(ink || 0xffffff).toString(16).padStart(6, "0")}`);
        },
        true,
      );
      const board = new THREE.Mesh(
        new THREE.PlaneGeometry((sign.image as HTMLCanvasElement).width / 40, 0.8),
        new THREE.MeshBasicMaterial({ map: sign, side: THREE.DoubleSide }),
      );
      board.userData.y = y + h + (id === "pcw" ? 1.2 : 3);
      board.position.set(x, board.userData.y as number, -f);
      const light = new THREE.Mesh(CUBE, new THREE.MeshBasicMaterial({ color: rgb(0xff3020) }));
      light.scale.set(0.12, 0.07, 0.12);
      light.position.copy((furnished?.leds ?? this.leds).get(id)!);
      this.scene.add(board, light);
      this.screens.push({ id, mesh: board, light });
    }
  }

  /** Adds something that never moves. */
  private fix(mesh: THREE.Mesh, x: number, y: number, z: number): void {
    mesh.castShadow = mesh.receiveShadow = true;
    this.still.push(put(this.scene, mesh, x, y, z));
  }

  private dressRoom(): void {
    if (furnished) return;
    const back = -ROOM.depth + 0.05;
    const hang = (x: number, y: number, texture: THREE.Texture, w = 6, h = 8) => {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9 }),
      );
      this.fix(mesh, x, y, back);
    };
    hang(
      -11,
      20,
      poster("ALIEN SKIES", "#1c1440", "#ffe066", (c, w) => {
        for (let i = 0; i < 40; i++) fill(c, "#ffffff", (i * 37) % w, (i * 53) % 100, 1, 1);
        const alien = [0x3c, 0x7e, 0xdb, 0xff, 0x24, 0x5a, 0xa5, 0x42];
        alien.forEach((bits, r) => {
          for (let b = 0; b < 8; b++) {
            if ((bits >> (7 - b)) & 1) fill(c, "#5cff7a", 16 + b * 8, 26 + r * 8, 8, 8);
          }
        });
      }),
    );
    hang(
      11,
      20,
      poster("PEDAL POWER", "#e9b83a", "#5a1a10", (c, w) => {
        for (let i = 0; i < 6; i++) fill(c, i % 2 ? "#d24a26" : "#e98a2a", 0, 14 + i * 12, w, 12);
        fill(c, "#201820", 22, 62, 52, 8);
        fill(c, "#201820", 24, 74, 16, 16);
        fill(c, "#201820", 58, 74, 16, 16);
      }),
    );
    hang(
      -24,
      20,
      poster("BEDTIME 8.30", "#e9e4d2", "#303030", (c, w) => {
        for (let r = 0; r < 5; r++) {
          for (let i = 0; i < 6; i++) fill(c, "#b8b09a", 10 + i * 13, 30 + r * 14, 10, 10);
        }
        fill(c, "#b03030", 0, 8, w, 12);
      }),
      5,
      6.6,
    );
    // Skirting boards, and the frame of the door.
    const gloss = matt(0xcfc7b4, 0.5);
    const skirt = (x: number, z: number, w: number, d: number) =>
      this.fix(block(w, 1.6, d, gloss, 0.08), x, 0.8, z);
    skirt(0, -ROOM.depth + 0.12, ROOM.half * 2, 0.25);
    skirt(-ROOM.half + 0.12, -ROOM.depth / 2, 0.25, ROOM.depth);
    skirt(ROOM.half - 0.12, -DOOR.from / 2, 0.25, DOOR.from);
    skirt(ROOM.half - 0.12, -(DOOR.to + ROOM.depth) / 2, 0.25, ROOM.depth - DOOR.to);
    for (const f of [DOOR.from - 0.5, DOOR.to + 0.5]) {
      this.fix(block(0.4, DOOR.height + 1, 1, gloss, 0.1), ROOM.half, DOOR.height / 2, -f);
    }
    const head = block(0.4, 1, DOOR.to - DOOR.from + 2, gloss, 0.1);
    this.fix(head, ROOM.half, DOOR.height + 0.5, -(DOOR.from + DOOR.to) / 2);
    // The leads to the television, which the dot travels along.
    for (const { x, f } of PLACES) {
      const lead = cable(
        [
          [TV.x + x * 0.05, 0.08, -37.6],
          [x * 0.5, 0.08, -34],
          [x * 0.8, 0.08, -(f + 34) / 2],
          [x, 0.08, -f - 1],
        ],
        0.09,
      );
      this.fix(lead, 0, 0, 0);
    }
  }
}
