# Flyback

Flyback is a 3D platform game for the browser, set in a child's bedroom on a school night in the
1980s. The television has been switched off, and you are the white dot left on its screen. Seven
machines are plugged in around the room. Enter each one, get through it, and bring the picture back.

Each machine has its own level and its own power, and each power comes from how the real hardware
worked.

The game is a static page and has no server.

Open it at <https://flyback.davidconneely.com/>.

**The game contains static and flashing images.** They start turned off if your device is set to
reduce motion. To turn them off yourself, pause in the bedroom, choose SETTINGS, then STATIC AND
FLASHES. Pressing FAST in the ZX81 levels still blanks the whole picture, and a few things still
blink slowly, less than twice a second.

## Run it

Node.js 24 or later is required.

```sh
npm ci
npm run dev
```

Open the address that Vite prints. To make a copy for a web server, run `npm run build` and serve
the `dist` directory.

## Play it

The aim is to bring the television's picture back. Finish the first level of all seven machines,
then climb into the television. In each level, reach the exit before your charge runs out.

| Action          | Keyboard and mouse                    | Gamepad (standard layout) | Touch             |
| --------------- | ------------------------------------- | ------------------------- | ----------------- |
| Move            | W, A, S, D or the arrow keys          | Left stick or D-pad       | Drag on the left  |
| Jump            | Space or J                            | A                         | JUMP              |
| Use the power   | E, Enter, K or the left mouse button  | X or right trigger        | The named button  |
| Turn the camera | Z and C, or drag with the right mouse | Right stick               | Not available     |
| Pause           | Escape or P                           | Start                     | Pause, at the top |

- In the bedroom, stand beside a machine and use the power to plug in.
- When you hear footsteps, keep something between you and the door until it closes.
- In a level, the bar at the top left is your charge. It runs down, and sparks restore it.
- Finishing the first level of a machine unlocks its second, which is harder. They are called
  whatever suits the machine: SIDE A and SIDE B are only for those that load from cassettes.
- Once you have finished a level, your quickest run plays beside you as an outline of the dot.
- The television shows how far you have got: each machine beaten brings back more of its picture.
- Each level hides eight bits, which make one letter. The letters from the seven machines spell a
  word for the first levels and another for the second.

The settings are in the pause menu. PICTURE changes the resolution, and STATIC AND FLASHES turns
those effects and the shaking of the picture off. BEST RUN BESIDE YOU hides the outline.

## Privacy

- GitHub Pages hosts the game, and logs the IP addresses of visitors.
- The game sends nothing anywhere. Progress and settings are kept in the browser's local storage.

## Work on it

| Command                | Result                                       |
| ---------------------- | -------------------------------------------- |
| `npm run dev`          | Runs the game with live reload               |
| `npm test`             | Runs the level tests, then the browser tests |
| `npm run test:levels`  | Plays every level with scripted controls     |
| `npm run test:clumsy`  | Reports the places that are too hard         |
| `npm run test:browser` | Builds the game, then checks it in a browser |
| `npm run typecheck`    | Checks the types                             |
| `npm run build`        | Checks the types and writes `dist`           |

The browser tests use an installed Microsoft Edge or Google Chrome, without a window. Set
`BROWSER_CHANNEL` to `msedge` or `chrome` to choose the browser.

[The specification](docs/spec.md) describes the levels, the hardware behind them and the structure
of the code. [How the machines loaded a game](docs/research/0001-how-the-machines-loaded-a-game.md)
has the sources for the loading screens and sounds. [CHANGELOG.md](CHANGELOG.md) lists what has
changed.

[prek](https://github.com/j178/prek) runs the checks on each commit. Install it with
[Gitleaks](https://github.com/gitleaks/gitleaks) and
[actionlint](https://github.com/rhysd/actionlint), then run `prek install`.

## Credits

- The Atom's colours are from MAME (BSD-3-Clause, copyright Nathan Woods), and the 3D library is
  three.js (MIT). Their notices are in [third-party-notices.txt](public/third-party-notices.txt),
  which the build copies to `dist`.
- The levels, tunes and lettering are original. The game contains no ROMs or commercial software.
- The machines and toys in the bedroom were modelled for this game. Photographs were used only as a
  reference and are not included.

The names and designs of the machines and toys belong to their owners, who have no connection with
this game.

## Licence

MIT. See [LICENCE](LICENCE).
