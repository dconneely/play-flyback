/** The game: which scene is showing, the menus over it, and the loop that runs both. */

import { Sound } from "./audio/sound.ts";
import { Controls, names, touchButtons } from "./input.ts";
import { BEDROOM_LOOK, machine, MACHINES } from "./machines.ts";
import type { Look, Machine } from "./machines.ts";
import { balanced, LINE, textWidth } from "./render/font.ts";
import { Hud } from "./render/hud.ts";
import type { Item, Menu } from "./render/hud.ts";
import { Loading } from "./render/loading.ts";
import { RoomView } from "./render/room.ts";
import { Screen } from "./render/screen.ts";
import { WorldView } from "./render/world.ts";
import { keyOf, load, record, store } from "./save.ts";
import { Recorder } from "./sim/ghost.ts";
import { bedroom } from "./sim/levels/bedroom.ts";
import type { BedroomLevel } from "./sim/levels/bedroom.ts";
import { LEVELS } from "./sim/levels/index.ts";
import { DT, Sim } from "./sim/sim.ts";
import type { MachineId, Side } from "./sim/types.ts";

type Mode = "title" | "intro" | "room" | "loading" | "level" | "result" | "ending";

const INTRO = [
  "A SCHOOL NIGHT, SOME TIME IN THE 1980S.",
  '"LIGHTS OUT. AND SWITCH THAT TELLY OFF."',
  "YOU SWITCH IT OFF. THE PICTURE SHRINKS TO A DOT.",
  "THE DOT DOES NOT GO OUT. THE DOT IS YOU.",
  "GET THROUGH ALL SEVEN MACHINES, AND THE PICTURE COMES BACK.",
];
const INTRO_SECONDS = 3;
const ENDING_SECONDS = 2.5;
/** How long a hint stays. The pause menu repeats it. */
const HINT_SECONDS = 9;

const saved = load();
const screen = new Screen(document.querySelector<HTMLCanvasElement>("#picture")!);
const hud = new Hud(
  document.querySelector<HTMLCanvasElement>("#display")!,
  document.querySelector<HTMLElement>("#spoken")!,
);
const controls = new Controls(document.querySelector<HTMLElement>("#display")!);
const sound = new Sound();

let mode: Mode = "title";
let menu: Menu | null = null;
let sim: Sim;
let view: WorldView;
let playing: { machine: Machine; side: Side } | null = null;
let lastMachine: MachineId | undefined;
let clock = 0;
let since = 0;
let owed = 0;
let caption = { text: "", until: 0 };
let hinted = { text: "", at: 0 };
let loading: Loading;
let endingTurn = -1;
let recorder = new Recorder();
/** The bedroom, made during the title so that the first visit starts at once. */
let waiting: { next: Sim; nextView: RoomView } | null = null;

const beaten = (side: Side) =>
  new Set(MACHINES.filter((m) => saved.best[keyOf(m.id, side)]).map((m) => m.id));
const allBeaten = () => beaten("A").size === MACHINES.length;

function setMode(next: Mode): void {
  mode = next;
  since = 0;
  owed = 0;
}

function tune(look: Look, mono = false): void {
  screen.detail = saved.detail;
  screen.tune({
    lines: look.lines,
    pixelWidth: look.pixelWidth,
    palette: mono && look.monoPalette ? look.monoPalette : look.palette,
    levels: look.levels ?? 0,
    dither: look.dither,
    persistence: look.persistence,
    grain: look.grain ?? 1,
    smooth: look === BEDROOM_LOOK,
  });
}

/** Changes the scene to a view that has been built. */
function show(next: Sim, nextView: WorldView): void {
  view?.dispose();
  sim = next;
  view = nextView;
  screen.blank = false;
  hinted = { text: "", at: 0 };
}

function makeRoom(): { next: Sim; nextView: RoomView } {
  const next = new Sim(bedroom({ at: lastMachine, open: allBeaten() }));
  return { next, nextView: new RoomView(next, beaten("A"), beaten("B")).build() };
}

function enterRoom(): void {
  const { next, nextView } = (mode === "intro" && waiting) || makeRoom();
  waiting = null;
  show(next, nextView);
  playing = null;
  tune(BEDROOM_LOOK);
  sound.enter("bedroom", null, "A");
  setMode("room");
  if (allBeaten() && !saved.finished) {
    say("EVERY MACHINE IS BEATEN. THE TELEVISION IS WARMING UP. CLIMB BACK IN", 8);
  }
}

function enterLevel(id: MachineId, side: Side): void {
  const chosen = machine(id);
  playing = { machine: chosen, side };
  lastMachine = id;
  loading = new Loading(chosen, side);
  menu = null;
  setMode("loading");
}

function startLevel(): void {
  const { machine: m, side } = playing!;
  const next = new Sim(LEVELS[m.id](side));
  const nextView = new WorldView(next, m.look, m.id).build();
  const ghost = saved.ghosts[keyOf(m.id, side)];
  if (saved.ghost && ghost) nextView.haunt(ghost.path);
  recorder = new Recorder();
  show(next, nextView);
  tune(m.look);
  sound.enter(m.id, m, side);
  setMode("level");
  say(m.fact, 5);
}

function say(text: string, seconds: number): void {
  caption = { text, until: clock + seconds };
}

const clockText = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, "0")}`;

function open(title: string, lines: string[], items: Item[], back?: () => void): void {
  menu = {
    title,
    lines,
    items,
    chosen: Math.max(
      0,
      items.findIndex((i) => !i.disabled),
    ),
    back,
  };
}

function close(): void {
  menu = null;
  controls.release();
}

function sideText(id: MachineId, side: Side): string {
  const best = saved.best[keyOf(id, side)];
  const part = machine(id).parts[side];
  if (!best) return part;
  return `${part}  ${clockText(best.time)}  ${best.bits}/8 BITS`;
}

function machineMenu(id: MachineId): void {
  const m = machine(id);
  const locked = !saved.best[keyOf(id, "A")];
  open(
    m.name,
    [m.fact, ""],
    [
      { text: sideText(id, "A"), run: () => enterLevel(id, "A") },
      {
        text: locked ? `${m.parts.B}  (FINISH ${m.parts.A} FIRST)` : sideText(id, "B"),
        run: () => enterLevel(id, "B"),
        disabled: locked,
      },
      { text: "UNPLUG", run: close },
    ],
    close,
  );
}

function settingsMenu(back: () => void): void {
  const leads = { 1: "AERIAL LEAD (AUTHENTIC)", 2: "MONITOR LEAD", 3: "MODERN" } as const;
  const change = (apply: () => void) => () => {
    const { chosen } = menu!;
    apply();
    store(saved);
    tune(playing && mode === "level" ? playing.machine.look : BEDROOM_LOOK, sim.level.mono);
    settingsMenu(back);
    menu!.chosen = chosen;
  };
  open(
    "SETTINGS",
    [],
    [
      {
        text: `PICTURE: ${leads[saved.detail]}`,
        run: change(() => {
          saved.detail = ((saved.detail % 3) + 1) as 1 | 2 | 3;
        }),
      },
      {
        text: `VOLUME: ${Math.round(saved.volume * 10)}`,
        run: change(() => {
          saved.volume = saved.volume >= 0.99 ? 0 : Math.round(saved.volume * 10 + 1) / 10;
        }),
      },
      {
        text: `MUSIC: ${saved.music ? "ON" : "OFF"}`,
        run: change(() => {
          saved.music = !saved.music;
        }),
      },
      {
        text: `STATIC AND FLASHES: ${saved.flicker ? "ON" : "OFF"}`,
        run: change(() => {
          saved.flicker = !saved.flicker;
        }),
      },
      {
        text: `BEST RUN BESIDE YOU: ${saved.ghost ? "ON" : "OFF"}`,
        run: change(() => {
          saved.ghost = !saved.ghost;
        }),
      },
      { text: "DONE", run: back },
    ],
    back,
  );
}

function pauseMenu(): void {
  const n = names(controls.device);
  const items: Item[] = [{ text: "CARRY ON", run: close }];
  if (playing) {
    const { machine: m, side } = playing;
    items.push(
      { text: "START AGAIN", run: () => enterLevel(m.id, side) },
      {
        text: "BACK TO THE BEDROOM",
        run: () => {
          close();
          enterRoom();
        },
      },
    );
  }
  items.push({ text: "SETTINGS", run: () => settingsMenu(pauseMenu) });
  const hint = playing ? hintHere() : "";
  const lines = [
    ...(hint ? [hint, ""] : []),
    ...(playing
      ? []
      : ["FINISH THE FIRST LEVEL OF ALL SEVEN MACHINES TO BRING THE PICTURE BACK", ""]),
    `MOVE: ${n.move}`,
    `${n.jump}: JUMP   ${n.power}: ${playing?.machine.power ?? "PLUG IN"}`,
    ...(n.turn ? [`${n.turn}: TURN THE CAMERA`] : []),
  ];
  open("PAUSED", lines, items, close);
}

/** The level's advice for this part of it, in terms of the controls in use. */
function hintHere(): string {
  const n = names(controls.device);
  const f = sim.forward;
  return (sim.level.hints.findLast((h) => f >= h.from && f < h.to)?.text ?? "")
    .replace("{POWER}", n.power)
    .replace("{JUMP}", n.jump)
    .replace("WASD OR THE ARROWS", n.move);
}

function finishLevel(): void {
  const { machine: m, side } = playing!;
  const { bitsTaken: bits, time, deaths } = sim;
  const old = saved.best[keyOf(m.id, side)];
  const first = side === "A" && !old;
  record(saved, m.id, side, { time, bits, deaths }, recorder.path);
  setMode("result");
  const letter = m.letters[side];
  const lines = [
    `TIME ${clockText(time)}   LOST ${deaths}   BITS ${bits}/8`,
    ...(old ? [time < old.time ? "A NEW BEST TIME" : `BEST TIME ${clockText(old.time)}`] : []),
    bits === 8 ? `THE BYTE SPELLS "${letter}"` : "FIND ALL EIGHT BITS TO READ THE BYTE",
    ...(!old && saved.ghost ? ["NEXT TIME, THIS RUN PLAYS BESIDE YOU"] : []),
    "",
    word("A"),
    word("B"),
  ];
  const leave = () => {
    close();
    enterRoom();
  };
  const items: Item[] = [{ text: "BACK TO THE BEDROOM", run: leave }];
  if (side === "A") items.push({ text: `GO ON TO ${m.parts.B}`, run: () => enterLevel(m.id, "B") });
  items.push({ text: "PLAY AGAIN", run: () => enterLevel(m.id, side) });
  open(first && allBeaten() ? "THE LAST ONE" : "LOADED", lines, items, leave);
}

/** The letters found on one side of every machine, with gaps for the rest. */
function word(side: Side): string {
  return MACHINES.map((m) =>
    (saved.best[keyOf(m.id, side)]?.bits ?? 0) === 8 ? m.letters[side] : "-",
  ).join(" ");
}

function finishGame(): void {
  saved.finished = true;
  store(saved);
  sound.play("clear");
  endingTurn = -1;
  setMode("ending");
}

function stepSim(dt: number): void {
  owed = Math.min(owed + dt, 0.2);
  while (owed >= DT) {
    owed -= DT;
    view.remember();
    const mono = sim.level.mono;
    sim.step(controls.read(view.yaw));
    if (sim.level.mono !== mono) tune(playing!.machine.look, sim.level.mono);
    for (const e of sim.events) sound.play(e);
    view.react(sim.events);
    if (mode === "level") recorder.add(sim.time, sim.player);
    if (sim.events.includes("die")) {
      hinted.at = clock;
      say(mode === "room" ? '"BACK TO BED, YOU."' : playing!.machine.error, 1.6);
    }
    if (sim.events.includes("byte") && playing) {
      say(`BYTE COMPLETE: "${playing.machine.letters[playing.side]}"`, 2.5);
    }
    if (sim.cleared) {
      if (mode === "level") finishLevel();
      else finishGame();
      return;
    }
    if (mode === "room") {
      const level = sim.level as BedroomLevel;
      if (level.chosen) {
        machineMenu(level.chosen);
        level.chosen = null;
        return;
      }
    }
  }
}

/** Whether something that blinks is showing: always, if the player has turned flashes off. */
function lit(rate: number): boolean {
  return !saved.flicker || Math.floor(clock * rate) % 2 === 0;
}

function drawStatus(): void {
  const s = hud.scale;
  const n = names(controls.device);
  const edge = 14 * s;
  const { level } = sim;
  if (mode === "level") {
    const m = playing!.machine;
    hud.charge(sim.player.charge, edge, edge, lit(6));
    hud.byte(level.bits, m.letters[playing!.side], hud.width - edge, edge);
    const status = level.status(sim);
    const low = edge + 15 * s;
    hud.panel(edge - 3 * s, low - 3 * s, textWidth(status, s) + 6 * s, 13 * s);
    hud.text(status, edge, low);
    const time = clockText(sim.time);
    const right = hud.width - edge - textWidth(time, s);
    hud.panel(right - 3 * s, low - 3 * s, textWidth(time, s) + 5 * s, 13 * s);
    hud.text(time, right, low);
    const chart = level.chart?.(sim);
    if (chart) hud.chart(chart, edge, low + 17 * s, lit(4));
  }
  if (mode === "room") {
    const [what, side] = allBeaten()
      ? (["SECOND LEVELS BEATEN", "B"] as const)
      : (["MACHINES BEATEN", "A"] as const);
    const count = `${what} ${beaten(side).size}/${MACHINES.length}`;
    hud.panel(edge - 3 * s, edge - 3 * s, textWidth(count, s) + 6 * s, 13 * s);
    hud.text(count, edge, edge);
  }
  let hint = hintHere();
  if (hint !== hinted.text) hinted = { text: hint, at: clock };
  if (clock > hinted.at + HINT_SECONDS) hint = "";
  if (mode === "room") {
    const room = level as BedroomLevel;
    if (room.near) hint = `${machine(room.near).name}: PRESS ${n.power} TO PLUG IN`;
    else if (room.phase !== "quiet") {
      hint = room.seen
        ? "FOOTSTEPS! PUT SOMETHING BETWEEN YOU AND THE DOOR"
        : "HIDDEN FROM THE DOOR. KEEP STILL";
    }
  }
  if (controls.device === "touch") drawTouch();
  if (clock < caption.until)
    hud.caption(caption.text, Math.min(hud.height * 0.24, edge + 36 * s), "#ffe34d");
  // A small screen has room for one at a time.
  if (hint && !(controls.device === "touch" && clock < caption.until)) {
    const up = controls.device === "touch" ? hud.height * 0.16 : hud.height - 30 * s;
    hud.caption(hint, up);
  }
  hud.say(clock < caption.until ? caption.text : hint);
}

function drawTouch(): void {
  const { jump, power, pause, r } = touchButtons(hud.width, hud.height);
  const c = hud.context;
  c.fillStyle = "rgba(0, 0, 0, 0.5)";
  c.fillRect(pause.x - 18, pause.y - 14, 36, 28);
  c.fillStyle = "#ffffff";
  c.fillRect(pause.x - 7, pause.y - 8, 5, 16);
  c.fillRect(pause.x + 2, pause.y - 8, 5, 16);
  c.strokeStyle = "rgba(255, 255, 255, 0.7)";
  c.lineWidth = 2;
  for (const [b, text] of [
    [jump, "JUMP"],
    [power, playing?.machine.power ?? "PLUG IN"],
  ] as const) {
    c.fillStyle = "rgba(0, 0, 0, 0.35)";
    c.beginPath();
    c.arc(b.x, b.y, r, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    hud.text(text, b.x - textWidth(text, 1.5) / 2, b.y - 5, "#ffffff", 1.5);
  }
  const { stick } = controls;
  if (!stick) return;
  c.beginPath();
  c.arc(stick.x, stick.y, 50, 0, Math.PI * 2);
  c.stroke();
}

const FLASH_WARNING = "CONTAINS STATIC AND FLASHES. TO TURN THEM OFF, PAUSE AND CHOOSE SETTINGS";

function drawTitle(): void {
  const s = hud.scale;
  const big = Math.max(3, Math.floor(hud.width / 60));
  const y = hud.height * 0.26;
  hud.panel(0, 0, hud.width, hud.height, 0.62);
  hud.centred("FLYBACK", y + big, "#1a34ff", big);
  hud.centred("FLYBACK", y, "#ffffff", big);
  hud.centred("SEVEN MACHINES. ONE DOT. PAST YOUR BEDTIME.", y + 11 * big, "#ffe34d");
  if (Math.floor(clock * 1.6) % 2 === 0) {
    hud.centred("PRESS ANY KEY OR TAP TO SWITCH OFF", hud.height * 0.72);
  }
  hud.centred(`${word("A")}     ${word("B")}`, hud.height * 0.72 + LINE * 2 * s, "#8a8a8a");
  if (saved.flicker) {
    const top = hud.height * 0.72 + LINE * 4.5 * s;
    const columns = Math.min(52, Math.floor((hud.width * 0.9) / (6 * s)));
    balanced(FLASH_WARNING, columns).forEach((line, i) => hud.centred(line, top + i * LINE * s));
  }
  hud.say(`Flyback. ${saved.flicker ? `${FLASH_WARNING}. ` : ""}Press Enter to start.`);
}

function drawLoading(dt: number): void {
  const noises = loading.update(dt);
  if (noises === null || (since > 0.3 && pressed())) {
    startLevel();
    return;
  }
  for (const { noise, seconds } of noises) sound.load(noise, seconds, playing!.machine.id);
  loading.draw(hud, saved.flicker);
}

/** The picture comes back: every machine in turn, as the camera goes round. */
function showEnding(dt: number): void {
  const turn = Math.floor(since / ENDING_SECONDS);
  if (turn !== endingTurn) {
    endingTurn = turn;
    const m = MACHINES[turn % MACHINES.length];
    const next = new Sim(LEVELS[m.id](turn < MACHINES.length ? "A" : "B"));
    show(next, new WorldView(next, m.look, m.id).build());
    tune(m.look);
  }
  view.yaw += dt * 0.25;
}

function drawEnding(): void {
  const s = hud.scale;
  hud.panel(0, 0, hud.width, hud.height, Math.min(0.6, since * 0.2));
  const lines = [
    "THE DOT BECOMES A LINE. THE LINE BECOMES A PICTURE.",
    "",
    `FIRST LEVELS   ${word("A")}`,
    `SECOND LEVELS  ${word("B")}`,
    "",
    "DOWNSTAIRS, SOMEONE SAYS: DID YOU HEAR THE TELLY?",
    "",
    "GOODNIGHT.",
  ];
  lines.forEach((line, i) => {
    if (since > 1.5 + i * 0.7) hud.centred(line, hud.height * 0.25 + i * LINE * 1.7 * s);
  });
  hud.say(lines.join(" "));
}

/** Input for the scenes that wait for any press. */
function pressed(): boolean {
  return controls.actions.length > 0 || controls.taps.length > 0;
}

function useMenu(): void {
  if (!menu) return;
  const move = (by: number) => {
    const { items } = menu!;
    do menu!.chosen = (menu!.chosen + by + items.length) % items.length;
    while (items[menu!.chosen].disabled);
    controls.pointer = { x: -1, y: -1 };
  };
  for (const action of controls.actions) {
    if (!menu) return;
    if (action === "up") move(-1);
    if (action === "down") move(1);
    if (action === "accept") {
      sound.key();
      menu.items[menu.chosen].run();
      return;
    }
    if (action === "back" && menu.back) {
      menu.back();
      return;
    }
  }
  for (const tap of controls.taps) {
    const item = menu?.items[hud.itemAt(tap.y)];
    if (!item || item.disabled) continue;
    sound.key();
    item.run();
    return;
  }
}

function update(dt: number): void {
  clock += dt;
  since += dt;
  controls.poll();
  controls.playing = !menu && (mode === "level" || mode === "room");
  if (pressed()) sound.start();
  hud.clear();

  if (!waiting && ((mode === "title" && since > 0.6) || (mode === "intro" && since > 1.2))) {
    waiting = makeRoom();
    screen.warm(waiting.nextView.scene, waiting.nextView.camera);
  }
  if (mode === "title") {
    if (pressed()) {
      sound.switchOff();
      setMode("intro");
    }
  } else if (mode === "intro") {
    if (since > INTRO.length * INTRO_SECONDS || (since > 0.8 && pressed())) enterRoom();
  } else if (mode === "ending") {
    showEnding(dt);
    if (since > 8 && pressed()) enterRoom();
  } else if (menu) {
    useMenu();
  } else if ((mode === "level" || mode === "room") && controls.actions.includes("back")) {
    pauseMenu();
  }

  const running = !menu && (mode === "level" || mode === "room");
  if (running) {
    view.yaw += controls.turn(dt);
    stepSim(dt);
  }
  sound.volume = saved.volume;
  sound.music = saved.music;
  sound.update(running);

  // Switching off for the introduction, and on again when a scene starts.
  if (mode === "intro") screen.collapse = Math.min(1, since / 0.9);
  else if (mode === "ending") screen.collapse = Math.max(0, 1 - since / 1.6);
  else screen.collapse = Math.max(0, screen.collapse - dt * 2.2);
  const rough = saved.flicker ? 1 : 0;
  screen.noise = mode === "level" && since < 0.35 ? rough * (1 - since / 0.35) : 0;
  if (sim.dead > 0) screen.noise = rough * 0.35 * Math.min(1, sim.dead);
  screen.blank = mode === "level" && !menu && (sim.level.blank ?? false);
  if (mode !== "loading") {
    view.flashes = saved.flicker;
    view.update(Math.min(1, owed / DT), dt, clock);
    screen.render(view.scene, view.camera, saved.flicker ? clock : 0);
  }

  if (mode === "title") drawTitle();
  else if (mode === "loading") drawLoading(dt);
  else if (mode === "ending") drawEnding();
  else if (mode === "intro") {
    const line = INTRO[Math.min(INTRO.length - 1, Math.floor(since / INTRO_SECONDS))];
    hud.centred(line, hud.height * 0.7);
    hud.say(line);
  } else if (!menu) drawStatus();
  if (menu) hud.menu(menu, controls.pointer);
  controls.actions = [];
  controls.taps = [];
}

function titlePicture(): void {
  // Any world will do behind the title: this one is the most colourful.
  const m = machine("vic20");
  const next = new Sim(LEVELS.vic20("A"));
  show(next, new WorldView(next, m.look, m.id).build());
  tune(m.look);
}

window.addEventListener("resize", () => {
  screen.resize();
  hud.resize();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && !menu && (mode === "level" || mode === "room")) pauseMenu();
});

titlePicture();
let last = performance.now();
screen.renderer.setAnimationLoop((now: number) => {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  update(dt);
});

if (import.meta.env.DEV) {
  // For looking at a scene directly while developing.
  Object.assign(window, {
    flyback: {
      level: (id: MachineId, side: Side = "A") => {
        playing = { machine: machine(id), side };
        startLevel();
      },
      room: enterRoom,
      saved,
      screen,
      finish: finishGame,
      draw: () => screen.render(view.scene, view.camera, clock),
      get sim() {
        return sim;
      },
      get view() {
        return view;
      },
    },
  });
}
