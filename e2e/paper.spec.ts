import { expect, type Page, test } from "@playwright/test";
import { SETTINGS } from "../src/content/settings-words";
import { ACROSS } from "../src/render/paper";
import { step } from "../src/sim/game";
import { seedRng } from "../src/sim/rng";
import type { Game } from "../src/sim/state";
import { asOpened } from "./open";
import { goTo, SCREENS, type Screen } from "./screens";

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.setViewportSize({ width: 1024, height: 700 });
});
test.afterEach(() => expect(errors).toEqual([]));

const choose = (page: Page, some: object) =>
  page.addInitScript(
    (text) => localStorage.setItem("sea-farer:settings", text),
    JSON.stringify(some),
  );

/** What words were on before there was any texture: #f3e9d0. */
const PLAIN = [243, 233, 208] as const;

interface Words {
  says: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Where there are words with nothing between them and the sheet they are on, as far as they can be
 * seen, with everything that scrolls this far down, from 0 to 1. Words under another sheet, or under
 * its torn edge, can't be read whatever they are on, so that much of them doesn't count.
 */
const words = (page: Page, down: number) =>
  page.evaluate((down) => {
    const sheet = ".card, .modal:not(.deep), .paper, .battle";
    const root = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body;
    for (const el of [root, ...root.querySelectorAll("*")])
      if (el.scrollHeight > el.clientHeight)
        el.scrollTop = down * (el.scrollHeight - el.clientHeight);
    const found: Words[] = [];
    // A notice lets the mouse through, but not the eye.
    const solid = document.createElement("style");
    solid.textContent = "* { pointer-events: auto !important; }";
    document.head.append(solid);
    /** What is left of a box beside another that lies over it: above, below, and to either side. */
    const less = (p: Omit<Words, "says">, c: DOMRect): Omit<Words, "says">[] => {
      const [right, bottom] = [p.x + p.width, p.y + p.height];
      if (p.x >= c.right || right <= c.left || p.y >= c.bottom || bottom <= c.top) return [p];
      const from = Math.max(p.y, Math.floor(c.top));
      const to = Math.min(bottom, Math.ceil(c.bottom));
      const [left, past] = [Math.floor(c.left), Math.ceil(c.right)];
      return [
        { ...p, height: from - p.y },
        { ...p, y: to, height: bottom - to },
        { ...p, y: from, width: left - p.x, height: to - from },
        { x: past, y: from, width: right - past, height: to - from },
      ];
    };
    /** The boxes of whatever sheets lie partly over this one, each with its edge. */
    const over = (on: Element) =>
      [...root.querySelectorAll(sheet)].flatMap((other) => {
        if (other.contains(on) || on.contains(other)) return [];
        const [a, b] = [on.getBoundingClientRect(), other.getBoundingClientRect()];
        const [left, right] = [Math.max(a.left, b.left), Math.min(a.right, b.right)];
        const [top, bottom] = [Math.max(a.top, b.top), Math.min(a.bottom, b.bottom)];
        if (left >= right || top >= bottom) return [];
        const upper = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
        if (!other.contains(upper)) return [];
        const edge = Number.parseFloat(getComputedStyle(other).getPropertyValue("--out")) || 0;
        return [new DOMRect(b.x - edge, b.y - edge, b.width + 2 * edge, b.height + 2 * edge)];
      });
    const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = texts.nextNode(); node; node = texts.nextNode()) {
      const el = node.parentElement;
      const on = el?.closest(sheet);
      if (!el || !on || !node.textContent?.trim() || el.closest("svg, .unseen")) continue;
      if (!el.checkVisibility({ visibilityProperty: true })) continue;
      let [left, top, right, bottom] = [0, 0, innerWidth, innerHeight];
      let isBare = true;
      for (let up: Element | null = el; up; up = up.parentElement) {
        const { backgroundColor, backgroundImage, overflowY } = getComputedStyle(up);
        if (up !== on && on.contains(up))
          isBare &&= backgroundColor === "rgba(0, 0, 0, 0)" && backgroundImage === "none";
        if (overflowY === "visible") continue;
        const box = up.getBoundingClientRect();
        left = Math.max(left, box.left + up.clientLeft);
        top = Math.max(top, box.top + up.clientTop);
        right = Math.min(right, box.left + up.clientLeft + up.clientWidth);
        bottom = Math.min(bottom, box.top + up.clientTop + up.clientHeight);
      }
      if (!isBare) continue;
      const covers = over(on);
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const line of range.getClientRects()) {
        const x = Math.ceil(Math.max(left, line.left));
        const y = Math.ceil(Math.max(top, line.top));
        const width = Math.floor(Math.min(right, line.right)) - x;
        const height = Math.floor(Math.min(bottom, line.bottom)) - y;
        const says = node.textContent.trim().slice(0, 30);
        const whole = { x, y, width, height };
        for (const part of covers.reduce((all, c) => all.flatMap((p) => less(p, c)), [whole]))
          if (part.width > 0 && part.height > 0) found.push({ says, ...part });
      }
    }
    solid.remove();
    return found;
  }, down);

/** Whichever of those has anything behind it that is darker than plain paper was. */
async function tooDark(page: Page, down: number): Promise<string[]> {
  const all = await words(page, down);
  expect(all.length).toBeGreaterThan(3);
  // Only what is on a sheet goes, so what is left is what was behind it.
  const bare = await page.addStyleTag({
    content: `:is(.card, .modal, .paper, .battle) { color: transparent !important; }
      :is(.card, .modal, .paper, .battle) * { visibility: hidden !important; }`,
  });
  const png = (await page.screenshot({ animations: "disabled" })).toString("base64");
  await bare.evaluate((el) => (el as Element).remove());
  // A notice can have gone in the meantime, and its words with it.
  const still = new Set((await words(page, down)).map((w) => JSON.stringify(w)));
  return page.evaluate(
    async ({ png, all, plain }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      [canvas.width, canvas.height] = [image.width, image.height];
      const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
      ctx.drawImage(image, 0, 0);
      const linear = (c: number) =>
        c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4;
      const light = (r: number, g: number, b: number) =>
        0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
      const [r, g, b] = plain;
      const least = light(r, g, b);
      return all.flatMap(({ says, x, y, width, height }) => {
        const { data } = ctx.getImageData(x, y, width, height);
        for (let i = 0; i < data.length; i += 4) {
          const rgb = [data[i], data[i + 1], data[i + 2]] as [number, number, number];
          if (light(...rgb) < least) {
            const at = [x + ((i / 4) % width), y + Math.floor(i / 4 / width)];
            return [`“${says}” is on rgb(${rgb}) at ${at}`];
          }
        }
        return [];
      });
    },
    { png, all: all.filter((w) => still.has(JSON.stringify(w))), plain: PLAIN },
  );
}

const PAGES: [string, Screen, number][] = [
  ["sea-busy", SCREENS["sea-busy"], 100],
  ["sea-busy", SCREENS["sea-busy"], 200],
  ["lesson", SCREENS.lesson, 100],
  ["held-harbour", SCREENS["held-harbour"], 100],
  ["held-harbour", SCREENS["held-harbour"], 200],
  ["empire", SCREENS.empire, 100],
  ["powers", SCREENS.powers, 200],
  ["menu", SCREENS.menu, 200],
  ["tale", SCREENS.tale, 100],
  ["meeting", SCREENS.meeting, 100],
  ["duel", SCREENS.duel, 100],
];
for (const [name, screen, text] of PAGES) {
  test(`words are on paper no darker than it was: ${name}, at ${text}%`, async ({ page }) => {
    test.slow();
    await choose(page, { text });
    await goTo(page, screen);
    for (const down of [0, 0.4, 1]) expect(await tooDark(page, down)).toEqual([]);
  });
}

const raids = (game: Game) => game.holdings.filter((h) => h.raid).length;

/** The same busy sea, with one more fleet about to set out for an island of the player's. */
function raidersComing(): Game {
  for (let n = 0; n < 500; n++) {
    const game = SCREENS["sea-busy"].game();
    game.rng = seedRng(`raiders ${n}`);
    const later = asOpened(game);
    for (let i = 0; i < 40; i++) step(later, []);
    if (raids(later) > raids(game)) return game;
  }
  throw new Error("nobody else is coming");
}

test("words are on paper no darker than it was: raiders told of under an envoy", async ({
  page,
}) => {
  test.slow();
  await goTo(page, { game: raidersComing });
  // Told of two fleets at once, it reaches down over the cards at the bottom.
  await expect(page.getByTestId("raiders")).toContainText("Fleets are coming");
  await page.screenshot({ path: "shots/paper-raiders.png" });
  for (const down of [0, 0.4, 1]) expect(await tooDark(page, down)).toEqual([]);
});

test("every texture is a picture the browser can draw", async ({ page }) => {
  await page.goto("/");
  const sizes = await page.evaluate(async () => {
    const { style } = document.documentElement;
    const names = [...style].filter((n) => style.getPropertyValue(n).startsWith("url("));
    const load = async (name: string) => {
      const image = new Image();
      image.src = style.getPropertyValue(name).slice(5, -2);
      await image.decode();
      return [name, image.naturalWidth] as const;
    };
    return Object.fromEntries(await Promise.all(names.map(load)));
  });
  expect(Object.keys(sizes).length).toBeGreaterThan(8);
  expect(sizes["--card-0"]).toBe(ACROSS);
  await page.getByRole("button", { name: SETTINGS.title }).click();
  const edge = page.getByRole("dialog").evaluate((el) => getComputedStyle(el).borderImageSource);
  expect(await edge).toMatch(/^url\("blob:/);
});

test.describe("the texture goes", () => {
  /** What the flotilla card has under its words, and round it. */
  const under = async (page: Page) => {
    await goTo(page, SCREENS.sea);
    return page.locator(".card.flotilla").evaluate((el) => {
      const { backgroundImage, borderImageSource, borderTopWidth } = getComputedStyle(el);
      return [backgroundImage, borderImageSource, borderTopWidth];
    });
  };
  const plain = ["none", "none", "1px"];

  test("with stronger patterns", async ({ page }) => {
    await choose(page, { strong: true });
    expect(await under(page)).toEqual(plain);
  });

  test("if the computer asks for more contrast", async ({ page }) => {
    await page.emulateMedia({ contrast: "more" });
    expect(await under(page)).toEqual(plain);
  });

  test("if the computer has colours of its own", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    expect(await under(page)).toEqual(plain);
  });
});
