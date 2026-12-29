import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Browser, BrowserContext, Page } from "@playwright/test";
import { CRUDE, watchWords } from "./clean";

/** The picture, and how often it is taken. */
export const SIZE = { width: 1280, height: 720 };
export const FPS = 30;
/** Where each scene's recording goes, beside what was kept of it. */
export const CLIPS = join("trailer", "out", "clips");

/** Where on the screen a caption sits, clear of whatever the scene is about. */
const SPOTS = {
  /** Low and in the middle. */
  low: "left: 50%; bottom: 26px; transform: translateX(-50%);",
  /** Above the compass. */
  left: "left: 22px; bottom: 148px;",
  /** Under the buttons. */
  top: "left: 50%; top: 84px; transform: translateX(-50%);",
  /** Under the region's name. */
  corner: "left: 22px; top: 84px;",
  /** Under a fight's map, which is to the left of its orders. */
  map: "left: 440px; bottom: 34px; transform: translateX(-50%);",
} as const;
export type Spot = keyof typeof SPOTS;

/** Everything the trailer puts over the game is in the top layer, where a dialog can't hide it. */
const STYLE = `
  .trailer { position: fixed; inset: auto; margin: 0; border: 0; overflow: hidden; pointer-events: none; }
  .trailer-cover { inset: 0; width: 100vw; height: 100vh; background: #000; }
  .trailer-caption {
    padding: 0.5rem 1.3rem 0.6rem; max-width: 60vw;
    background: var(--ink); color: var(--paper);
    font-style: italic; font-size: 1.7rem; line-height: 1.25;
    border-radius: 3px; box-shadow: 0 0 0 1px var(--paper), 0 0 0 3px var(--ink);
    opacity: 0; transition: opacity 350ms ease;
  }
  .trailer-card {
    inset: 0; width: 100vw; height: 100vh;
    display: grid; place-content: center; justify-items: center; gap: 1.4rem;
    padding: 0 12vw; text-align: center; color: var(--ink);
    background: radial-gradient(circle at 50% 45%, #f6ecd2 0, var(--paper) 45%, #e6dcc0 100%);
    opacity: 0; transition: opacity 500ms ease;
  }
  .trailer-card h1 { font-style: italic; font-weight: 400; font-size: 6rem; line-height: 1; }
  .trailer-card p { font-size: 1.75rem; line-height: 1.35; max-width: 34rem; }
  .trailer-card small { font-size: 1.25rem; letter-spacing: 0.04em; }
  .trailer.on { opacity: 1; }
`;

export interface Point {
  x: number;
  y: number;
}

/** One stretch of a recording that goes in the film, in seconds from where the recording begins to count. */
interface Take {
  from: number;
  to: number;
}

/**
 * One scene: a browser of its own, recorded from the moment it opens. Only what is between `roll` and
 * `cut` is kept. The recording says where its clock starts by going black once, which is found later.
 */
export class Stage {
  readonly page: Page;
  readonly #context: BrowserContext;
  readonly #name: string;
  #began = 0;
  #rolling: number | null = null;
  readonly #takes: Take[] = [];

  private constructor(name: string, context: BrowserContext, page: Page) {
    this.#name = name;
    this.#context = context;
    this.page = page;
  }

  /**
   * Open a browser for a scene. Nothing is explained, nothing makes a sound, and what moves does.
   * What the game says across the top of the sea is in the crew's own words, which aren't for a
   * trailer, so it is out of sight. The line about the weather is plain, and stays.
   */
  static async open(browser: Browser, baseURL: string | undefined, name: string): Promise<Stage> {
    mkdirSync(CLIPS, { recursive: true });
    const context = await browser.newContext({
      ...(baseURL ? { baseURL } : {}),
      viewport: SIZE,
      recordVideo: { dir: join(CLIPS, "raw"), size: SIZE, fps: FPS },
    });
    await context.addInitScript(() => {
      const settings = { lessons: false, muted: true, motion: "all" };
      // No games kept from the scene before, so there is always room for the next.
      localStorage.clear();
      localStorage.setItem("sea-farer:settings", JSON.stringify(settings));
      const hide = document.createElement("style");
      hide.textContent =
        ".notices { visibility: hidden !important; } .notices [data-testid=sky] { visibility: visible; }";
      document.addEventListener("DOMContentLoaded", () => document.head.append(hide));
    });
    await context.addInitScript(watchWords, CRUDE.source);
    const page = await context.newPage();
    page.on("pageerror", (e) => {
      throw e;
    });
    return new Stage(name, context, page);
  }

  /** Put something of the trailer's own over the page. */
  #put(kind: string, html: string, style = ""): Promise<void> {
    return this.page.evaluate(
      ([css, cls, inner, at]) => {
        if (!document.getElementById("trailer-style")) {
          const sheet = document.createElement("style");
          sheet.id = "trailer-style";
          sheet.textContent = css;
          document.head.append(sheet);
        }
        document.querySelector(`.${cls}`)?.remove();
        const el = document.createElement("div");
        el.className = `trailer ${cls}`;
        el.style.cssText = at;
        el.innerHTML = inner;
        el.popover = "manual";
        document.body.append(el);
        el.showPopover();
        // Drawn once without, so that it fades in.
        el.getBoundingClientRect();
        el.classList.add("on");
      },
      [STYLE, kind, html, style] as const,
    );
  }

  /** Take it away again, once it has faded out. */
  async #drop(kind: string, fade: number): Promise<void> {
    await this.page.evaluate(
      (cls) => document.querySelector(`.${cls}`)?.classList.remove("on"),
      kind,
    );
    await this.page.waitForTimeout(fade);
    await this.page.evaluate((cls) => document.querySelector(`.${cls}`)?.remove(), kind);
  }

  /** Go black for a moment and come back. The recording's clock starts when it does. */
  async sync(): Promise<void> {
    await this.#put("trailer-cover", "");
    await this.page.waitForTimeout(700);
    await this.page.evaluate(() => document.querySelector(".trailer-cover")?.remove());
    this.#began = Date.now();
    await this.page.waitForTimeout(150);
  }

  /** Seconds since the black, now or by the clock of the page. */
  #since(at = Date.now()): number {
    if (this.#began === 0) throw new Error("the scene has no clock yet: call sync() first");
    return (at - this.#began) / 1000;
  }

  /** Keep what happens from here on. */
  roll(): void {
    this.#rolling = this.#since();
  }

  /** Keep it until this long before the page says these words, however late that is found out. */
  async cutBefore(words: string, seconds: number): Promise<void> {
    const said = await this.page.waitForFunction(
      (text) => document.body.textContent.includes(text) && Date.now(),
      words,
      { timeout: 30_000 },
    );
    await this.cut(this.#since(Number(await said.jsonValue())) - seconds);
  }

  /** And stop keeping it. If anything crude was to be seen meanwhile, the scene has failed. */
  async cut(to = this.#since()): Promise<void> {
    if (this.#rolling === null) throw new Error("nothing is rolling");
    const take = { from: this.#rolling, to };
    this.#takes.push(take);
    this.#rolling = null;
    const seen = await this.page.evaluate(() => window.trailerSaw ?? []);
    const said = seen.filter(({ at }) => {
      const when = this.#since(at);
      return when >= take.from && when <= take.to;
    });
    if (said.length > 0)
      throw new Error(`not for strangers: ${[...new Set(said.map((s) => s.text))].join(" | ")}`);
  }

  wait(seconds: number): Promise<void> {
    return this.page.waitForTimeout(seconds * 1000);
  }

  /**
   * Turn the wheel this much over so many seconds, slowly at each end, with the pointer here. Far
   * enough out, what is under the pointer stays under it. It goes by the clock, in as many steps as
   * the page has time for, so a busy chart makes it coarser and no longer.
   */
  async wheel(at: Point, turn: number, seconds: number): Promise<void> {
    const ease = (t: number) => t * t * (3 - 2 * t);
    await this.page.mouse.move(at.x, at.y);
    const began = Date.now();
    for (let was = 0; was < 1; ) {
      const t = ease(Math.min(1, (Date.now() - began) / 1000 / seconds));
      await this.page.mouse.wheel(0, turn * (t - was));
      was = t;
      await this.page.waitForTimeout(10);
    }
  }

  /** A line of words over the game. It stays until another replaces it or it is taken away. */
  async caption(text: string, spot: Spot = "low"): Promise<void> {
    await this.#put("trailer-caption", text, SPOTS[spot]);
  }

  async noCaption(): Promise<void> {
    await this.#drop("trailer-caption", 350);
  }

  /** A card that fills the screen: a title or none, a line under it, and something small under that. */
  async card(lines: { title?: string; line?: string; small?: string }): Promise<void> {
    const part = (tag: string, text?: string) => (text ? `<${tag}>${text}</${tag}>` : "");
    const { title, line, small } = lines;
    await this.#put("trailer-card", part("h1", title) + part("p", line) + part("small", small));
  }

  async noCard(): Promise<void> {
    await this.#drop("trailer-card", 500);
  }

  /** Close the browser, and leave the recording with a note of what to keep of it. */
  async wrap(): Promise<void> {
    if (this.#rolling !== null) await this.cut();
    const video = this.page.video();
    await this.#context.close();
    if (!video) throw new Error("nothing was recorded");
    await video.saveAs(join(CLIPS, `${this.#name}.webm`));
    await video.delete();
    writeFileSync(join(CLIPS, `${this.#name}.json`), JSON.stringify({ takes: this.#takes }));
  }
}
