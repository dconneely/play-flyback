/** The built game starts, draws, and keeps its settings, in a real browser. */

import assert from "node:assert/strict";
import { gameTest } from "./helpers.ts";

gameTest("the title and the bedroom are drawn", async (game) => {
  await game.says(/^Flyback\. CONTAINS STATIC AND FLASHES\..* Press Enter to start\.$/);
  assert.ok((await game.colours()) > 10, "the title has a picture behind it");
  await game.enterBedroom();
  // The picture grows back from a dot
  await game.page.waitForTimeout(2000);
  assert.ok((await game.colours()) > 100, "the bedroom is drawn");
});

gameTest("the pause menu opens and closes", async (game) => {
  const { keyboard } = game.page;
  await game.enterBedroom();
  await keyboard.press("Escape");
  await game.says(/^PAUSED\..* CARRY ON$/);
  await keyboard.press("Enter");
  await game.says(/^(?!PAUSED)/);
});

gameTest("a setting is kept when the page is loaded again", async (game) => {
  const { keyboard } = game.page;
  const chooseMusic = async () => {
    await game.enterBedroom();
    await game.openSettings();
    await keyboard.press("ArrowDown");
    await game.says(/ VOLUME: 7$/);
    await keyboard.press("ArrowDown");
  };
  await chooseMusic();
  await game.says(/ MUSIC: ON$/);
  await keyboard.press("Enter");
  await game.says(/ MUSIC: OFF$/);

  await game.page.reload();
  await chooseMusic();
  await game.says(/ MUSIC: OFF$/);
});

gameTest(
  "flashes start off, without a warning, for a player who asks for less motion",
  async (game) => {
    await game.says(/^Flyback\. Press Enter to start\.$/);
    await game.enterBedroom();
    await game.openSettings();
    for (const next of [/ VOLUME: 7$/, / MUSIC: ON$/, / STATIC AND FLASHES: OFF$/]) {
      await game.page.keyboard.press("ArrowDown");
      await game.says(next);
    }
  },
  { reducedMotion: "reduce" },
);

gameTest(
  "a phone can start and pause the game by touch",
  async (game) => {
    const { touchscreen } = game.page;
    await game.enterBedroom(() => touchscreen.tap(195, 500));
    await touchscreen.tap(195, 28);
    await game.says(/^PAUSED\..* MOVE: DRAG ON THE LEFT .* CARRY ON$/);
  },
  { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
);
