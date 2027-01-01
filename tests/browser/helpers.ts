/** Opens the built game in an installed browser, and reads what it announces to screen readers. */

import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import type { Browser, BrowserContextOptions, Page } from "playwright-core";
import { preview } from "vite";
import type { PreviewServer } from "vite";

/** Long, because a computer without a graphics card draws only a few frames a second. */
const TIMEOUT_MS = 30_000;
/** The second line of the introduction, by when a press ends it. */
const SECOND_LINE = '"LIGHTS OUT. AND SWITCH THAT TELLY OFF."';

async function launchBrowser(): Promise<Browser> {
  const { BROWSER_CHANNEL } = process.env;
  const channels = BROWSER_CHANNEL ? [BROWSER_CHANNEL] : ["msedge", "chrome"];
  const failures: string[] = [];
  for (const channel of channels) {
    try {
      // WebGL without a graphics card needs the flag
      return await chromium.launch({ channel, args: ["--enable-unsafe-swiftshader"] });
    } catch (failure) {
      failures.push(`${channel}: ${(failure as Error).message.split("\n")[0]}`);
    }
  }
  throw new Error(`No browser could be started.\n${failures.join("\n")}`);
}

export class Game {
  readonly page: Page;
  readonly problems: string[] = [];

  constructor(page: Page, origin: string) {
    this.page = page;
    page.on("pageerror", (error) => this.problems.push(`error: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") this.problems.push(`console: ${message.text()}`);
    });
    page.on("request", (request) => {
      const { protocol, origin: to } = new URL(request.url());
      if (to !== origin && protocol !== "data:" && protocol !== "blob:") {
        this.problems.push(`request: ${request.url()}`);
      }
    });
  }

  /** Waits until the game announces text that matches. */
  async says(expected: RegExp): Promise<void> {
    const spoken = this.page.locator("#spoken");
    const deadline = Date.now() + TIMEOUT_MS;
    for (;;) {
      const text = (await spoken.textContent()) ?? "";
      if (expected.test(text)) return;
      if (Date.now() > deadline) {
        assert.fail(
          [`Expected ${expected}, but the game says "${text}"`, ...this.problems].join("\n"),
        );
      }
      await this.page.waitForTimeout(50);
    }
  }

  /** Goes from the title to the bedroom. `press` is any key or tap. */
  async enterBedroom(press = () => this.page.keyboard.press("Enter")): Promise<void> {
    await this.says(/^Flyback\..* Press Enter to start\.$/);
    await press();
    await this.page.waitForFunction(
      (line) => document.querySelector("#spoken")!.textContent === line,
      SECOND_LINE,
    );
    await press();
    await this.page.waitForFunction(
      (line) => document.querySelector("#spoken")!.textContent !== line,
      SECOND_LINE,
    );
  }

  /** Opens the settings from the bedroom. */
  async openSettings(): Promise<void> {
    const { keyboard } = this.page;
    await keyboard.press("Escape");
    await this.says(/^PAUSED\..* CARRY ON$/);
    await keyboard.press("ArrowDown");
    await this.says(/^PAUSED\..* SETTINGS$/);
    await keyboard.press("Enter");
    await this.says(/^SETTINGS\. +PICTURE: /);
  }

  /** The number of different colours in the picture, without the text over it. */
  async colours(): Promise<number> {
    await this.page.addStyleTag({ content: "#display { visibility: hidden }" });
    const png = (await this.page.screenshot()).toString("base64");
    return this.page.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [image.width, image.height];
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      const { data: bytes } = context.getImageData(0, 0, image.width, image.height);
      return new Set(new Uint32Array(bytes.buffer)).size;
    }, png);
  }
}

let server: PreviewServer;
let browser: Browser;
let url: string;

before(async () => {
  const root = fileURLToPath(new URL("../..", import.meta.url));
  server = await preview({ root, logLevel: "error", preview: { host: "127.0.0.1", port: 0 } });
  url = server.resolvedUrls!.local[0];
  browser = await launchBrowser();
});

after(async () => {
  await browser?.close();
  await server?.close();
});

/**
 * Runs `body` with the game open in a browser profile of its own. The test also fails if the page
 * reports an error, or makes a request to another site.
 */
export function gameTest(
  name: string,
  body: (game: Game) => Promise<void>,
  context: BrowserContextOptions = {},
): void {
  test(name, { timeout: 4 * TIMEOUT_MS }, async () => {
    const profile = await browser.newContext({
      viewport: { width: 800, height: 500 },
      locale: "en-GB",
      ...context,
    });
    try {
      profile.setDefaultTimeout(TIMEOUT_MS);
      const game = new Game(await profile.newPage(), new URL(url).origin);
      await game.page.goto(url);
      await body(game);
      assert.deepEqual(game.problems, []);
    } finally {
      await profile.close();
    }
  });
}
