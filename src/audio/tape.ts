/**
 * The sound of each machine's tapes, made from the way that it recorded bits. A real leader lasted
 * for seconds and a program for minutes: these keep the pitch and speed, and shorten the rest. The
 * sources are in
 * docs/research/0001-how-the-machines-loaded-a-game.md.
 */

import type { MachineId } from "../sim/types.ts";

/** One cycle of a wave, or a silence, as a length in seconds. */
interface Cycle {
  seconds: number;
  silent?: boolean;
}

const hertz = (frequency: number, count = 1): Cycle[] =>
  Array.from({ length: count }, () => ({ seconds: 1 / frequency }));

/** Bytes that vary as a program's do. The first few are the game's name. */
function* bytes(): Generator<number> {
  for (const char of "FLYBACK") yield char.charCodeAt(0);
  for (let n = 1; ; n = (n * 75 + 74) % 65537) yield n & 255;
}

const bits = (byte: number) => Array.from({ length: 8 }, (_, i) => (byte >> i) & 1);

/** Silence, then for each bit 4 or 9 pulses and a gap, as long as the ROM's loops take. */
function* zx81(seconds: number): Generator<Cycle> {
  yield { seconds: seconds * 0.3, silent: true };
  for (const byte of bytes()) {
    for (const bit of bits(byte).reverse()) {
      yield* hertz(1 / 300e-6, bit ? 9 : 4);
      yield { seconds: 1350e-6, silent: true };
    }
  }
}

/**
 * The VIC-20's lengths of pulse, measured on an American machine and scaled to the clock of a
 * British one. The leader's pulse is not quite as long as that of a 0.
 */
function* commodore(seconds: number): Generator<Cycle> {
  const [leader, short, medium, long] = [3115, 3207, 2195, 1643];
  yield* hertz(leader, Math.round(seconds * 0.3 * leader));
  for (const byte of bytes()) {
    const data = bits(byte);
    const parity = data.reduce((sum, bit) => sum ^ bit, 1);
    yield* [...hertz(long), ...hertz(medium)];
    for (const bit of [...data, parity]) {
      yield* bit ? [...hertz(medium), ...hertz(short)] : [...hertz(short), ...hertz(medium)];
    }
  }
}

/**
 * Acorn's: a 0 is 1200 Hz and a 1 is 2400 Hz, for as long as the speed gives. The leader is a run
 * of 2400 Hz, and there is another before each block.
 */
function* acorn(seconds: number, baud: number, blocks: number): Generator<Cycle> {
  const wave = (bit: number) => hertz(bit ? 2400 : 1200, ((bit ? 2 : 1) * 1200) / baud);
  const each = (seconds * (blocks > 1 ? 1 : 0.7)) / blocks;
  const leader = blocks > 1 ? each * 0.3 : seconds * 0.3;
  let spent = Infinity;
  for (const byte of bytes()) {
    if (spent >= each) {
      yield* hertz(2400, Math.round(leader * 2400));
      spent = blocks > 1 ? leader : 0;
    }
    for (const bit of [0, ...bits(byte), 1]) yield* wave(bit);
    spent += 10 / baud;
  }
}

/** Samples from -1 to 1, or null for a machine that had no tapes. */
export function tape(id: MachineId, seconds: number, rate: number): Float32Array | null {
  const cycles =
    id === "zx81"
      ? zx81(seconds)
      : id === "vic20"
        ? commodore(seconds)
        : id === "atom"
          ? acorn(seconds, 300, 1)
          : id === "electron"
            ? acorn(seconds, 1200, 11)
            : null;
  if (!cycles) return null;
  const samples = new Float32Array(Math.round(seconds * rate));
  // Acorn recorded something near a sine wave, and the others a square one.
  const round = id === "atom" || id === "electron";
  let start = 0;
  for (const { seconds: length, silent } of cycles) {
    const end = start + length;
    for (let i = Math.ceil(start * rate); i < end * rate && i < samples.length; i++) {
      const phase = (i / rate - start) / length;
      if (!silent) samples[i] = round ? Math.sin(phase * Math.PI * 2) : phase < 0.5 ? 1 : -1;
    }
    start = end;
    if (start >= seconds) break;
  }
  return samples;
}
