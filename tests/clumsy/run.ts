/**
 * Finds the places that are too hard, by playing every level many times with human mistakes:
 *
 *   npm run test:clumsy -- [good|average|poor] [part of a level's name]
 *
 * It reports and never fails. A scripted player knows the way, so the ZX81's mazes, where finding
 * the way is the difficulty, also get a player who does not.
 */

import { registerHooks } from "node:module";
import { availableParallelism } from "node:os";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import type { Sim } from "../../src/sim/sim.ts";
import { explore } from "./maze.ts";
import type { Visit } from "./maze.ts";
import { Keys, Luck, SKILLS } from "./skill.ts";
import type { SkillName } from "./skill.ts";

/** Seconds of clumsy play in each try, and the seconds after it in which a death still counts. */
const SECTION = 2.5;
const AFTER = 1.5;
const TRIES = 20;
const VISITS = 40;
const DRAIN = 1.5;
const SLOWER = [1.25, 1.5, 2, 2.5, 3, 4, 6];

interface Job {
  part: number;
  parts: number;
  skill: SkillName;
  only: string;
}

interface Section {
  level: string;
  from: number;
  died: number;
  hurt: number;
  stuck: number;
  places: number[];
}

interface Report {
  sections: Section[];
  /** How many times slower than the script a player can be before the charge runs out. */
  slack: { level: string; times: number }[];
  mazes: ({ side: "A" | "B" } & Visit)[];
}

class Over extends Error {}

async function work({ part, parts, skill: name, only }: Job): Promise<Report> {
  registerHooks({
    resolve: (specifier, context, next) =>
      specifier === "node:test"
        ? { url: new URL("./scripts.ts", import.meta.url).href, shortCircuit: true }
        : next(specifier, context),
  });
  const { scripts } = await import("./scripts.ts");
  const { hands } = await import("../bot.ts");
  const files = ["../side-a.test.ts", "../side-b.test.ts"];
  const levels: { level: string; body: () => void }[] = [];
  for (const [i, file] of files.entries()) {
    scripts.length = 0;
    await import(file);
    for (const s of scripts) levels.push({ level: `${s.name.split(":")[0].replace(/ B$/, "")} ${"AB"[i]}`, body: s.body });
  }

  const skill = SKILLS[name];
  const precise = { ...hands };
  const report: Report = { sections: [], slack: [], mazes: [] };
  let turn = 0;
  const mine = () => turn++ % parts === part;

  for (const [l, { level, body }] of levels.entries()) {
    if (!level.toLowerCase().includes(only)) continue;
    const track: number[] = [];
    let last: Sim | undefined;
    Object.assign(hands, precise, {
      after: (sim: Sim) => {
        last = sim;
        track.push(sim.forward);
      },
    });
    body();
    // Some tests show that a wrong way fails, and are of no use here.
    if (!last?.cleared) continue;
    const length = last.time;

    if (mine()) {
      const survives = (times: number) => {
        hands.after = (sim) => {
          if (sim.time < 0.03) sim.level.drain = (sim.level.drain ?? DRAIN) * times;
          if (sim.events.includes("die")) throw new Over();
        };
        try {
          body();
          return true;
        } catch {
          return false;
        }
      };
      const fails = SLOWER.findIndex((times) => !survives(times));
      report.slack.push({ level, times: fails < 0 ? 99 : (SLOWER[fails - 1] ?? 1) });
    }

    for (let from = 0.5; from < length - 1; from += SECTION) {
      if (!mine()) continue;
      const place = track[Math.round(from * 50)] ?? 0;
      const section: Section = { level, from: place, died: 0, hurt: 0, stuck: 0, places: [] };
      for (let i = 0; i < TRIES; i++) {
        const luck = new Luck(l * 1e5 + Math.round(from * 10) * 100 + i);
        const keys = new Keys(skill, luck);
        const now = (sim: Sim) => sim.time >= from && sim.time < from + SECTION;
        let hurt = false;
        let forward = 0;
        Object.assign(hands, {
          steer: (sim, input) => (now(sim) ? keys.press(input) : input),
          miss: (sim) => (now(sim) ? luck.normal() * skill.miss : 0),
          react: (sim) => (now(sim) ? Math.max(0, skill.react * (1 + luck.normal() / 4)) : 0),
          after: (sim) => {
            if (sim.time >= from && sim.events.includes("hurt")) hurt = true;
            if (sim.events.includes("die")) {
              section.died++;
              section.places.push(Math.round(forward));
              throw new Over();
            }
            forward = sim.forward;
            if (sim.time > from + SECTION + AFTER) throw new Over();
          },
        } satisfies typeof hands);
        try {
          body();
        } catch (error) {
          if (!(error instanceof Over)) section.stuck++;
        }
        if (hurt) section.hurt++;
      }
      report.sections.push(section);
    }
  }
  for (const side of ["A", "B"] as const) {
    if (!`zx81 ${side.toLowerCase()}`.includes(only)) continue;
    for (let i = 0; i < VISITS; i++) {
      if (mine()) report.mazes.push({ side, ...explore(side, skill, i) });
    }
  }
  return report;
}

async function main(): Promise<void> {
  const words = process.argv.slice(2);
  const skill = (words.find((w) => w in SKILLS) ?? "average") as SkillName;
  const only = words.filter((w) => !(w in SKILLS)).join(" ").toLowerCase();
  const parts = Math.max(1, availableParallelism() - 4);
  const reports = await Promise.all(
    Array.from(
      { length: parts },
      (_, part) =>
        new Promise<Report>((done, fail) => {
          const workerData: Job = { part, parts, skill, only };
          const worker = new Worker(new URL(import.meta.url), { workerData });
          worker.once("message", done).once("error", fail);
        }),
    ),
  );
  const sections = reports.flatMap((r) => r.sections);
  const share = (n: number, of = TRIES) => `${Math.round((n / of) * 100)}%`.padStart(4);

  console.log(`A player of ${skill} skill.\n\nSections that kill, from the worst:`);
  const deadly = sections.filter((s) => s.died > 1).sort((a, b) => b.died - a.died);
  for (const s of deadly) {
    const places = [...new Set(s.places)].sort((a, b) => a - b).join(", ");
    console.log(`  ${share(s.died)}  ${s.level}, from ${Math.round(s.from)}: dies at ${places}`);
  }
  if (!deadly.length) console.log("  none");

  console.log("\nSections where the script lost its place, which need a look by hand:");
  const stuck = sections.filter((s) => s.stuck > 1).sort((a, b) => b.stuck - a.stuck);
  for (const s of stuck) console.log(`  ${share(s.stuck)}  ${s.level}, from ${Math.round(s.from)}`);
  if (!stuck.length) console.log("  none");

  console.log("\nEach level: deaths expected in one run, sections with a hit, and how many times");
  console.log("slower than the script a player can be before the charge runs out:");
  const slack = reports.flatMap((r) => r.slack).sort((a, b) => a.level.localeCompare(b.level));
  for (const { level, times } of slack) {
    const own = sections.filter((s) => s.level === level);
    const died = own.reduce((sum, s) => sum + s.died, 0) / TRIES;
    const hurt = own.reduce((sum, s) => sum + s.hurt, 0);
    const pace = times === 99 ? `over ${SLOWER.at(-1)}` : String(times);
    console.log(
      `  ${level.padEnd(17)} ${died.toFixed(1)}  ${share(hurt, own.length * TRIES)}  ${pace}`,
    );
  }

  for (const side of ["A", "B"]) {
    const visits = reports.flatMap((r) => r.mazes).filter((v) => v.side === side);
    if (!visits.length) continue;
    const mean = (of: (v: Visit) => number) =>
      visits.reduce((sum, v) => sum + of(v), 0) / visits.length;
    console.log(
      `\nZX81 ${side}, not knowing the maze: caught ${mean((v) => v.caught).toFixed(1)} times and ` +
        `out of charge ${mean((v) => v.drained).toFixed(1)} times in a run of ` +
        `${Math.round(mean((v) => v.seconds))} s. Finished by ` +
        `${share(visits.filter((v) => v.finished).length, visits.length).trim()}.`,
    );
  }
}

if (isMainThread) await main();
else parentPort!.postMessage(await work(workerData as Job));
