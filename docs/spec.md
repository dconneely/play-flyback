# Flyback specification

This document is for someone changing the game. It gives the rules that the levels follow, the
hardware behaviour behind each one, and the structure of the code.

## Premise

A cathode ray tube that is switched off leaves a bright dot in the middle of the screen. The player
is that dot, loose in a bedroom after bedtime. The bedroom joins the levels, and it is a level
itself: every 24 seconds or so there are footsteps on the landing, the door opens, and a dot
standing in the light is caught. Being caught returns the dot to a safe place and costs no progress.

## Rules for a level

Each machine has two levels. The code and this document call them side A and side B throughout, but
the player sees the names in `parts` in `src/machines.ts`, which suit how each machine got its
games.

1. The power comes from documented behaviour of the machine, not from its brand or its games.
2. The power has a cost or a limit that also comes from the hardware.
3. Side A teaches the power, then combines it with one hazard at a time. Side B combines everything
   and adds a new use of the same power.
4. The picture uses the machine's own palette and line count.
5. The display states what the player needs in order to plan but cannot see: the time left on a
   gate, the distance of the beam behind, the course of a serve, or the storeys above and below. The
   PCW8512's comes from the level's `chart`, and the others from its `status` or its drawing.
6. The sound uses no more voices than the machine had. The Atom and the PCW8512 had a one-bit
   speaker, so they have one, and a sound effect interrupts the tune.

## Machines

| Machine             | Hardware behaviour                                                                       | Power                                                                            |
| ------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Colour TV Game Mk 6 | One chip with no program. The ball rebounds at 20 or 40 degrees                          | SERVE: a dash straight ahead or at those angles, to beat the bats                |
| ZX81                | The processor generates the picture. FAST mode stops generating it                       | FAST: 2.5 times the speed with no picture, so the route must be learnt first     |
| Atom                | The colon is the exclusive-or operator in Atom BASIC                                     | PLOT: a block that is solid in empty space and a hole in anything solid          |
| VIC-20              | Every copy of a character on the screen shares one definition                            | REDEFINE: swaps the carried definition with that of every matching block         |
| Electron            | In modes 0 to 3 the display takes the RAM for 40 of 64 microseconds on each of 256 lines | MODE: colour at 49% speed shows the safe path, and two colours run at full speed |
| Master System       | Eight sprites are drawn on a line. Any more are dropped                                  | DECOY: adds a sprite early in the table, which drops the last guard on the line  |
| PCW8512             | A table in RAM, the roller RAM, says where each line of the picture comes from           | ROLL: moves every storey up by one, and the top storey comes back at the bottom  |

The Electron's 49% is 1 - (40 / 64) x (256 / 312), over the 312 lines of a frame.

These parts are invented for the game: the bats, guards and RAM packs that move by themselves, the
charge, and any effect of these behaviours on solid objects.

The bits in the side A levels are the ASCII codes of F, L, Y, B, A, C and K, in the order above.
Side B spells BEDTIME.

## Code

| Path              | Contents                                                                       |
| ----------------- | ------------------------------------------------------------------------------ |
| `src/sim/`        | The rules: a fixed 50 Hz step, collision and the levels. No drawing or browser |
| `src/render/`     | The picture: scenes, the display effects, the text and the menus               |
| `src/audio/`      | The tunes and sound effects, generated in the browser                          |
| `src/machines.ts` | Each machine's name, palette, line count, messages and voices                  |
| `src/main.ts`     | The sequence of screens, from the title to the ending                          |
| `tests/`          | Scripted players that finish each level through the ordinary controls          |
| `tests/browser/`  | Tests that open the built game in a browser                                    |
| `tests/clumsy/`   | Players who make mistakes, to find the places that are too hard                |

`src/audio/tape.ts` makes the sound of a tape from how each machine recorded a bit.
[How the machines loaded a game](research/0001-how-the-machines-loaded-a-game.md) gives the evidence
for that and for the loading screens.

The simulation has no random or clock input, so the same controls always give the same result. The
tests depend on this: a level that a scripted player finishes stays finished until the level or the
rules change.

The dot slows down faster than it speeds up, so that it stops close to where the controls are let
go. At a corner it loses its old direction at the same quick rate. `src/input.ts` starts a key at
about a third of full speed, so that a tap is a small nudge, except during a jump. It also gives a
stick finer control near its middle. Neither changes the top speed.

`src/sim/ghost.ts` keeps where the player was, five times a second, and the quickest run of each
level is stored with the progress. It is played back from those places, not from the controls, so a
change to a level does not break it.

The picture is drawn in this order:

1. The scene, at the machine's line count multiplied by the PICTURE setting.
2. Reduction to the machine's palette, with an ordered dither and the glow left from the last frame.
3. The tube: its curve, scan lines, halo and static. Scan lines fade out when the display has fewer
   than about three pixels for each.

The STATIC AND FLASHES setting must cover anything that flashes more than twice a second, because
flashing can cause seizures. In a level, ask `lit` in `src/render/world.ts` whether to draw
something that blinks. It always says yes when the setting is off, so show the same information
another way.

### The bedroom

The bedroom is drawn differently from the levels. Its solid parts are plain boxes in
`src/sim/levels/bedroom.ts`, and a model is drawn in place of each:

- `src/render/machines3d.ts` has the seven machines.
- `src/render/furniture.ts` has the furniture, and `src/render/toys.ts` the toys.
- `src/render/shapes.ts` has the shapes that they share. Its `bake` joins everything that never
  moves into a few meshes with one picture between them, because drawing each part on its own is
  slow.

The room's models are built on the first visit and kept, so a model cannot depend on progress.
Whatever changes, such as the signs and power lights, is added in `src/render/room.ts`.

To add an object, add a box with a new colour name, then a function of that name to `FURNITURE`. The
model should nearly fill its box, as the box is what hides the dot from the light of the door.

### Add or change a level

1. Write the level in `src/sim/levels/` with the `Plan` builder from `src/sim/plan.ts`. A level
   needs eight bits, in the order of the letter's binary digits.
2. For a new machine, add its entry to `src/machines.ts`, `src/sim/levels/index.ts` and
   `src/sim/types.ts`, and its place to `src/sim/levels/bedroom.ts`.
3. Add a scripted player to `tests/` and run `npm run test:levels`.
4. Run `npm run test:clumsy`. Ease any section that kills a player of average skill in more than
   about 20% of tries.

In development, the browser console has `flyback.level("atom", "B")` to start a level directly and
`flyback.room()` to return to the bedroom.

### Simulated players

`tests/clumsy/` repeats the scripted players with late keys and poor aim, in one short section of a
level at a time. It also reports how much slower than the script a player can be before the charge
runs out. A script knows the way, so the ZX81's mazes have a second player, who knows only the
passages it has looked along.

The skill levels are guesses, not measurements of people, so use the results to compare sections and
versions. They do not show where a person misjudges depth or misunderstands what to do.
