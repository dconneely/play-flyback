/** Draws a running level and follows the player with the camera. */

import * as THREE from "three";
import type { Look, WorldId } from "../machines.ts";
import { SIZE } from "../sim/levels/atom.ts";
import type { AtomLevel } from "../sim/levels/atom.ts";
import type { SegaLevel } from "../sim/levels/mastersys.ts";
import { SPRITES_PER_LINE } from "../sim/levels/mastersys.ts";
import type { Mk6Level } from "../sim/levels/mk6.ts";
import type { VicLevel } from "../sim/levels/vic20.ts";
import { placeAt } from "../sim/ghost.ts";
import { DT } from "../sim/sim.ts";
import type { Sim } from "../sim/sim.ts";
import type { Box, EventName, Vec } from "../sim/types.ts";
import { scenery } from "./scenery.ts";
import { drawText, textWidth } from "./font.ts";
import { boxMaterial, rgb } from "./material.ts";
import type { WorldUniforms } from "./material.ts";

const CUBE = new THREE.BoxGeometry(1, 1, 1);
const PARTICLES = 160;
/** How closely the camera follows, as a rate per second. */
const FOLLOW = 7;

interface Drawn {
  box: Box;
  mesh: THREE.Mesh<THREE.BoxGeometry, THREE.ShaderMaterial | THREE.MeshStandardMaterial>;
  before: Vec;
}

function label(text: string, color: string, back?: string, scale = 4): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = textWidth(text, scale) + scale * 2;
  canvas.height = 9 * scale;
  const context = canvas.getContext("2d")!;
  if (back) {
    context.fillStyle = back;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  drawText(context, text, scale, scale, scale, color);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  return texture;
}

const css = (hex: number) => `#${hex.toString(16).padStart(6, "0")}`;

/** Black or white, whichever stands out from a colour. */
export function contrast(hex: number): number {
  const light = 0.3 * ((hex >> 16) & 255) + 0.59 * ((hex >> 8) & 255) + 0.11 * (hex & 255);
  return light > 140 ? 0x000000 : 0xffffff;
}

export class WorldView {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(52, 1, 0.1, 400);
  yaw = 0;
  /** Whether anything may blink or shake. Without it, what would blink is drawn steadily. */
  flashes = true;
  /** Set by the bedroom, which lights itself. */
  protected realistic = false;
  protected readonly sim: Sim;
  protected readonly look: Look;
  protected readonly drawn: Drawn[] = [];
  protected readonly shared: WorldUniforms;
  protected readonly dot: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private readonly before: Vec;
  private readonly focus = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly shadow: THREE.Mesh;
  private readonly bits: THREE.Sprite[] = [];
  private readonly sparks: THREE.Mesh[] = [];
  private readonly marks: THREE.Mesh[] = [];
  private readonly frame = new THREE.Group();
  private readonly particles: { mesh: THREE.Mesh; v: THREE.Vector3; life: number }[] = [];
  private readonly trail: THREE.Mesh[] = [];
  private readonly extras: ((time: number) => void)[] = [];
  private squash = 0;
  private shake = 0;
  private next = 0;
  /** The time in the level at the moment being drawn, which is between two steps. */
  private moment = 0;

  constructor(sim: Sim, look: Look, id: WorldId) {
    this.sim = sim;
    this.look = look;
    const sky = rgb(look.sky);
    this.scene.background = sky;
    this.shared = {
      fogColor: { value: sky },
      fogDensity: { value: look.fog },
      time: { value: 0 },
      focus: { value: new THREE.Vector3() },
      // The ZX81 is seen from above, over its walls.
      cutaway: { value: id === "zx81" ? 0 : 1 },
    };
    this.before = { ...sim.player };
    this.focus.set(sim.player.x, sim.player.y, sim.player.z);
    this.target.copy(this.focus);

    const ink = new THREE.MeshBasicMaterial({ color: rgb(look.player) });
    this.dot = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), ink);
    this.scene.add(this.dot);
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55 }),
    );
    this.scene.add(this.shadow);
    for (let i = 0; i < 9; i++) {
      const mesh = new THREE.Mesh(this.dot.geometry, ink);
      mesh.scale.setScalar(0);
      this.trail.push(mesh);
      this.scene.add(mesh);
    }

    const { level } = sim;
    const mark = contrast(look.sky);
    for (const bit of level.bits) {
      const material = new THREE.SpriteMaterial({
        map: label(String(bit.value), css(contrast(mark)), css(mark)),
      });
      const sprite = new THREE.Sprite(material);
      sprite.scale.set(0.95, 1.2, 1);
      this.bits.push(sprite);
      this.scene.add(sprite);
    }
    const gem = new THREE.OctahedronGeometry(0.42);
    for (const spark of level.sparks) {
      const mesh = new THREE.Mesh(gem, new THREE.MeshBasicMaterial({ color: rgb(mark) }));
      mesh.position.set(spark.x, spark.y, spark.z);
      this.sparks.push(mesh);
      this.scene.add(mesh);
    }
    for (const c of level.checkpoints) {
      // A cursor: it stops flashing when it has been reached.
      const mesh = new THREE.Mesh(CUBE, new THREE.MeshBasicMaterial({ color: rgb(mark) }));
      mesh.scale.set(1.2, 0.05, 1.2);
      mesh.position.set(c.x, c.y + 0.04, c.z);
      this.marks.push(mesh);
      this.scene.add(mesh);
    }
    for (const [x, y, w, h] of [
      [0, 1.7, 4.2, 0.35],
      [0, -1.2, 4.2, 0.35],
      [-1.95, 0.25, 0.35, 3],
      [1.95, 0.25, 0.35, 3],
    ]) {
      const bar = new THREE.Mesh(CUBE, new THREE.MeshBasicMaterial({ color: rgb(mark) }));
      bar.scale.set(w, h, 0.35);
      bar.position.set(x, y, 0);
      this.frame.add(bar);
    }
    this.frame.position.set(level.exit.x, level.exit.y, level.exit.z);
    this.scene.add(this.frame);
    for (let i = 0; i < PARTICLES; i++) {
      const mesh = new THREE.Mesh(CUBE, ink);
      mesh.visible = false;
      this.particles.push({ mesh, v: new THREE.Vector3(), life: 0 });
      this.scene.add(mesh);
    }

    if (id === "atom") this.addCells(level as AtomLevel);
    if (id === "mk6") this.addCourse(level as Mk6Level);
    if (id === "vic20") this.addTarget(level as VicLevel);
    if (id === "mastersys") this.addOrder(level as SegaLevel);
    if (id !== "bedroom") {
      for (const { mesh, update } of scenery(id, sim, look, this.shared)) {
        this.scene.add(mesh);
        if (update) this.extras.push(update);
      }
    }
  }

  /** Adds the level's boxes. Separate, so that a subclass can choose the material first. */
  build(): this {
    for (const box of this.sim.level.boxes) {
      const model = this.model(box);
      if (model) {
        model.position.add(new THREE.Vector3(box.x, box.y, box.z));
        this.scene.add(model);
        continue;
      }
      const mesh = new THREE.Mesh(CUBE, this.material(box));
      mesh.scale.set(box.w, box.h, box.d);
      mesh.castShadow = mesh.receiveShadow = this.realistic;
      if (mesh.material instanceof THREE.ShaderMaterial) {
        mesh.material.uniforms.size.value.set(box.w, box.h, box.d);
      }
      this.drawn.push({ box, mesh, before: { x: box.x, y: box.y, z: box.z } });
      this.scene.add(mesh);
    }
    return this;
  }

  /** Shows an earlier run beside this one, as an outline of the dot. */
  haunt(path: readonly number[]): void {
    const ghost = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.42, 1),
      new THREE.MeshBasicMaterial({ color: rgb(contrast(this.look.sky)), wireframe: true }),
    );
    this.scene.add(ghost);
    this.extras.push(() => {
      const place = placeAt(path, this.moment);
      ghost.visible = false;
      if (!place) return;
      ghost.position.set(place.x, place.y + 0.42, place.z);
      ghost.visible = ghost.position.distanceTo(this.dot.position) > 0.8;
    });
  }

  /** Something to draw in place of a box that never moves. */
  protected model(_box: Box): THREE.Object3D | null {
    return null;
  }

  protected material(box: Box): THREE.ShaderMaterial | THREE.MeshStandardMaterial {
    return boxMaterial(this.shared, box.pattern, box.glyph);
  }

  /** Remembers where things are, before a step, so that drawing can move them smoothly. */
  remember(): void {
    const { x, y, z } = this.sim.player;
    Object.assign(this.before, { x, y, z });
    for (const d of this.drawn) Object.assign(d.before, { x: d.box.x, y: d.box.y, z: d.box.z });
  }

  /** Reacts to what happened in a step. */
  react(events: EventName[]): void {
    for (const e of events) {
      if (e === "land") this.squash = 0.35;
      if (e === "jump" || e === "spring") this.squash = -0.3;
      if (e === "hurt" || e === "bat") this.burst(14, 5);
      if (e === "hurt") this.shake = 0.35;
      if (e === "die") this.burst(60, 8);
      if (e === "bit" || e === "spark") this.burst(12, 4);
      if (e === "byte" || e === "checkpoint") this.burst(30, 6);
      if (e === "roll" || e === "wrap") this.shake = 0.15;
    }
  }

  /** Whether something that blinks is showing. `rate` is the changes a second, two to a flash. */
  private lit(time: number, rate: number): boolean {
    return !this.flashes || Math.floor(time * rate) % 2 === 0;
  }

  update(alpha: number, dt: number, time: number): void {
    const { sim, look } = this;
    const p = sim.player;
    this.shared.time.value = time;
    const mono = sim.level.mono ?? false;
    for (const { box, mesh, before } of this.drawn) {
      mesh.visible = box.visible && (!box.fading || this.lit(time, 10));
      if (!mesh.visible) continue;
      // A box that wrapped or was reset is not drawn sweeping across the world.
      const jumped = Math.abs(box.y - before.y) > 3 || Math.abs(box.z - before.z) > 3;
      const t = jumped ? 1 : alpha;
      mesh.position.set(
        before.x + (box.x - before.x) * t,
        before.y + (box.y - before.y) * t,
        before.z + (box.z - before.z) * t,
      );
      if (mesh.material instanceof THREE.ShaderMaterial) {
        const u = mesh.material.uniforms;
        const name = mono && box.mono ? box.mono : box.color;
        u.color.value.copy(rgb(look.colors[name] ?? 0xff00ff));
        u.glow.value = box.glow ? 1 : 0;
        u.ghost.value = box.ghost || (box.fading && !this.flashes) ? 1 : 0;
      }
    }

    const far = Math.hypot(p.x - this.before.x, p.y - this.before.y, p.z - this.before.z) > 3;
    const t = far ? 1 : alpha;
    const x = this.before.x + (p.x - this.before.x) * t;
    const y = this.before.y + (p.y - this.before.y) * t;
    const z = this.before.z + (p.z - this.before.z) * t;
    this.squash += -this.squash * Math.min(1, dt * 9);
    const size = 0.65 + 0.35 * (p.charge / 100);
    this.dot.visible = sim.dead <= 0 && (p.invulnerable <= 0 || this.lit(time, 14));
    this.dot.position.set(x, y + 0.42 * size * (1 - this.squash * 0.5), z);
    this.dot.scale.set(
      size * (1 + this.squash * 0.5),
      size * (1 - this.squash),
      size * (1 + this.squash * 0.5),
    );
    const ground = sim.groundBelow(p.x, p.y, p.z);
    this.shadow.visible = ground !== null && sim.dead <= 0 && !this.realistic;
    if (ground !== null) {
      this.shadow.position.set(x, ground + 0.03, z);
      this.shadow.scale.setScalar(Math.max(0.45, 1.2 - (y - ground) * 0.08));
    }
    this.shared.focus.value.set(x, y, z);
    this.moveTrail(dt, x, this.dot.position.y, z);
    this.moveParticles(dt);

    sim.level.bits.forEach((bit, i) => {
      this.bits[i].visible = !bit.taken;
      this.bits[i].position.set(bit.x, bit.y + Math.sin(time * 3 + i) * 0.12, bit.z);
    });
    sim.level.sparks.forEach((spark, i) => {
      this.sparks[i].visible = !spark.taken;
      this.sparks[i].rotation.y = time * 3;
    });
    sim.level.checkpoints.forEach((c, i) => {
      this.marks[i].visible = c.reached || Math.floor(time * 2) % 2 === 0;
    });
    this.frame.scale.setScalar(1 + Math.sin(time * 4) * 0.05);
    this.moment = sim.time - DT * (1 - alpha);
    for (const extra of this.extras) extra(time);

    this.shake = Math.max(0, this.shake - dt);
    this.follow(x, y, z, far ? Infinity : dt, time);
  }

  /** An infinite `dt` moves the camera straight to its place. */
  protected follow(x: number, y: number, z: number, dt: number, time: number): void {
    const { back, up, ahead } = this.look.camera;
    // The exact course of a camera that closes a seventh of a second behind a target in steady
    // motion. A share of the distance each frame would make the picture shake on uneven frames.
    const to = new THREE.Vector3(x, y, z);
    if (dt === Infinity) this.focus.copy(to);
    else if (dt > 0) {
      const lag = to
        .clone()
        .sub(this.target)
        .divideScalar(dt * FOLLOW);
      this.focus
        .sub(this.target)
        .add(lag)
        .multiplyScalar(Math.exp(-dt * FOLLOW))
        .add(to)
        .sub(lag);
    }
    this.target.copy(to);
    const shake = this.flashes ? this.shake : 0;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    // On a tall screen the view is narrow, so stand further off.
    const off = Math.max(1, 1.25 / Math.max(0.5, this.camera.aspect));
    this.camera.position.set(
      this.focus.x + sin * back * off + Math.sin(time * 71) * shake,
      this.focus.y + up * off + Math.sin(time * 83) * shake,
      this.focus.z + cos * back * off,
    );
    this.camera.lookAt(this.focus.x - sin * ahead, this.focus.y + 0.5, this.focus.z - cos * ahead);
  }

  dispose(): void {
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) {
        for (const m of [o.material].flat()) {
          (m as THREE.SpriteMaterial).map?.dispose();
          m.dispose();
        }
        if (o.geometry !== CUBE && o instanceof THREE.Mesh) o.geometry.dispose();
      }
    });
  }

  private burst(count: number, speed: number): void {
    const p = this.sim.player;
    for (let i = 0; i < count; i++) {
      const particle = this.particles[this.next];
      this.next = (this.next + 1) % PARTICLES;
      const angle = Math.random() * Math.PI * 2;
      particle.mesh.position.set(p.x, p.y + 0.4, p.z);
      particle.v.set(Math.cos(angle), 0.4 + Math.random(), Math.sin(angle));
      particle.v.multiplyScalar(speed * (0.4 + Math.random() * 0.6));
      particle.life = 0.5 + Math.random() * 0.4;
    }
  }

  private moveParticles(dt: number): void {
    for (const p of this.particles) {
      p.mesh.visible = p.life > 0;
      if (p.life <= 0) continue;
      p.life -= dt;
      p.v.y -= 16 * dt;
      p.mesh.position.addScaledVector(p.v, dt);
      p.mesh.scale.setScalar(0.18 * Math.min(1, p.life * 3));
    }
  }

  private moveTrail(dt: number, x: number, y: number, z: number): void {
    // Each follows the one in front, about 30 ms behind it.
    const ahead = new THREE.Vector3(x, y, z);
    const blend = 1 - Math.exp(-dt / 0.03);
    for (const m of this.trail) {
      if (m.position.distanceTo(ahead) > 5) m.position.copy(ahead);
      else m.position.lerp(ahead, blend);
      ahead.copy(m.position);
    }
    const { vx, vz } = this.sim.player;
    const fast = Math.min(1, Math.hypot(vx, vz) / 14);
    this.trail.forEach((m, i) => m.scale.setScalar(fast * 0.75 * (1 - (i + 1) / 10)));
  }

  /** The Atom's cells, and an outline of where the power would plot. */
  private addCells(level: AtomLevel): void {
    const material = boxMaterial(this.shared, "plain");
    const cells = new THREE.InstancedMesh(CUBE, material, 6000);
    cells.frustumCulled = false;
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(CUBE),
      new THREE.LineBasicMaterial({ color: rgb(0xc1e500) }),
    );
    this.scene.add(cells, outline);
    const colors = ["c1", "c1", "c2", "c3", "c4"].map((name) => rgb(this.look.colors[name]));
    const dark = colors.map((c) => c.clone().multiplyScalar(0.84));
    const matrix = new THREE.Matrix4();
    let version = 0;
    this.extras.push(() => {
      const block = level.aim(this.sim);
      outline.visible = block !== null;
      if (block) {
        outline.position.set(block.x + 1.5, block.y + 1, -(block.f + 1.5));
        outline.scale.set(block.w + 0.04, block.h + 0.04, block.d + 0.04);
      }
      if (level.version() === version) return;
      version = level.version();
      let n = 0;
      for (let f = 0; f < SIZE.f; f++) {
        for (let y = 0; y < SIZE.y; y++) {
          for (let x = -7; x < 7 && n < 6000; x++) {
            const c = level.cell(x, y, f);
            if (!c) continue;
            const hidden =
              level.cell(x, y + 1, f) &&
              level.cell(x, y, f - 1) &&
              level.cell(x, y, f + 1) &&
              level.cell(x - 1, y, f) &&
              level.cell(x + 1, y, f);
            if (hidden) continue;
            matrix.setPosition(x + 0.5, y + 0.5, -(f + 0.5));
            cells.setMatrixAt(n, matrix);
            cells.setColorAt(n, (x + y + f) % 2 === 0 ? colors[c] : dark[c]);
            n++;
          }
        }
      }
      cells.count = n;
      cells.instanceMatrix.needsUpdate = true;
      if (cells.instanceColor) cells.instanceColor.needsUpdate = true;
    });
  }

  /** Where a serve would go. */
  private addCourse(level: Mk6Level): void {
    const ink = new THREE.MeshBasicMaterial({ color: rgb(0xffff00) });
    const dots = Array.from({ length: 9 }, () => {
      const dot = new THREE.Mesh(CUBE, ink);
      dot.scale.set(0.32, 0.06, 0.32);
      this.scene.add(dot);
      return dot;
    });
    this.extras.push(() => {
      const course = level.course(this.sim);
      const { x, y, z } = this.shared.focus.value;
      const p = this.sim.player;
      dots.forEach((dot, i) => {
        const to = course[i];
        dot.visible = to !== undefined;
        // Offset as the player is drawn, which is between two steps.
        if (to) dot.position.set(to.x + x - p.x, y + 0.06, to.z + z - p.z);
      });
    });
  }

  /** Marks every copy of the character that the power would redefine. */
  private addTarget(level: VicLevel): void {
    const outlines = level.tiles.map(({ box, suit }) => {
      const lines = new THREE.LineSegments(
        new THREE.EdgesGeometry(CUBE),
        new THREE.LineBasicMaterial({ color: 0x000000 }),
      );
      lines.scale.set(box.w + 0.3, box.h + 0.3, box.d + 0.3);
      lines.position.set(box.x, box.y, box.z);
      this.scene.add(lines);
      return { lines, suit };
    });
    this.extras.push((time) => {
      const target = level.target(this.sim);
      for (const { lines, suit } of outlines) {
        lines.visible = suit === target && this.lit(time, 5);
      }
    });
  }

  /** Numbers the sprites by their place in the table, as the last places are dropped first. */
  private addOrder(level: SegaLevel): void {
    for (const line of level.lines) {
      line.sprites.forEach((sprite, i) => {
        const material = new THREE.SpriteMaterial({ map: label(String(i + 1), "#ffffff") });
        const tag = new THREE.Sprite(material);
        tag.scale.set(i > 8 ? 1.3 : 0.75, 1, 1);
        this.scene.add(tag);
        this.extras.push((time) => {
          const { box } = sprite;
          tag.position.set(box.x, box.y + box.h / 2 + 0.75, box.z);
          // The next to go flickers, as sprites did on a full line, or is faint if nothing may blink.
          const last = i === SPRITES_PER_LINE - 1 - Math.max(0, line.wanted - line.sprites.length);
          tag.visible = box.visible && (!last || this.lit(time, 10));
          material.opacity = last && !this.flashes ? 0.4 : 1;
        });
      });
    }
  }
}
