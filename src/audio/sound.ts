/**
 * Sound, made only of what each machine could make: square waves and noise, in as many voices as
 * its chip had. The MK 6's three tones have the frequencies of its data sheet.
 */

import type { Machine, WorldId } from "../machines.ts";
import type { Noise } from "../render/loading.ts";
import type { EventName, MachineId, Side } from "../sim/types.ts";
import { tape } from "./tape.ts";

type Note = [frequency: number, seconds: number];

/** Tunes written for this game: semitones above the root, eight steps to a bar, `.` for a rest. */
interface Tune {
  root: number;
  step: number;
  lead: string;
  bass: string;
  chords: number[][];
}

const TUNES: Partial<Record<WorldId, Tune>> = {
  zx81: {
    root: 98,
    step: 0.17,
    lead: "0.3.7.6.0.3.8.7.0.3.a.8.7.6.3.2.",
    bass: "0...0...8...7...",
    chords: [
      [0, 3, 7],
      [0, 3, 8],
    ],
  },
  atom: {
    root: 130.8,
    step: 0.16,
    lead: "0.7.c.7.3.7.a.7.5.8.c.8.7.b.e.b.",
    bass: "",
    chords: [],
  },
  vic20: {
    root: 146.8,
    step: 0.125,
    lead: "c.e.g...e.c.9...a.c.e...d.b.7...c.e.g.c.g.e.c...a.9.7.5.4.2.0...",
    bass: "0.0.7.0.9.9.4.9.5.5.c.5.7.7.2.7.",
    chords: [
      [0, 4, 7],
      [9, 12, 16],
      [5, 9, 12],
      [7, 11, 14],
    ],
  },
  electron: {
    root: 110,
    step: 0.11,
    lead: "0c7c0c7c3f7f3f7f8f3f8f3fac5cac5c",
    bass: "",
    chords: [],
  },
  mastersys: {
    root: 130.8,
    step: 0.12,
    lead: "7.7.c...b.c.e...c.b.9...7.9.b.c.e.e.g...f.e.d...e.c.9.b.c.......",
    bass: "0.0.c.0.0.0.c.0.9.9.4.9.5.5.7.7.",
    chords: [
      [0, 4, 7],
      [0, 4, 7],
      [9, 12, 16],
      [5, 9, 14],
    ],
  },
  pcw: {
    root: 98,
    step: 0.21,
    lead: "0...7...3...2...0...8...7.......",
    bass: "",
    chords: [],
  },
};

const pitch = (root: number, semitones: number) => root * 2 ** (semitones / 12);

export class Sound {
  volume = 0.7;
  music = true;
  private context: AudioContext | null = null;
  private out: GainNode | null = null;
  private hiss: AudioBuffer | null = null;
  private world: WorldId = "bedroom";
  private machine: Machine | null = null;
  private side: Side = "A";
  private next = 0;
  private step = 0;
  private busy = 0;
  /** What the noises of loading go through, so that they can be cut short. */
  private deck: GainNode | null = null;

  /** Browsers allow sound only after the player has done something. */
  start(): void {
    if (this.context) {
      void this.context.resume();
      return;
    }
    const context = new AudioContext();
    this.context = context;
    this.out = context.createGain();
    // A small television's loudspeaker.
    const speaker = context.createBiquadFilter();
    speaker.type = "lowpass";
    speaker.frequency.value = 6500;
    const thin = context.createBiquadFilter();
    thin.type = "highpass";
    thin.frequency.value = 90;
    this.out.connect(thin).connect(speaker).connect(context.destination);
    this.hiss = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = this.hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() < 0.5 ? -1 : 1;
    this.next = context.currentTime + 0.1;
  }

  enter(world: WorldId, machine: Machine | null, side: Side): void {
    this.deck?.disconnect();
    this.deck = null;
    this.world = world;
    this.machine = machine;
    this.side = side;
    this.step = 0;
    if (this.context) this.next = this.context.currentTime + 0.3;
  }

  /** Voices for music. Side B of the ZX81 has the three voices of an add-on sound board. */
  private get voices(): number {
    if (this.world === "zx81") return this.side === "B" ? 3 : 0;
    return this.machine?.voices ?? 0;
  }

  update(playing: boolean): void {
    const { context, out } = this;
    if (!context || !out) return;
    out.gain.setTargetAtTime(this.volume, context.currentTime, 0.03);
    const tune = TUNES[this.world];
    if (!playing || !this.music || !tune || this.voices === 0) {
      this.next = Math.max(this.next, context.currentTime + 0.05);
      return;
    }
    while (this.next < context.currentTime + 0.12) {
      this.playStep(tune, this.next);
      this.next += tune.step;
      this.step++;
    }
  }

  private playStep(tune: Tune, at: number): void {
    const { step, voices } = this;
    const note = (line: string) => parseInt(line[step % line.length], 36);
    const lead = note(tune.lead);
    // With one voice, the tune gives way to a sound effect, as it had to.
    if (!Number.isNaN(lead) && (voices > 1 || at > this.busy)) {
      this.tone(pitch(tune.root * 2, lead), at, tune.step * 0.8, voices > 1 ? 0.05 : 0.035);
    }
    if (voices < 3) return;
    const bass = note(tune.bass);
    if (!Number.isNaN(bass)) this.tone(pitch(tune.root / 2, bass), at, tune.step * 0.9, 0.06);
    const chord = tune.chords[Math.floor(step / 8) % tune.chords.length];
    this.tone(pitch(tune.root, chord[step % chord.length]), at, tune.step * 0.6, 0.025);
    if (this.machine?.noise && step % 4 === 2) this.noise(at, 0.04, 0.05);
  }

  play(event: EventName): void {
    const { context } = this;
    if (!context) return;
    const now = context.currentTime;
    if (this.world === "mk6" && this.playMk6(event)) return;
    const run = (notes: Note[], volume = 0.09) => {
      let at = now;
      for (const [frequency, seconds] of notes) {
        if (frequency > 0) this.tone(frequency, at, seconds, volume);
        at += seconds;
      }
      this.busy = at;
    };
    switch (event) {
      case "jump":
        return this.sweep(220, 520, 0.12, 0.07);
      case "spring":
        return this.sweep(160, 1100, 0.35, 0.09);
      case "land":
        return this.sweep(140, 70, 0.06, 0.08);
      case "bit":
        return run([
          [880, 0.05],
          [1320, 0.08],
        ]);
      case "byte":
        return run([
          [523, 0.08],
          [659, 0.08],
          [784, 0.08],
          [1047, 0.08],
          [1319, 0.2],
        ]);
      case "spark":
        return this.sweep(500, 1500, 0.18, 0.07);
      case "checkpoint":
        return run([
          [660, 0.07],
          [660, 0.07],
          [990, 0.14],
        ]);
      case "hurt":
        return this.noise(now, 0.18, 0.12);
      case "die":
        this.sweep(700, 40, 0.7, 0.1);
        return this.noise(now, 0.3, 0.07);
      case "clear":
        return run([
          [392, 0.1],
          [523, 0.1],
          [659, 0.1],
          [784, 0.2],
          [659, 0.1],
          [1047, 0.4],
        ]);
      case "power":
      case "decoy":
        return run([
          [330, 0.04],
          [660, 0.06],
        ]);
      case "deny":
        return run([[110, 0.1]]);
      case "mode":
        return run([
          [1200, 0.02],
          [300, 0.05],
        ]);
      case "gate":
        return this.sweep(120, 260, 0.25, 0.08);
      case "roll":
        return this.sweep(90, 180, 0.5, 0.08);
      case "drop":
        return this.sweep(900, 200, 0.12, 0.06);
      case "step":
        return this.world === "bedroom"
          ? this.sweep(80, 45, 0.09, 0.2)
          : this.sweep(200, 190, 0.03, 0.03);
      default:
        return;
    }
  }

  /** The chip's tones: 976 Hz for a bat, 488 Hz for a boundary, 1950 Hz for a score, 32 ms each. */
  private playMk6(event: EventName): boolean {
    const tones: Partial<Record<EventName, number>> = {
      bat: 976,
      hurt: 976,
      power: 976,
      jump: 488,
      wall: 488,
      gate: 488,
      score: 1950,
      bit: 1950,
      byte: 1950,
      spark: 1950,
      checkpoint: 1950,
    };
    const frequency = tones[event];
    if (frequency && this.context) this.tone(frequency, this.context.currentTime, 0.032, 0.12);
    return event !== "die" && event !== "clear";
  }

  /** A key press while a load command is typed. */
  key(): void {
    if (this.context) this.tone(1400, this.context.currentTime, 0.012, 0.05);
  }

  /** The noises of a machine as it loads. */
  load(noise: Noise, seconds: number, id: MachineId): void {
    const { context, out } = this;
    if (!context || !out) return;
    if (noise === "key") return this.key();
    const now = context.currentTime;
    if (noise === "bat") return this.tone(976, now, 0.032, 0.08);
    if (!this.deck) {
      this.deck = context.createGain();
      this.deck.connect(out);
    }
    const { deck } = this;
    if (noise === "click") {
      this.noise(now, 0.05, 0.14, deck);
      for (const [i, f] of [523, 784, 1047].entries()) {
        this.tone(f, now + 0.25 + i * 0.12, i === 2 ? 0.4 : 0.11, 0.05, deck);
      }
    } else if (noise === "disc") {
      // The motor, and the head as it steps from track to track.
      this.noise(now, seconds, 0.012, deck);
      for (let t = 0.1; t < seconds; t += 0.15) this.tone(95, now + t, 0.02, 0.07, deck);
    } else {
      const samples = tape(id, seconds, context.sampleRate);
      if (!samples) return;
      const buffer = context.createBuffer(1, samples.length, context.sampleRate);
      buffer.getChannelData(0).set(samples);
      const source = context.createBufferSource();
      source.buffer = buffer;
      const gain = context.createGain();
      gain.gain.value = 0.03;
      source.connect(gain).connect(deck);
      source.start(now);
    }
  }

  /** The set's line whistle dying away. */
  switchOff(): void {
    this.sweep(2200, 60, 0.9, 0.05);
  }

  private tone(
    frequency: number,
    at: number,
    seconds: number,
    volume: number,
    to = this.out,
  ): void {
    this.voice(
      at,
      seconds,
      volume,
      (o) => {
        o.frequency.value = frequency;
      },
      to,
    );
  }

  private sweep(from: number, to: number, seconds: number, volume: number): void {
    const at = this.context?.currentTime ?? 0;
    this.busy = at + seconds;
    this.voice(at, seconds, volume, (o) => {
      // In steps, as a program changing a register would.
      for (let i = 0; i <= 12; i++) {
        o.frequency.setValueAtTime(from * (to / from) ** (i / 12), at + (seconds * i) / 12);
      }
    });
  }

  private voice(
    at: number,
    seconds: number,
    volume: number,
    tune: (o: OscillatorNode) => void,
    out = this.out,
  ): void {
    const { context } = this;
    if (!context || !out) return;
    const oscillator = context.createOscillator();
    oscillator.type = "square";
    tune(oscillator);
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.setValueAtTime(volume, at + seconds * 0.85);
    gain.gain.linearRampToValueAtTime(0, at + seconds);
    oscillator.connect(gain).connect(out);
    oscillator.start(at);
    oscillator.stop(at + seconds + 0.01);
  }

  private noise(at: number, seconds: number, volume: number, out = this.out): void {
    const { context, hiss } = this;
    if (!context || !out || !hiss) return;
    const source = context.createBufferSource();
    source.buffer = hiss;
    source.loop = true;
    source.playbackRate.value = 0.35;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.linearRampToValueAtTime(0, at + seconds);
    source.connect(gain).connect(out);
    source.start(at, Math.random() * 0.5);
    source.stop(at + seconds);
  }
}
