import { expect, type Page, test } from "@playwright/test";
import { SETTINGS } from "../src/content/settings-words";
import { ACROSS } from "../src/render/paper";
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
 * seen, with everything that scrolls this far down, from 0 to 1.
 */
const words = (page: Page, down: number) =>
  page.evaluate((down) => {
    const sheet = ".card, .modal:not(.deep), .paper, .battle";
    const root = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body;
    for (const el of [root, ...root.querySelectorAll("*")])
      if (el.scrollHeight > el.clientHeight)
        el.scrollTop = down * (el.scrollHeight - el.clientHeight);
    const found: Words[] = [];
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
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const line of range.getClientRects()) {
        const x = Math.ceil(Math.max(left, line.left));
        const y = Math.ceil(Math.max(top, line.top));
        const width = Math.floor(Math.min(right, line.right)) - x;
        const height = Math.floor(Math.min(bottom, line.bottom)) - y;
        const says = node.textContent.trim().slice(0, 30);
        if (width > 0 && height > 0) found.push({ says, x, y, width, height });
      }
    }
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
  /** What the ship's card has under its words, and round it. */
  const under = async (page: Page) => {
    await goTo(page, SCREENS.sea);
    return page.locator(".card.ship").evaluate((el) => {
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
