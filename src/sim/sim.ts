/** The fixed-step simulation: the player's movement, pickups, checkpoints and the running level. */

import type { Bounds, Box, EventName, Input, Level, Vec } from "./types.ts";

/** One PAL field: the simulation runs at 50 Hz, as the machines did. */
export const DT = 1 / 50;
export const SPEED = 7;
export const GRAVITY = 22;
export const JUMP = 10;
export const HALF = 0.35;
export const HEIGHT = 0.7;
export const MAX_CHARGE = 100;

const DRAIN = 1.5;
/** How quickly the velocity follows the controls, as rates per second on the ground and in the air. */
const GAIN = { ground: 16, air: 9 };
/** The same while slowing down: quicker, so that the player stops where the controls are let go. */
const BRAKE = { ground: 32, air: 24 };
const COYOTE = 0.1;
const BUFFER = 0.12;
const RESPAWN = 0.9;
const STEP = 0.35;
const EPS = 1e-6;

export interface Player extends Vec {
  vx: number;
  vy: number;
  vz: number;
  /** Unit vector of the last direction moved in. */
  fx: number;
  fz: number;
  grounded: boolean;
  ground: Box | null;
  charge: number;
  speed: number;
  /** While positive the horizontal velocity is ballistic: a dash or a knock. */
  lock: number;
  /** The ballistic movement reflects from what it hits. */
  bounce: boolean;
  invulnerable: number;
}

export function boundsOf(b: Box): Bounds {
  return {
    x0: b.x - b.w / 2,
    x1: b.x + b.w / 2,
    y0: b.y - b.h / 2,
    y1: b.y + b.h / 2,
    z0: b.z - b.d / 2,
    z1: b.z + b.d / 2,
  };
}

export class Sim {
  readonly level: Level;
  readonly player: Player;
  time = 0;
  deaths = 0;
  cleared = false;
  /** Seconds left before the player reappears; 0 while alive. */
  dead = 0;
  events: EventName[] = [];
  private spawn: Vec;
  private saved: unknown;
  private coyote = 0;
  private buffer = 0;
  private jumpWasHeld = false;
  private powerWasHeld = false;
  powerPressed = false;

  constructor(level: Level) {
    this.level = level;
    this.spawn = { ...level.start };
    this.saved = level.save();
    this.player = {
      ...level.start,
      vx: 0,
      vy: 0,
      vz: 0,
      fx: 0,
      fz: -1,
      grounded: false,
      ground: null,
      charge: MAX_CHARGE,
      speed: 1,
      lock: 0,
      bounce: false,
      invulnerable: 0,
    };
  }

  get bitsTaken(): number {
    return this.level.bits.filter((b) => b.taken).length;
  }

  /** Distance along the level: levels run towards negative z. */
  get forward(): number {
    return -this.player.z;
  }

  emit(name: EventName): void {
    this.events.push(name);
  }

  step(input: Input): void {
    this.events = [];
    if (this.cleared) return;
    this.powerPressed = input.power && !this.powerWasHeld;
    this.powerWasHeld = input.power;
    const jumpPressed = input.jump && !this.jumpWasHeld;
    this.jumpWasHeld = input.jump;
    this.time += DT;
    if (this.dead > 0) {
      this.dead -= DT;
      if (this.dead <= 0) this.respawn();
      return;
    }

    const p = this.player;
    const dt = DT * (this.level.rate?.() ?? 1);
    for (const b of this.level.boxes) b.dx = b.dy = b.dz = 0;
    p.speed = 1;
    this.level.update(this, input, dt);
    if (this.dead > 0) return;
    this.carry();
    this.pushOut();
    this.steer(input, jumpPressed, dt);
    this.move(dt);
    this.touch();

    p.charge -= (this.level.drain ?? DRAIN) * DT;
    p.invulnerable = Math.max(0, p.invulnerable - DT);
    if (p.charge <= 0 || p.y < this.level.killY) this.die();
  }

  hurt(amount: number, kx: number, kz: number): void {
    const p = this.player;
    if (p.invulnerable > 0) return;
    p.charge -= amount;
    p.invulnerable = 1;
    this.launch(kx, kz, 0.25, false);
    this.emit("hurt");
  }

  /** Gives the player a horizontal velocity that steering cannot change for `seconds`. */
  launch(vx: number, vz: number, seconds: number, bounce: boolean): void {
    const p = this.player;
    p.vx = vx;
    p.vz = vz;
    p.lock = seconds;
    p.bounce = bounce;
  }

  die(): void {
    if (this.dead > 0) return;
    this.dead = RESPAWN;
    this.deaths++;
    this.emit("die");
  }

  /** The height of the highest surface at or below a point, or null over a void. */
  groundBelow(x: number, y: number, z: number): number | null {
    let best: number | null = null;
    const consider = (b: Bounds) => {
      if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1 || b.y1 > y + 0.1) return;
      if (best === null || b.y1 > best) best = b.y1;
    };
    for (const b of this.level.boxes) if (b.solid) consider(boundsOf(b));
    if (this.level.extraSolids) {
      for (let drop = 0; drop < 12; drop += 4) {
        for (const b of this.level.extraSolids({ x, y: y - drop, z })) consider(b);
      }
    }
    return best;
  }

  overlaps(b: Bounds): boolean {
    const p = this.player;
    return (
      p.x + HALF > b.x0 + EPS &&
      p.x - HALF < b.x1 - EPS &&
      p.z + HALF > b.z0 + EPS &&
      p.z - HALF < b.z1 - EPS &&
      p.y + HEIGHT > b.y0 + EPS &&
      p.y < b.y1 - EPS
    );
  }

  /** Whether the player, where it is now, intersects anything solid. */
  blocked(): boolean {
    return this.solids().some((s) => this.overlaps(s.bounds));
  }

  private respawn(): void {
    const p = this.player;
    this.dead = 0;
    Object.assign(p, this.spawn, { vx: 0, vy: 0, vz: 0, fx: 0, fz: -1 });
    p.charge = MAX_CHARGE;
    p.lock = 0;
    p.invulnerable = 1;
    p.ground = null;
    this.level.restore(structuredClone(this.saved));
    this.emit("wrap");
  }

  private solids(): { bounds: Bounds; box: Box | null }[] {
    const list: { bounds: Bounds; box: Box | null }[] = [];
    const p = this.player;
    for (const b of this.level.boxes) {
      if (!b.solid) continue;
      if (Math.abs(b.x - p.x) > b.w / 2 + 2 || Math.abs(b.z - p.z) > b.d / 2 + 2) continue;
      list.push({ bounds: boundsOf(b), box: b });
    }
    for (const bounds of this.level.extraSolids?.(p) ?? []) list.push({ bounds, box: null });
    return list;
  }

  private carry(): void {
    const p = this.player;
    if (!p.ground || !p.grounded || !p.ground.solid) return;
    p.x += p.ground.dx;
    p.y += p.ground.dy;
    p.z += p.ground.dz;
    if (Math.abs(p.ground.dy) > 3) this.emit("wrap");
  }

  /** Moves the player out of a box that moved into it, upwards when the box is rising. */
  private pushOut(): void {
    const p = this.player;
    for (const { bounds: b, box } of this.solids()) {
      if (!this.overlaps(b)) continue;
      if (box && box.dy > 0 && p.y + HEIGHT > b.y1) {
        p.y = b.y1;
        p.vy = Math.max(p.vy, 0);
        continue;
      }
      const left = p.x + HALF - b.x0;
      const right = b.x1 - (p.x - HALF);
      const back = p.z + HALF - b.z0;
      const front = b.z1 - (p.z - HALF);
      const least = Math.min(left, right, back, front);
      if (least === left) p.x -= left;
      else if (least === right) p.x += right;
      else if (least === back) p.z -= back;
      else p.z += front;
    }
  }

  private steer(input: Input, jumpPressed: boolean, dt: number): void {
    const p = this.player;
    if (p.lock > 0) {
      p.lock -= dt;
    } else {
      const [x, z] = [input.mx * SPEED * p.speed, input.mz * SPEED * p.speed];
      const blend = (rate: typeof GAIN) => Math.min(1, (p.grounded ? rate.ground : rate.air) * dt);
      const wanted = Math.hypot(x, z);
      const [ux, uz] = wanted > 0 ? [x / wanted, z / wanted] : [0, 0];
      const along = p.vx * ux + p.vz * uz;
      // Speed across the wanted direction is braked too, so that a corner is not taken wide.
      const keep = 1 - blend(BRAKE);
      const slowing = along < 0 || wanted < along * 0.9;
      const next = along + (wanted - along) * blend(slowing ? BRAKE : GAIN);
      p.vx = (p.vx - along * ux) * keep + next * ux;
      p.vz = (p.vz - along * uz) * keep + next * uz;
    }
    const length = Math.hypot(input.mx, input.mz);
    if (length > 0.2) {
      p.fx = input.mx / length;
      p.fz = input.mz / length;
    }
    this.coyote = p.grounded ? COYOTE : this.coyote - dt;
    this.buffer = jumpPressed ? BUFFER : this.buffer - dt;
    if (this.buffer > 0 && this.coyote > 0) {
      p.vy = JUMP;
      p.grounded = false;
      p.ground = null;
      this.buffer = this.coyote = 0;
      this.emit("jump");
    }
    p.vy = Math.max(p.vy - GRAVITY * dt, -30);
  }

  private move(dt: number): void {
    const p = this.player;
    const farthest = Math.max(Math.abs(p.vx), Math.abs(p.vy), Math.abs(p.vz)) * dt;
    const steps = Math.max(1, Math.ceil(farthest / 0.3));
    const solids = this.solids();
    const wasGrounded = p.grounded;
    const fall = p.vy;
    p.grounded = false;
    p.ground = null;
    for (let i = 0; i < steps; i++) {
      this.moveAlong("x", (p.vx * dt) / steps, solids);
      this.moveAlong("z", (p.vz * dt) / steps, solids);
      this.moveUp((p.vy * dt) / steps, solids);
    }
    if (p.grounded && !wasGrounded && fall < -4) this.emit("land");
  }

  private moveAlong(
    axis: "x" | "z",
    delta: number,
    solids: { bounds: Bounds; box: Box | null }[],
  ): void {
    if (delta === 0) return;
    const p = this.player;
    p[axis] += delta;
    for (const { bounds: b } of solids) {
      if (!this.overlaps(b) || this.stepOnto(b, solids)) continue;
      const low = axis === "x" ? b.x0 : b.z0;
      const high = axis === "x" ? b.x1 : b.z1;
      p[axis] = delta > 0 ? low - HALF : high + HALF;
      const v = axis === "x" ? "vx" : "vz";
      if (p.lock > 0 && p.bounce) {
        p[v] = -p[v];
        this.emit("wall");
      } else {
        p[v] = 0;
      }
      return;
    }
  }

  /** Steps up a ledge too low to be worth a jump. */
  private stepOnto(ledge: Bounds, solids: { bounds: Bounds }[]): boolean {
    const p = this.player;
    const { y } = p;
    if (ledge.y1 - y > STEP || p.vy > 0) return false;
    p.y = ledge.y1;
    if (!solids.some((s) => this.overlaps(s.bounds))) return true;
    p.y = y;
    return false;
  }

  private moveUp(delta: number, solids: { bounds: Bounds; box: Box | null }[]): void {
    const p = this.player;
    p.y += delta;
    for (const { bounds: b, box } of solids) {
      if (!this.overlaps(b)) continue;
      if (delta <= 0) {
        p.y = b.y1;
        p.grounded = true;
        p.ground = box;
      } else {
        p.y = b.y0 - HEIGHT;
      }
      p.vy = 0;
    }
  }

  private near(v: Vec, reach: number): boolean {
    const p = this.player;
    return Math.hypot(v.x - p.x, v.y - (p.y + HALF), v.z - p.z) < reach;
  }

  private touch(): void {
    const { level, player: p } = this;
    for (const b of level.boxes) {
      if (!b.hurt || !b.visible || !this.overlaps(boundsOf(b))) continue;
      const away = Math.hypot(p.x - b.x, p.z - b.z) || 1;
      this.hurt(b.hurt, ((p.x - b.x) / away) * 9, ((p.z - b.z) / away) * 9);
    }
    for (const bit of level.bits) {
      if (bit.taken || !this.near(bit, 1.15)) continue;
      bit.taken = true;
      this.emit(this.bitsTaken === level.bits.length ? "byte" : "bit");
    }
    for (const spark of level.sparks) {
      if (spark.taken || !this.near(spark, 1.1)) continue;
      spark.taken = true;
      p.charge = Math.min(MAX_CHARGE, p.charge + 35);
      this.emit("spark");
    }
    for (const c of level.checkpoints) {
      if (c.reached || !p.grounded) continue;
      if (Math.abs(p.x - c.x) > c.halfWidth || Math.abs(p.z - c.z) > 1.2) continue;
      if (Math.abs(p.y - c.y) > 1.5) continue;
      c.reached = true;
      this.spawn = { x: c.x, y: c.y + 0.05, z: c.z };
      this.saved = structuredClone(level.save());
      p.charge = MAX_CHARGE;
      this.emit("checkpoint");
    }
    if (this.near(level.exit, 1.7)) {
      this.cleared = true;
      this.emit("clear");
    }
  }
}
