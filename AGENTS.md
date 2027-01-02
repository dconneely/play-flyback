# Agent instructions

`README.md` describes the game, its controls and its commands. `docs/spec.md` gives the rules for a
level, the hardware behind each one and the structure of the code.
`docs/research/0001-how-the-machines-loaded-a-game.md` gives the evidence for the loading screens
and sounds. Update each in the same commit as a change to what it describes.

## Constraints

- **Keep the simulation separate.** Nothing under `src/sim/` may import three.js, use the page, or
  read a clock or random number. The level tests depend on the same controls always giving the same
  result.
- **Base each power on documented hardware behaviour.** The rules are in `docs/spec.md`.
- **Include no ROMs, commercial software, photographs or copied artwork.** The levels, tunes,
  lettering and models are made for this game. Put the notice for any third-party material in
  `public/third-party-notices.txt`, which the build publishes.
- **Make no request to another site.** The game is a static page with no server. Progress and
  settings stay in `localStorage`, which may be unavailable or hold invalid data.
- **Keep paths relative.** `base` in `vite.config.ts` lets the built game be served from any folder.

## Checks

- `npm run test:levels` plays every level with scripted controls. It needs no installed packages,
  because the commit hook runs it in CI without any. Name its files `tests/*.test.ts`.
- `npm run test:clumsy` plays every level with human mistakes, in about a minute, and reports where
  the player dies. Run it after changing a level or the handling. Add `good` or `poor` for another
  skill, and part of a level's name, such as `zx81 b`, for that level only. It never fails, so read
  its output.
- `npm run test:browser` checks the types, builds the game and opens it in Edge or Chrome, after
  `npm ci --ignore-scripts`. Name its files `tests/browser/*.spec.ts`. The tests read what the game
  announces to screen readers. They do not judge appearance or sound, so also look at a visible
  change in a browser.
- `prek run --all-files` runs the hooks. `.github/workflows/ci.yml` runs them on pull requests and
  on `main`, except `check-pii`, `gitleaks` and `actionlint`. It scans the history with Gitleaks
  instead. Run `actionlint` locally before merging a change to a workflow.
- Do not merge an update of the `typos` hook to a tag with a package name in it, such as
  `varcon-core-v5.0.8`. It belongs to another package in that repository.

## Deployment

A push to `main` runs `.github/workflows/pages.yml`. It calls `ci.yml`, and publishes `dist` only if
every check there passes. Put a file that the site needs in `public/`, and never publish the whole
repository.

## Documentation

Log each change that players can see in `CHANGELOG.md`, in the same commit, under the date it is
published. Leave out internal changes.

Files in `docs/` follow doc-kit's names: `spec.md` for behaviour, `research/NNNN-title.md` for a
sourced finding, which states its confidence, and `plan/README.md` for open work. The rest of
doc-kit, such as its map, is not adopted, because `README.md` and this file show where things
belong.
