import { globSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { SHEET } from "../../src/content/paper";
import { PALETTES } from "../../src/render/ink";
import { apart, contrast, EYES, type Eyes } from "../helpers/sight";

const read = (file: string) => readFileSync(file, "utf8");
const base = read("src/styles.css");
const css = globSync("src/**/*.css")
  .map(read)
  .join("\n")
  .replace(/\/\*[\s\S]*?\*\//g, "");
const token = (name: string) => base.match(new RegExp(`--${name}: ([^;]+);`))?.[1];
it("uses the six sizes and only the inks for words on every page", () => {
  expect(["title", "heading", "speech", "reading", "note", "label", "key"].map(token)).toEqual([
    "2rem",
    "1.5rem",
    "1.25rem",
    "1.0625rem",
    "0.9375rem",
    "0.8125rem",
    "0.75rem",
  ]);
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const [, prop, value] of (body ?? "").matchAll(
      /(?:^|(?<=;))\s*(font-size|font|color)\s*:\s*([^;]+?)(?=\s*(?:;|$))/g,
    )) {
      if (prop === "color")
        expect(value, selector).toMatch(
          /^(inherit|HighlightText|var\(--(soft|ink|sheet|raised|red|glow|low|plate-words)\))$/,
        );
      else if (prop === "font") expect(value, selector).toBe("inherit");
      else if (value === "var(--key)") expect(selector?.trim()).toMatch(/^(kbd|\.test-mark)$/);
      else if (selector?.trim() === ":root") expect(value).toBe("calc(var(--text, 1) * 100%)");
      else
        expect(value, selector).toMatch(
          /^(inherit|var\(--(title|heading|speech|reading|note|label)\))$/,
        );
    }
  }
  expect(css).not.toContain("small-caps");
});
it("keeps the table and refused buttons readable, even on a stain and in clear colours", () => {
  expect(["ink", "soft", "sheet", "raised", "glow", "low", "red"].map(token)).toEqual([
    "#2b3a42",
    "#56646b",
    "#faf3e4",
    "#fffaf0",
    "#116a65",
    "#865608",
    "#ac3818",
  ]);
  const clear = css.match(/\[data-palette="clear"\]\s*\{\s*--low: (#[a-f0-9]+);/)?.[1] ?? "";
  for (const page of [SHEET.clean, SHEET.stain, "#fffaf0"]) {
    for (const ink of ["ink", "soft", "glow", "low", "red"]
      .map(token)
      .concat(clear, PALETTES.clear.words, PALETTES.clear.red))
      expect(contrast(ink ?? "", page), ink).toBeGreaterThanOrEqual(4.5);
  }
  for (const eyes of Object.keys(EYES) as Eyes[])
    for (const ink of [PALETTES.clear.red, PALETTES.clear.words])
      expect(apart(eyes, ink, clear), eyes).toBeGreaterThanOrEqual(12);
  expect(base).toMatch(
    /button:is\(:disabled, \[aria-disabled="true"\]\)\s*\{[^}]*border[^}]*dashed[^}]*color: var\(--soft\)/,
  );
  expect(css).not.toMatch(/(?:aria-disabled|:disabled)[^{]*\{[^}]*opacity: 0/);
});
it("loads just the five local faces before the game appears", () => {
  expect(token("serif")).toMatch(/^Alegreya,/);
  expect(token("sans")).toMatch(/^"Alegreya Sans",/);
  const startup = read("src/main.tsx");
  expect(startup.match(/@fontsource[^"]+/g)?.sort()).toEqual(
    [
      "alegreya-sans/files/alegreya-sans-latin-500-normal",
      "alegreya-sans/files/alegreya-sans-latin-700-normal",
      "alegreya/files/alegreya-latin-400-italic",
      "alegreya/files/alegreya-latin-400-normal",
      "alegreya/files/alegreya-latin-700-normal",
    ]
      .map((f) => `@fontsource/${f}.woff2?url`)
      .sort(),
  );
  expect(startup).toContain("new URL(file, import.meta.url)");
  expect(startup).toMatch(
    /document.fonts.add[\s\S]*face\.load\([\s\S]*await[\s\S]*\.launch\(root\)/,
  );
});
it("uses burnt card edges and draws the keyboard ring in ink with a gap", () => {
  expect(read("src/ui/paper.css")).toMatch(/border-image: var\(--card\) var\(--slice\)/);
  expect(base).toMatch(
    /:focus-visible\s*\{\s*outline: 3px solid var\(--ink\);\s*outline-offset: 2px;/,
  );
});

it("keeps speech short across, scrollable down, and answers at least 44px high", () => {
  const speech = read("src/ui/welcome.css");
  expect(speech).toMatch(/\.speech p\s*\{\s*max-width: 60ch;/);
  expect(speech).toMatch(/\.speech \.turn-body,\s*\.speech \.responses\s*\{[^}]*overflow: auto;/);
  expect(speech).toMatch(/\.speech button\s*\{\s*min-height: 2\.75rem;/);
});
it("starts loading the game while the paper is drawn and waits for the faces to launch", () => {
  const startup = read("src/main.tsx");
  expect(startup).toMatch(
    /Promise\.all\(\[import\("\.\/launch"\), \.\.\.fonts\]\)[\s\S]*paintPaper\(\);[\s\S]*await[\s\S]*\.launch\(root\)/,
  );
});
it("notches only supplies and condition at half, with existing alarms taking priority", async () => {
  const { isLow } = await import("../../src/ui/Condition");
  for (const spot of ["rig", "hull", "gauge", "food"] as const) {
    expect(isLow(spot, 0.5, false)).toBe(true);
    expect(isLow(spot, 0.51, false)).toBe(false);
    expect(isLow(spot, 0.1, true)).toBe(false);
  }
  for (const spot of ["crew", "hold", "gauge"] as const)
    expect(isLow(spot, spot === "gauge" ? null : 0.2, false)).toBe(false);
});
it("omits the unused gauge only from a solitary flagship", async () => {
  const { watchGauges } = await import("../../src/ui/Flotilla");
  const { boatLog } = await import("../../src/app/flotilla");
  const { newGame } = await import("../../src/sim/game");
  const game = newGame("Compass");
  expect(watchGauges(boatLog(game), false).map((g) => g.spot)).toEqual([
    "hull",
    "rig",
    "crew",
    "hold",
  ]);
  expect(watchGauges(boatLog(game), true)[2]?.value).toBe("—");
  game.ship.drive = "steam";
  expect(watchGauges(boatLog(game), false)[2]?.spot).toBe("gauge");
});
it("reads each sea's plate, falling back to the Reasonable Sea without changing the chart wash", async () => {
  const { SEA_CLAIMS } = await import("../../src/content/claiming");
  const { plateFor } = await import("../../src/ui/plate");
  expect(plateFor("The Reasonable Sea")).toEqual({
    "--plate": "#1d525e",
    "--plate-words": "#fffaf0",
  });
  expect(plateFor("Ur-Gamesh")).toEqual({ "--plate": "#184986", "--plate-words": "#ffebbe" });
  expect(plateFor("")).toEqual(plateFor("The Reasonable Sea"));
  for (const sea of SEA_CLAIMS) {
    const style = plateFor(sea.sea);
    expect(contrast(style["--plate"], style["--plate-words"]), sea.sea).toBeGreaterThanOrEqual(4.5);
    if (sea.colours) expect(style["--plate"]).toBe(sea.colours.plate);
  }
});
it("joins an 84px picture to the harbour plate and exposes workshop controls on keyboard and touch", () => {
  const port = read("src/ui/port/port.css");
  expect(port).toContain("--picture: 84px;");
  expect(port).toContain("tr:not(:hover, :focus-within)");
  expect(port).toContain("(pointer: fine)");
  expect(read("src/ui/port/Shore.tsx")).toContain("plateFor(");
});

it("fits a button, both pads and the dividing line into one queue space", () => {
  const port = read("src/ui/port/port.css");
  const slot = Number(port.match(/--slot: ([\d.]+)rem/)?.[1]);
  const button = Number(port.match(/\.port \.queue button\s*\{\s*min-height: ([\d.]+)rem/)?.[1]);
  for (const rem of [16, 32]) {
    const height = (spaces: number) => Math.max(slot * spaces * rem, (button + 0.5) * rem + 1);
    for (const spaces of [2, 3]) expect(height(spaces)).toBe(spaces * height(1));
  }
});

it("drops the waiting count when the chart leaves just the rim warning", async () => {
  const { fitNotices } = await import("../../src/ui/Hud");
  const cards = [1, 2].map(() => ({ hidden: false, scrollHeight: 100, clientHeight: 100 }));
  const count = { hidden: true, textContent: "" };
  const stack = {
    querySelectorAll: () => cards,
    querySelector: () => null,
    clientHeight: 160,
    get scrollHeight() {
      return cards.filter((card) => !card.hidden).length * 100 + (count.hidden ? 0 : 40);
    },
  };
  const measure = () => fitNotices(stack as unknown as HTMLElement, count as HTMLElement);
  measure();
  expect(cards.map((card) => card.hidden)).toEqual([false, true]);
  expect(count.hidden).toBe(false);
  expect(count.textContent).not.toBe("");
  cards.pop();
  measure();
  expect(count).toEqual({ hidden: true, textContent: "" });
});
it("places the balance in the panel and keeps Space outside the three scrolling groups", () => {
  const view = read("src/ui/battle/Battle.tsx");
  expect(view.indexOf('data-testid="balance"')).toBeGreaterThan(view.indexOf("<aside>"));
  const panel = read("src/ui/battle/Orders.tsx");
  expect(panel.match(/class="order-label"/g)).toHaveLength(3);
  expect(read("src/ui/battle/battle.css")).toMatch(/\.orders \.order-list\s*\{[^}]*overflow: auto/);
});
it("groups the menu guide without losing or duplicating bindings", async () => {
  const { KEYS, MENU_KEYS } = await import("../../src/content/text");
  expect(MENU_KEYS.map((section) => section.title)).toEqual(["Sailing", "Ashore", "Pages"]);
  expect(MENU_KEYS.flatMap((s) => s.keys).sort()).toEqual([...KEYS].sort());
  expect(MENU_KEYS.map((s) => s.keys.map((k) => k[0]))).toEqual([
    expect.arrayContaining(["W / S", "A / D"]),
    expect.arrayContaining(["F", "Q"]),
    expect.arrayContaining(["T", "O", "K", "I"]),
  ]);
  expect(read("src/ui/Menu.tsx")).toContain("<kbd>{shown(key)}</kbd>");
});
it("fits a lone order, marks the record choice and shows the two stages of trouble", () => {
  expect(read("src/ui/powers/powers.css")).toMatch(/\.powers \.more\s*\{[^}]*align-items: start/);
  expect(read("src/ui/record/record.css")).toContain(".more:focus-visible");
  const empire = read("src/ui/empire/empire.css");
  expect(empire).toMatch(/\.stage\[data-stage="grumbling"\]\s*\{\s*color: var\(--low\)/);
  expect(empire).toMatch(/\.stage\[data-stage="unrest"\]\s*\{\s*color: var\(--red\)/);
});

it("draws a stripe on the paper for each kind of notice and marks low food", () => {
  const hud = read("src/ui/sailing-hud.css");
  for (const kind of ["warn", "tip", "news"])
    expect(hud.includes(`[data-icon="${kind}"]`)).toBe(true);
  expect(read("src/ui/ShipCard.tsx")).toContain('spot="food"');
});

it("keeps the name before the figure in the description and presents the figure first", () => {
  const rows = read("src/ui/Flotilla.tsx");
  expect(rows).toContain('class="gauge-name"');
  expect(rows.indexOf('class="gauge-name"')).toBeLessThan(rows.indexOf("<b>{value}</b>"));
  expect(read("src/ui/flotilla.css")).toMatch(/\.gauge-name\s*\{\s*order: 1/);
  expect(read("src/ui/Condition.tsx")).toContain("mostHands(ship)");
  expect(base).toMatch(/\.state dt\s*\{[^}]*grid-column: 2/);
});

it("keeps the order groups and fighter readings reachable by keyboard when they overflow", () => {
  expect(read("src/ui/battle/Battle.tsx")).toContain("useScrolls");
  expect(read("src/ui/battle/Cards.tsx")).toContain("useScrolls");
  expect(read("src/ui/battle/battle.css")).toMatch(/\.orders \.order-list\s*\{[^}]*overflow: auto/);
});

it("packs every supplied icon into the UI, including when dev modules run on the library origin", () => {
  const sheet = read("docs/backlog/ui-polish/icons.svg");
  const icons = read("src/ui/Icon.tsx");
  for (const [, name, path] of sheet.matchAll(/<symbol id="([^"]+)"[^>]*>.*?<path d="([^"]+)"/g)) {
    expect(icons).toContain(name);
    expect(icons).toContain(path);
  }
  expect(icons).toContain('aria-hidden="true"');
});
