/** Keyboard, mouse, gamepad and touch, reduced to one set of controls. */

export type Action = "up" | "down" | "left" | "right" | "accept" | "back";

const MOVES: Record<string, [number, number]> = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};
// Shift is not used: Windows offers Sticky Keys when it is pressed repeatedly.
const POWER = ["KeyE", "Enter", "KeyK"];
const JUMP = ["Space", "KeyJ"];
const ACTIONS: Record<string, Action> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  Enter: "accept",
  Space: "accept",
  KeyE: "accept",
  Escape: "back",
  KeyP: "back",
};

/** A key starts at this share of full speed and reaches it after so many steps, so a tap is a nudge. */
export const NUDGE = 0.35;
export const NUDGE_STEPS = 10;

/** The speed for how far a stick is pushed: none near the middle, then fine control of low speeds. */
export function eased(push: number): number {
  const DEAD = 0.15;
  return Math.min(1, Math.max(0, (push - DEAD) / (1 - DEAD))) ** 1.5;
}

export type Device = "keys" | "pad" | "touch";

interface Stick {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export class Controls {
  device: Device = "keys";
  /** Menu actions since the last look. */
  actions: Action[] = [];
  /** Presses on the picture since the last look, in page pixels. */
  taps: { x: number; y: number }[] = [];
  pointer = { x: -1, y: -1 };
  /** Whether the mouse and touch play the game rather than a menu. */
  playing = false;
  stick: Stick | null = null;
  private readonly held = new Set<string>();
  /** Pressed since the last look, so that a tap shorter than a frame still counts. */
  private jumpTapped = false;
  private powerTapped = false;
  private readonly buttons = new Map<number, "jump" | "power">();
  private mousePower = false;
  private turning = false;
  private turned = 0;
  private padBefore: boolean[] = [];
  /** Steps of the simulation for which a movement key has been held. */
  private steps = 0;

  constructor(target: HTMLElement) {
    window.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code in MOVES || JUMP.includes(e.code) || e.code === "Enter") e.preventDefault();
      if (!e.repeat) {
        this.device = "keys";
        this.held.add(e.code);
        if (this.playing) this.tap(JUMP.includes(e.code), POWER.includes(e.code));
        if (e.code in ACTIONS) this.actions.push(ACTIONS[e.code]);
      }
    });
    window.addEventListener("keyup", (e) => this.held.delete(e.code));
    window.addEventListener("blur", () => this.release());
    target.addEventListener("contextmenu", (e) => e.preventDefault());
    target.addEventListener("pointerdown", (e) => this.down(e));
    target.addEventListener("pointermove", (e) => this.moved(e));
    for (const name of ["pointerup", "pointercancel"] as const) {
      target.addEventListener(name, (e) => this.up(e));
    }
  }

  private tap(jump: boolean, power: boolean): void {
    this.jumpTapped ||= jump;
    this.powerTapped ||= power;
  }

  release(): void {
    this.jumpTapped = this.powerTapped = false;
    this.held.clear();
    this.buttons.clear();
    this.stick = null;
    this.mousePower = this.turning = false;
  }

  private down(e: PointerEvent): void {
    const touch = e.pointerType === "touch";
    this.device = touch ? "touch" : "keys";
    this.pointer = { x: e.clientX, y: e.clientY };
    this.taps.push({ x: e.clientX, y: e.clientY });
    if (!this.playing) return;
    if (!touch) {
      if (e.button === 0) {
        this.mousePower = true;
        this.tap(false, true);
      }
      if (e.button === 2) this.turning = true;
      return;
    }
    const { innerWidth: w, innerHeight: h } = window;
    const { pause } = touchButtons(w, h);
    if (Math.hypot(e.clientX - pause.x, e.clientY - pause.y) < 32) {
      this.actions.push("back");
    } else if (e.clientX < w / 2) {
      this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    } else {
      const { jump, power } = touchButtons(w, h);
      const to = (b: { x: number; y: number }) => Math.hypot(e.clientX - b.x, e.clientY - b.y);
      const name = to(jump) < to(power) ? "jump" : "power";
      this.buttons.set(e.pointerId, name);
      this.tap(name === "jump", name === "power");
    }
  }

  private moved(e: PointerEvent): void {
    this.pointer = { x: e.clientX, y: e.clientY };
    if (this.turning) this.turned -= e.movementX * 0.005;
    if (this.stick?.id === e.pointerId) {
      this.stick.dx = (e.clientX - this.stick.x) / 50;
      this.stick.dy = (e.clientY - this.stick.y) / 50;
    }
  }

  private up(e: PointerEvent): void {
    this.buttons.delete(e.pointerId);
    if (this.stick?.id === e.pointerId) this.stick = null;
    if (e.pointerType === "touch") return;
    if (e.button === 0) this.mousePower = false;
    if (e.button === 2) this.turning = false;
  }

  /** Reads the gamepad, once a frame. */
  poll(): void {
    const pad = navigator.getGamepads().find((p) => p?.connected);
    if (!pad) return;
    const now = pad.buttons.map((b) => b.pressed);
    const map: [number, Action][] = [
      [12, "up"],
      [13, "down"],
      [14, "left"],
      [15, "right"],
      [0, "accept"],
      [9, "back"],
    ];
    for (const [button, action] of map) {
      if (now[button] && !this.padBefore[button]) this.actions.push(action);
    }
    if (now.some(Boolean)) this.device = "pad";
    this.padBefore = now;
  }

  /** The turn asked of the camera since the last look, in radians. */
  turn(dt: number): number {
    const key = (this.held.has("KeyZ") ? 1 : 0) - (this.held.has("KeyC") ? 1 : 0);
    const pad = this.pad?.axes[2] ?? 0;
    const turn = this.turned + (key - (Math.abs(pad) > 0.2 ? pad : 0)) * 2.2 * dt;
    this.turned = 0;
    return turn;
  }

  private get pad(): Gamepad | null {
    return navigator.getGamepads().find((p) => p?.connected) ?? null;
  }

  /** The controls for one step of the simulation, with movement relative to the camera. */
  read(yaw: number): { mx: number; mz: number; jump: boolean; power: boolean } {
    let x = 0;
    let ahead = 0;
    for (const code of this.held) {
      if (!(code in MOVES)) continue;
      x += MOVES[code][0];
      ahead += MOVES[code][1];
    }
    const { pad } = this;
    if (pad) {
      x += (pad.buttons[15]?.pressed ? 1 : 0) - (pad.buttons[14]?.pressed ? 1 : 0);
      ahead += (pad.buttons[12]?.pressed ? 1 : 0) - (pad.buttons[13]?.pressed ? 1 : 0);
    }
    const touched = [...this.buttons.values()];
    const any = (codes: string[]) => codes.some((c) => this.held.has(c));
    const { jumpTapped, powerTapped } = this;
    this.jumpTapped = this.powerTapped = false;
    const jump =
      jumpTapped || any(JUMP) || touched.includes("jump") || Boolean(pad?.buttons[0]?.pressed);
    // A jump is at full speed from the start, or it would fall short from a standstill.
    this.steps = jump ? NUDGE_STEPS : x || ahead ? this.steps + 1 : 0;
    const pace = Math.min(1, NUDGE + ((1 - NUDGE) * this.steps) / NUDGE_STEPS);
    const keyed = Math.max(1, Math.hypot(x, ahead));
    x *= pace / keyed;
    ahead *= pace / keyed;
    const push = (dx: number, dy: number) => {
      const far = Math.hypot(dx, dy);
      if (!far) return;
      x += (dx / far) * eased(far);
      ahead -= (dy / far) * eased(far);
    };
    if (pad) push(pad.axes[0], pad.axes[1]);
    if (this.stick) push(this.stick.dx, this.stick.dy);
    const length = Math.max(1, Math.hypot(x, ahead));
    x /= length;
    ahead /= length;
    return {
      mx: x * Math.cos(yaw) - ahead * Math.sin(yaw),
      mz: -x * Math.sin(yaw) - ahead * Math.cos(yaw),
      jump,
      power:
        powerTapped ||
        any(POWER) ||
        this.mousePower ||
        touched.includes("power") ||
        Boolean(pad?.buttons[2]?.pressed || pad?.buttons[7]?.pressed),
    };
  }
}

/** Where the touch buttons are, in page pixels. */
export function touchButtons(w: number, h: number) {
  const r = Math.min(46, w * 0.11);
  return {
    r,
    jump: { x: w - r * 1.5, y: h - r * 1.7 },
    power: { x: w - r * 3.8, y: h - r * 2.2 },
    pause: { x: w / 2, y: 28 },
  };
}

/** What the controls are called on the device in use. */
export function names(device: Device): { power: string; jump: string; move: string; turn: string } {
  if (device === "pad")
    return { power: "X", jump: "A", move: "THE STICK", turn: "THE RIGHT STICK" };
  if (device === "touch")
    return { power: "POWER", jump: "JUMP", move: "DRAG ON THE LEFT", turn: "" };
  return { power: "E", jump: "SPACE", move: "WASD OR THE ARROWS", turn: "Z AND C, OR RIGHT DRAG" };
}
