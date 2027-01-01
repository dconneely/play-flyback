# How the machines loaded a game

**Confidence:** medium. The ZX81's timings are worked out from its ROM, but the British VIC-20's are
unconfirmed, and no sound has been checked against a real tape.

This note gives the evidence for the loading screens in `src/render/loading.ts` and the tape sounds
in `src/audio/tape.ts`. Read it before changing either. The numbers in brackets refer to the
[sources](#sources).

The game shortens every sequence to less than five seconds. It keeps the order of events, the
wording, and the pitch and speed of the data.

## Tape sounds

| Machine  | Before the data   | A 0                                  | A 1                             |
| -------- | ----------------- | ------------------------------------ | ------------------------------- |
| ZX81     | 5 seconds, silent | 4 pulses of 300 microseconds, a gap  | 9 pulses, then the same gap     |
| VIC-20   | A leader, 3115 Hz | A cycle at 3207 Hz, then one at 2195 | The same two in the other order |
| Atom     | A leader, 2400 Hz | 4 cycles at 1200 Hz                  | 8 cycles at 2400 Hz             |
| Electron | A leader, 2400 Hz | 1 cycle at 1200 Hz                   | 2 cycles at 2400 Hz             |

### ZX81

The manual tells the owner to listen to a recording [1, chapter 16, page 108]:

> Next come five seconds of silence, the beginning of the proper tape signal.

It then describes the program:

> Next come about six seconds of a very harsh high-pitched buzz, & at full volume this should be
> very unpleasantly loud. This is a recording of the program ...

The pulses are worked out from the ROM's `SAVE` routine at 02F6 to 033F [2, 3], with the instruction
times in the Z80 manual [4] and the clock of 3.25 MHz [5, page 7 of the scan]:

- Number of pulses: `SBC A,A`, `AND 05` and `ADD A,04` give 9 for a 1 and 4 for a 0.
- Length of a pulse: the signal is high for 492 clock periods and low for 483, which is 151 and 149
  microseconds.
- Gap after a bit: the loop at 033B runs 256 times. With the instructions around it, the signal
  stays low for about 1350 microseconds longer than between pulses.
- Silence before the data: 4,811 passes (12CB in hexadecimal) of the loop at 02FF take about 5.1
  seconds. This agrees with the manual. The comment in the printed disassembly, "a 6 second header"
  [2, page 5], does not.

### VIC-20

Heeb measured an American machine [6, page 275]:

> For the particular U.S. NTSC VIC we have tested, leader (or leader-0) cycles were of approximately
> 174 microseconds, 0 cycles were of approximately 169 microseconds, 1 cycles were of approximately
> 247 microseconds, and word marker cycles were of approximately 332 or 328 microseconds.

Two of these cycles make a dipole, which is one full wave. The same page gives the order:

> For a 0 data bit, the routines output two 0 cycles followed by two 1 cycles (a 0 dipole followed
> by a 1 dipole). For a 1 data bit, the routines put out a 1 dipole followed by a 0 dipole. For a
> word marker bit, a word marker dipole followed by a 1 dipole.

The game is set in Britain, so its figures are scaled by the ratio of the two clocks, 1.022 to 1.108
MHz. This assumes that the British ROM has the same timer values, which has not been checked.

### Atom

_Atomic Theory and Practice_ [7, chapter 19]:

> A logic 0 consists of 4 cycles of a 1.2 kHz tone, and a logic 1 consists of 8 cycles of a 2.4 kHz
> tone. Each byte of data is preceeded by a logic zero start bit, and is terminated by a logic 1
> stop bit. Each bit lasts for 3.33 mS, giving an operating speed of 300 bits/second.

### Electron

The service manual says that programs are recorded "at 1200 baud using the CUTS standard tones" [8].
CUTS is the standard that the Atom's manual describes, so at four times the speed a bit has a
quarter of the cycles. The _Advanced User Guide_ confirms this for a 1 [9, page 212]:

> 10 successive bits of high tone (i.e. 20 cycles of 2400Hz)

The user guide says that `SAVE` leaves a fixed gap between blocks [10, page 197]. The scan that was
read shows it as "9.6 seconds", which is probably a misread 0.6. The game has a short leader before
each block.

## Screens

| Machine       | What the source says                                                                                                                                            |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ZX81          | "everything being a black & white pattern"; the program part has "much broader, more defined lines"; it ends "with report 0/0" [1, page 109]                    |
| VIC-20        | `PRESS PLAY ON TAPE`, `SEARCHING`, `FOUND`, `LOADING`, `READY.` [11, page 111]                                                                                  |
| Atom          | `PLAY TAPE`, then "press any key to start" [7]                                                                                                                  |
| Electron      | `Searching`, `Loading`, then the name and "which block is being loaded at the moment" [10, chapter 4]; the block number is two hexadecimal digits [10, page 41] |
| PCW8256       | "a pattern of green and black horizontal lines on the screen for a short while" [12]                                                                            |
| Master System | "Never insert or remove a cartridge or Sega Card while the power is on" [13, page 10]                                                                           |
| MK 6          | No program to load. A hit is a "32ms pulse/976Hz tone" [14]                                                                                                     |

- VIC-20's `OK`: the user guide shows it after loading. The ROM prints it as soon as a button on the
  recorder is down [6, "Display PRESS PLAY ON TAPE"], and the game follows the ROM.
- PCW's lines: the manual does not say how the pattern grows. That the screen starts bright and
  black lines come down it is from owners' accounts [15].
- Master System: the manual says that the Sega logo appears first. The game leaves it out, as it is
  a trade mark.

## The PCW's beeper

MAME's driver describes "a fixed Hz tone which can be turned on/off" and sets it to 3750 Hz [16]. A
recording of the game Batman on a PCW8256 [17] shows what a game did with it.

A program that switches a fixed tone on and off hundreds of times a second should produce a rough
note that follows the switching rate. The game assumes this, and gives the PCW a tune with one
voice. Its notes are cleaner than this method would give. No document that confirms the method on a
PCW has been found.

## Not confirmed

- The timer values in the British VIC-20's ROM.
- The length of the Atom's and Electron's leaders. The pitch follows from the stop bit, a logic 1,
  which the Electron's hardware detects as the high tone.
- The noise of the PCW's disc drive. The user guide mentions only a gentle whirring.
- How closely any of the sounds match a recording: they have been checked by their timing, not
  against real tapes.

## Sources

Page numbers are the printed ones unless the text says otherwise. Many of these are scans, and
obvious scanning errors in the quotations have been corrected.

1. Steven Vickers, [_ZX81 BASIC Programming_][zx81], Sinclair Research, 1980.
2. Ian Logan and Frank O'Hara, [_The Complete Timex TS1000 & Sinclair ZX81 ROM Disassembly_][rom],
   Melbourne House, 1982.
3. [ZX81 ROM listing][listing], a clearer transcription of the same routine.
4. Zilog, [_Z80 CPU User Manual_, UM0080][z80].
5. Ian Logan, [_Understanding Your ZX81 ROM_][logan].
6. Dan Heeb, [_COMPUTE!'s VIC-20 and Commodore 64 Tool Kit: Kernal_][heeb], COMPUTE!
   Publications, 1985.
7. David Johnson-Davies, [_Atomic Theory and Practice_][atom], second edition, Acorn, 1980.
8. [_Acorn Electron Service Manual_][electron-service], Acorn Computers, 1984.
9. Adrian Dickens and Mark Holmes, [_The Advanced User Guide for the Acorn Electron_][electron-aug],
   Adder Publishing, 1984.
10. [_Acorn Electron User Guide_][electron], Acorn Computers, 1983.
11. [_Personal Computing on the VIC-20_][vic], fifth edition, Commodore, 1982. This is an American
    printing.
12. [_PCW8256/8512 User Guide_][pcw], Amstrad, 1985, introductory section, page 14 of the scan.
13. [_Sega Master System Instruction Manual_][sega], Sega, 1986. This is the American edition.
14. General Instrument, [_GIMINI TV Game Circuits_][gimini], 1978, AY-3-8500 pin functions.
15. [PCW start-up discussion][cpcwiki], CPCWiki forum. A secondary source.
16. [PCW driver][mame], MAME. A secondary source.
17. Resurrection Retro, [Batman on an Amstrad PCW 8256][batman], YouTube, 2022.

[zx81]:
  https://archive.org/download/World_of_Spectrum_June_2017_Mirror/World%20of%20Spectrum%20June%202017%20Mirror.zip/World%20of%20Spectrum%20June%202017%20Mirror/sinclair/books/z/ZX81BASICProgramming.pdf
[rom]:
  https://archive.org/download/complete-timex-ts1000-sinclair-zx81-rom-disassembly/CompleteTimexTS1000SinclairZX81ROMDisassemblyThe_text.pdf
[listing]: https://gist.github.com/0xcafed00d/94989b94a1261fe73370bd2af309c8d3
[z80]: http://www.z80.info/zip/z80cpu_um.pdf
[logan]: https://archive.org/download/understanding-your-zx81-rom/UnderstandingYourZX81ROM_text.pdf
[heeb]:
  https://archive.org/download/COMPUTEs_VIC-20_and_Commodore_64_Tool_Kit_Kernal_1985_COMPUTE_Publications_a/COMPUTEs_VIC-20_and_Commodore_64_Tool_Kit_Kernal_1985_COMPUTE_Publications_a_text.pdf
[atom]: https://archive.org/download/atomic_theory_and_practice/ATAP_Hoglet_20220811-V3.pdf
[electron-service]: https://archive.org/download/acorn-electron-sm/Acorn_ElectronSM.pdf
[electron-aug]:
  https://archive.org/download/acorn-electron-advanced-user-guide/Electron%20Advanced%20User%20Guide.pdf
[electron]:
  https://archive.org/download/acorn-electron-user-guide/Acorn%20Electron%20User%20Guide_text.pdf
[vic]:
  https://archive.org/download/Personal_Computing_On_The_VIC-20_1982_Commodore/Personal_Computing_On_The_VIC-20_1982_Commodore_text.pdf
[pcw]:
  https://archive.org/download/Amstrad_PCW8256-8512_User_Guide_1985_AMSOFT/Amstrad_PCW8256-8512_User_Guide_1985_AMSOFT_text.pdf
[sega]:
  https://archive.org/download/Master_System_Instruction_Manual_1986_Sega_US/Master_System_Instruction_Manual_1986_Sega_US_text.pdf
[gimini]:
  https://ftp.mirrorservice.org/sites/www.bitsavers.org/components/gi/_dataBooks/GIMINI_TV_Game_Circuits_197801.pdf
[cpcwiki]: https://www.cpcwiki.eu/forum/index.php?msg=171337
[mame]: https://raw.githubusercontent.com/mamedev/mame/master/src/mame/amstrad/pcw.cpp
[batman]: https://www.youtube.com/shorts/y27vFvRbByw
