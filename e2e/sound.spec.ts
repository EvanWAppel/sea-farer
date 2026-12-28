import { expect, type Page, test } from "@playwright/test";
import { createServer, type ViteDevServer } from "vite";
import { BATTLE } from "../src/content/fight-words";
import { INSTRUMENT_IDS, type InstrumentId, TEMPERS, type TemperId } from "../src/content/music";
import { SETTINGS } from "../src/content/settings-words";
import { BED_IDS, DESK, SOUND_IDS, SOUNDS, type SoundId } from "../src/content/sounds";
import { HUD, TITLE } from "../src/content/text";
import { type Game, newGame } from "../src/sim/game";
import { addBoat, joinBattle } from "../test/helpers/fight";
import { GIVE, LOSES, LOUDNESS, NOTE_LOUDNESS } from "../test/helpers/listen";
import type { Measured } from "../test/helpers/studio";
import { open } from "./open";

const WORDS = SETTINGS.sound;

let errors: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});
test.afterEach(() => expect(errors).toEqual([]));

/** Every context the page makes, and something to hear the last of them with. */
interface Heard {
  made: AudioContext[];
  ear: AnalyserNode | null;
  /** Things started: tones, and stretches of noise. */
  started: number;
}
type Bugged = Window & { heard: Heard };

const bug = (page: Page) =>
  page.addInitScript(() => {
    const heard: Heard = { made: [], ear: null, started: 0 };
    (window as unknown as Bugged).heard = heard;
    const Usual = window.AudioContext;
    window.AudioContext = class extends Usual {
      constructor() {
        super();
        heard.made.push(this);
      }
    };
    for (const kind of [OscillatorNode, AudioBufferSourceNode]) {
      const start = kind.prototype.start;
      kind.prototype.start = function (this: AudioScheduledSourceNode, ...when: number[]) {
        heard.started++;
        start.apply(this, when as [number]);
      };
    }
    const connect = AudioNode.prototype.connect as (this: AudioNode, to: AudioNode) => AudioNode;
    AudioNode.prototype.connect = function (this: AudioNode, ...to: unknown[]) {
      if (to[0] instanceof AudioDestinationNode && this.context instanceof Usual) {
        heard.ear = new AnalyserNode(this.context, { fftSize: 32768 });
        connect.call(this, heard.ear);
      }
      return connect.apply(this, to as [AudioNode]);
    } as typeof AudioNode.prototype.connect;
  });

const states = (page: Page) =>
  page.evaluate(() => (window as unknown as Bugged).heard.made.map((ctx) => ctx.state));

const started = (page: Page) => page.evaluate(() => (window as unknown as Bugged).heard.started);

/** The loudest there has been in the last two thirds of a second, from 0 to 1. */
const loud = (page: Page) =>
  page.evaluate(() => {
    const { ear } = (window as unknown as Bugged).heard;
    if (!ear) return 0;
    const samples = new Float32Array(ear.fftSize);
    ear.getFloatTimeDomainData(samples);
    return samples.reduce((most, x) => Math.max(most, Math.abs(x)), 0);
  });

const atSea = (): Game => {
  const game = newGame("Trivet Major");
  Object.assign(game.ship, { x: 0, y: 3200, anchored: false, gear: ["muskets"], hands: 4 });
  return game;
};

test("there is no sound, nor anything to make it with, until something is pressed", async ({
  page,
}) => {
  await bug(page);
  // Opening a file counts as a press here, as everything a test does would.
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "userActivation", { value: { hasBeenActive: false } }),
  );
  await open(page, atSea());
  await page.waitForTimeout(600);
  expect(await states(page)).toEqual([]);
  await page.keyboard.press("KeyW");
  await expect.poll(() => states(page)).toEqual(["running"]);
  await expect.poll(() => loud(page)).toBeGreaterThan(0.005);
});

test("one key turns it off from anywhere, and it stays off", async ({ page }) => {
  await bug(page);
  await page.goto("/");
  await page.getByRole("button", { name: TITLE.start }).click();
  await expect.poll(() => states(page)).toEqual(["running"]);
  await page.keyboard.press("KeyJ");
  await expect(page.getByText(WORDS.isOff, { exact: true })).toBeVisible();
  await page.screenshot({ path: "shots/sound-off.png" });
  await expect.poll(() => states(page)).toEqual(["closed"]);

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: HUD.menu })).toContainText(WORDS.key[1]);
  await page.screenshot({ path: "shots/sound-keys.png" });
  await page.keyboard.press("KeyJ");
  // Over the menu, and not behind it.
  const says = page.getByText(WORDS.isOn, { exact: true });
  await expect(says).toBeVisible();
  await page.screenshot({ path: "shots/sound-on-menu.png" });
  // To be visible is not the same as to be on top, which only a picture shows.
  const clip = (await says.boundingBox()) ?? { x: 0, y: 0, width: 1, height: 1 };
  const shown = await page.screenshot({ clip });
  await expect(says).toBeHidden();
  expect((await page.screenshot({ clip })).equals(shown)).toBe(false);
  await expect.poll(() => states(page)).toEqual(["closed", "running"]);
  await page.keyboard.press("KeyJ");
  await page.keyboard.press("Escape");

  await page.reload();
  await page.getByRole("button", { name: TITLE.resume }).click();
  await page.keyboard.press("KeyW");
  await page.waitForTimeout(500);
  expect(await states(page)).toEqual([]);
});

test("in a fight the key only does that, even in their turn", async ({ page }) => {
  const game = atSea();
  joinBattle(game, addBoat(game, "pirate"));
  await bug(page);
  await open(page, game, "turn");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("turn")).toContainText("Their turn");
  await page.waitForTimeout(350);
  await page.keyboard.press("KeyJ");
  // Any other key would have hurried them along.
  await expect(page.getByTestId("turn")).toContainText("Their turn");
  await expect(page.getByText(WORDS.isOff, { exact: true })).toBeVisible();
  await expect(page.getByTestId("turn")).toContainText(BATTLE.round);
  await page.screenshot({ path: "shots/sound-fight.png" });
});

test("an order is heard at once, and their turn as it is played back", async ({ page }) => {
  // No music, or it would be counted as well.
  await page.addInitScript(() => localStorage.setItem("sea-farer:settings", '{"music":0}'));
  await bug(page);
  const game = atSea();
  joinBattle(game, addBoat(game, "pirate"));
  await open(page, game, "turn");
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => started(page)).toBeGreaterThan(0);
  await page.waitForTimeout(500);
  const before = await started(page);
  // Four is to brace.
  await page.keyboard.press("Digit4");
  await expect.poll(() => started(page), { timeout: 1000 }).toBeGreaterThan(before);
  await page.waitForTimeout(500);
  const braced = await started(page);
  await page.keyboard.press("Space");
  await expect(page.getByTestId("turn")).toContainText("Their turn");
  await expect(page.getByTestId("turn")).toContainText("Your turn", { timeout: 15_000 });
  expect(await started(page)).toBeGreaterThan(braced);
});

test("the volumes, by keyboard and by mouse, are kept", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: SETTINGS.title }).click();
  const slider = (name: string) => page.getByRole("slider", { name });
  await expect(slider(WORDS.sounds)).toHaveAttribute("aria-valuetext", "70%");
  await slider(WORDS.sounds).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(slider(WORDS.sounds)).toHaveAttribute("aria-valuetext", "65%");
  const box = await slider(WORDS.music).boundingBox();
  if (!box) throw new Error("no slider");
  expect(box.width).toBeGreaterThan(100);
  await page.mouse.click(box.x + 1, box.y + box.height / 2);
  await expect(slider(WORDS.music)).toHaveValue("0");
  await page.getByRole("checkbox", { name: WORDS.muted }).check();
  await page.screenshot({ path: "shots/sound-settings.png" });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addStyleTag({ content: ":root { font-size: 32px !important }" });
  await page.getByRole("checkbox", { name: WORDS.muted }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: "shots/sound-settings-200.png" });
  await page.reload();
  await page.getByRole("button", { name: SETTINGS.title }).click();
  await expect(slider(WORDS.sounds)).toHaveValue("65");
  await expect(slider(WORDS.music)).toHaveValue("0");
  await expect(page.getByRole("checkbox", { name: WORDS.muted })).toBeChecked();
});

test("a key that is held down turns it off once", async ({ page }) => {
  await bug(page);
  await page.goto("/");
  await page.getByRole("button", { name: TITLE.start }).click();
  await expect.poll(() => states(page)).toEqual(["running"]);
  for (let i = 0; i < 4; i++) await page.keyboard.down("KeyJ");
  await page.keyboard.up("KeyJ");
  await expect(page.getByText(WORDS.isOff, { exact: true })).toBeVisible();
  await expect.poll(() => states(page)).toEqual(["closed"]);
});

test("it stops while the page is hidden, and with both volumes at nothing", async ({ page }) => {
  await bug(page);
  await page.goto("/");
  await page.getByRole("button", { name: TITLE.start }).click();
  await expect.poll(() => states(page)).toEqual(["running"]);
  const turn = (state: string) =>
    page.evaluate((state) => {
      Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);
  await turn("hidden");
  await expect.poll(() => states(page)).toEqual(["suspended"]);
  // Not even a key that goes to the page by accident starts it.
  await page.keyboard.press("KeyW");
  await page.waitForTimeout(300);
  expect(await states(page)).toEqual(["suspended"]);
  await turn("visible");
  await expect.poll(() => states(page)).toEqual(["running"]);

  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: SETTINGS.title }).click();
  for (const name of [WORDS.sounds, WORDS.music]) {
    await page.getByRole("slider", { name }).focus();
    await page.keyboard.press("Home");
  }
  await expect.poll(() => states(page)).toEqual(["closed"]);
});

test("it stops for good when the game is left", async ({ page }) => {
  await bug(page);
  await page.goto("/");
  await page.getByRole("button", { name: TITLE.start }).click();
  await expect.poll(() => states(page)).toEqual(["running"]);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: HUD.quit }).click();
  await expect(page.getByRole("button", { name: TITLE.start })).toBeVisible();
  await expect.poll(() => states(page)).toEqual(["closed"]);
  const before = await started(page);
  // Nor do its clock, or the keys of the title page, start it again.
  await page.keyboard.press("KeyW");
  await page.waitForTimeout(600);
  expect(await states(page)).toEqual(["closed"]);
  expect(await started(page)).toBe(before);
});

test("a pause quietens the sea, and does not stop it", async ({ page }) => {
  test.slow();
  await page.addInitScript(() => localStorage.setItem("sea-farer:settings", '{"music":0}'));
  await bug(page);
  const game = atSea();
  game.ship.sail = 2;
  await open(page, game);
  await page.keyboard.press("KeyW");
  // The middle of several, as it swells and sinks, and the ship creaks.
  const usual = async () => {
    await page.waitForTimeout(2500);
    const all: number[] = [];
    for (let i = 0; i < 9; i++) {
      all.push(await loud(page));
      await page.waitForTimeout(700);
    }
    return all.sort((a, b) => a - b)[4] ?? 0;
  };
  const going = await usual();
  await page.keyboard.press("Space");
  const still = await usual();
  expect(still).toBeGreaterThan(0);
  expect(still).toBeLessThan(going * 0.65);
});

for (const [what, broken] of [
  ["has no sound", () => Reflect.deleteProperty(window, "AudioContext")],
  [
    "won't give any",
    () => {
      window.AudioContext = class {
        constructor() {
          throw new DOMException("no device", "NotSupportedError");
        }
      } as unknown as typeof AudioContext;
    },
  ],
  [
    "gives only part of it",
    () => {
      window.ConvolverNode = class {
        constructor() {
          throw new DOMException("no room", "NotSupportedError");
        }
      } as unknown as typeof ConvolverNode;
    },
  ],
] as const) {
  test(`the game goes on as usual where the browser ${what}`, async ({ page }) => {
    const warnings: string[] = [];
    page.on("console", (m) => m.type() === "warning" && warnings.push(m.text()));
    await bug(page);
    await page.addInitScript(broken);
    await page.goto("/");
    await page.getByRole("button", { name: TITLE.start }).click();
    await page.keyboard.press("KeyE");
    await page.keyboard.press("KeyJ");
    await page.keyboard.press("KeyJ");
    await expect(page.getByTestId("status")).toBeVisible();
    // Said once, for whoever looks, and not at every key.
    expect(warnings.filter((w) => w.includes("sound"))).toHaveLength(1);
    // Nor is anything left open.
    await expect.poll(async () => (await states(page)).filter((s) => s !== "closed")).toEqual([]);
  });
}

/**
 * Nobody can listen here, so the rest is measured: played into a file in the page, from the source, as
 * the built game has no way in.
 */
test.describe("measured", () => {
  test.describe.configure({ timeout: 90_000 });
  let server: ViteDevServer;
  test.beforeAll(async () => {
    server = await createServer({
      logLevel: "error",
      server: { port: 0, host: "localhost", hmr: false },
      optimizeDeps: { noDiscovery: true, entries: [] },
    });
    await server.listen();
  });
  test.afterAll(() => server.close());
  test.beforeEach(async ({ page }) => {
    await page.route("**/studio", (route) =>
      route.fulfill({ contentType: "text/html", body: "<p>Quiet, please.</p>" }),
    );
    await page.goto(`${server.resolvedUrls?.local[0]}studio`);
  });

  type Take = { kind: "sound"; id: SoundId; seed: number } | { kind: "note"; id: InstrumentId };
  const take = (page: Page, takes: Take[]) =>
    page.evaluate(async (takes) => {
      const from = "/test/helpers/studio.ts";
      const studio = (await import(from)) as typeof import("../test/helpers/studio");
      const all: Measured[] = [];
      for (const t of takes)
        all.push(
          studio.measure(
            t.kind === "sound"
              ? await studio.recordSound(t.id, t.seed)
              : await studio.recordNote(t.id, t.id === "drone" ? 73.4 : 293.7),
          ),
        );
      return all;
    }, takes);

  /** What is so of anything that is played. */
  function isClean({ peak, offCentre, loudest, onLaptop }: Measured, name: string) {
    expect(loudest - onLaptop, `${name} on a small loudspeaker`).toBeLessThan(LOSES);
    expect(peak, name).toBeLessThanOrEqual(DESK.ceiling);
    expect(offCentre, name).toBeLessThan(0.0005);
  }

  const parts = 4;
  for (let part = 0; part < parts; part++) {
    test(`every sound is as loud as it matters, and clean (${part + 1})`, async ({ page }) => {
      const ids = SOUND_IDS.filter((_, i) => i % parts === part);
      const heard = await take(
        page,
        ids.map((id) => ({ kind: "sound", id, seed: 5 })),
      );
      heard.forEach((m, i) => {
        const id = ids[i] as SoundId;
        isClean(m, id);
        const off = m.loudest - LOUDNESS[SOUNDS[id].rank];
        expect(Math.abs(off), `${id} is ${off.toFixed(1)} dB off`).toBeLessThan(GIVE);
        // Something to hear, and over before it is in the way.
        expect(m.lasts, id).toBeGreaterThan(0.1);
        expect(m.lasts, id).toBeLessThan(6);
      });
    });
  }

  test("each is where it should be, from a drum to a bell", async ({ page }) => {
    const ids = ["battle", "guns", "goods", "meeting", "coin"] as const;
    const heard = await take(
      page,
      ids.map((id) => ({ kind: "sound", id, seed: 2 })),
    );
    const [drum = 0, guns = 0, thud = 0, bell = 0, coin = 0] = heard.map((m) => m.brightness);
    expect(drum).toBeLessThan(250);
    expect(guns).toBeLessThan(400);
    expect(thud).toBeLessThan(500);
    expect(bell).toBeGreaterThan(thud * 2);
    expect(coin).toBeGreaterThan(bell);
  });

  test("two of the same are never quite the same", async ({ page }) => {
    const ids = ["musket", "notice", "coin", "work-timber"] as const;
    const heard = await take(
      page,
      ids.flatMap((id) => [1, 2].map((seed) => ({ kind: "sound" as const, id, seed }))),
    );
    ids.forEach((id, i) => {
      const [one, two] = [heard[i * 2], heard[i * 2 + 1]] as [Measured, Measured];
      expect(two.brightness / one.brightness, id).not.toBeCloseTo(1, 3);
      expect(Math.abs(Math.log2(two.brightness / one.brightness)), id).toBeLessThan(0.5);
      expect(Math.abs(two.loudest - one.loudest), id).toBeLessThan(3);
    });
  });

  test("the instruments are even with one another", async ({ page }) => {
    const heard = await take(
      page,
      INSTRUMENT_IDS.map((id) => ({ kind: "note", id })),
    );
    heard.forEach((m, i) => {
      const id = INSTRUMENT_IDS[i] as InstrumentId;
      isClean(m, id);
      expect(Math.abs(m.loudest - NOTE_LOUDNESS[id]), id).toBeLessThan(GIVE);
    });
    const [reed, , bell, drone] = heard.map((m) => m.brightness);
    expect(drone ?? 0).toBeLessThan(200);
    expect(bell ?? 0).toBeGreaterThan(drone ?? 0);
    expect(reed ?? 0).toBeGreaterThan(drone ?? 0);
  });

  test("the sea never stops, and never drowns out an alarm", async ({ page }) => {
    const heard = await page.evaluate(async (ids) => {
      const from = "/test/helpers/studio.ts";
      const studio = (await import(from)) as typeof import("../test/helpers/studio");
      const full = { level: 1, tone: 1 };
      const each: Measured[] = [];
      for (const id of ids) each.push(studio.measure(await studio.recordBed({ [id]: full })));
      const some = { sea: full, wind: full, hull: full };
      return { each, open: studio.measure(await studio.recordBed(some, 20)) };
    }, BED_IDS);
    heard.each.forEach((m, i) => {
      const id = BED_IDS[i] as string;
      isClean(m, id);
      expect(m.loudest, id).toBeGreaterThan(-50);
      expect(m.loudest, id).toBeLessThan(LOUDNESS[3]);
    });
    expect(heard.open.quietest).toBeGreaterThan(-50);
    expect(heard.open.loudest).toBeLessThan(LOUDNESS[3] - 3);
  });

  for (const temper of Object.keys(TEMPERS) as TemperId[]) {
    test(`the music has notes and rests in it, and is never loud: ${temper}`, async ({ page }) => {
      const heard = await page.evaluate(async (temper) => {
        const from = "/test/helpers/studio.ts";
        const studio = (await import(from)) as typeof import("../test/helpers/studio");
        return studio.measure(await studio.recordMusic({ mode: "rim", temper }, 30));
      }, temper);
      isClean(heard, temper);
      expect(heard.loudest).toBeGreaterThan(-36);
      expect(heard.loudest).toBeLessThan(LOUDNESS[3]);
      expect(heard.quietest).toBeLessThan(heard.loudest - 15);
    });
  }

  test("the sea is quieter while time stands still", async ({ page }) => {
    const [going, still] = await page.evaluate(async () => {
      const [studio, bed, listen] = (await Promise.all(
        ["/test/helpers/studio.ts", "/src/sound/bed.ts", "/test/helpers/listen.ts"].map(
          (from) => import(from),
        ),
      )) as [
        typeof import("../test/helpers/studio"),
        typeof import("../src/sound/bed"),
        typeof import("../test/helpers/listen"),
      ];
      const none = { level: 0, tone: 0 };
      const quiet = { rim: none, wave: none, light: none, engine: none, quay: none };
      const full = { level: 1, tone: 1 };
      const how = { ...quiet, sea: full, wind: full, hull: full };
      const ears = await studio.record(40, (desk, chance) => {
        const player = bed.makeBed(desk, chance);
        player.set(how, false);
        const ctx = desk.ctx as OfflineAudioContext;
        ctx.suspend(20).then(() => {
          player.set(how, true);
          return ctx.resume();
        });
      });
      // The middle of each half, as it swells and sinks by itself.
      const middle = (from: number) => {
        const all = listen
          .loudnessOver(ears)
          .slice(from * 10, (from + 15) * 10)
          .sort((a, b) => a - b);
        return all[Math.floor(all.length / 2)] ?? 0;
      };
      return [middle(4), middle(24)];
    });
    expect(still).toBeLessThan((going ?? 0) - 6);
    expect(still).toBeGreaterThan(-60);
  });

  test("the music turns to something else over a few seconds, and not at once", async ({
    page,
  }) => {
    const { before, after, next } = await page.evaluate(async () => {
      const [studio, band, listen] = (await Promise.all(
        ["/test/helpers/studio.ts", "/src/sound/music.ts", "/test/helpers/listen.ts"].map(
          (from) => import(from),
        ),
      )) as [
        typeof import("../test/helpers/studio"),
        typeof import("../src/sound/music"),
        typeof import("../test/helpers/listen"),
      ];
      // In the middle of a long phrase in a fight, which is then over.
      const turns = 12;
      const ears = await studio.record(24, (desk, chance) => {
        const player = band.makeMusician(desk, chance);
        const ctx = desk.ctx as OfflineAudioContext;
        const look = (at: number) => {
          player.look({ mode: "middle", temper: at < turns ? "danger" : "fight" });
          const then = at + 0.2;
          if (then >= 24) return;
          ctx.suspend(then).then(() => {
            look(then);
            return ctx.resume();
          });
        };
        look(0);
      });
      const all = listen.loudnessOver(ears);
      const most = (from: number, to: number) => Math.max(...all.slice(from * 10, to * 10));
      return {
        before: most(turns - 5, turns),
        after: most(turns, turns + 1),
        next: most(turns + 5, turns + 11),
      };
    });
    expect(before).toBeGreaterThan(-45);
    expect(after).toBeGreaterThan(before - 25);
    expect(next).toBeGreaterThan(-45);
  });

  test("everything at once is held under the ceiling, and only so much of it is let in", async ({
    page,
  }) => {
    const { most, before, after, loudest } = await page.evaluate(async (ids) => {
      const [studio, speaker] = (await Promise.all(
        ["/test/helpers/studio.ts", "/src/sound/speaker.ts"].map((from) => import(from)),
      )) as [typeof import("../test/helpers/studio"), typeof import("../src/sound/speaker")];
      let [most, before, after]: [number, SoundId[], SoundId[]] = [0, [], []];
      const ears = await studio.record(4, (desk, chance) => {
        const { say, playing } = speaker.makeSpeaker(desk, chance);
        // The least of them first, and whatever matters more after it.
        const small = ids.filter((id) => id.startsWith("work-") || id === "creak" || id === "lap");
        for (const id of [...small, "coin", "goods"] as SoundId[]) say(id);
        before = playing();
        for (const id of ids) {
          say(id);
          most = Math.max(most, playing().length);
        }
        after = playing();
      });
      return { most, before, after, loudest: studio.measure(ears).peak };
    }, SOUND_IDS);
    expect(most).toBe(DESK.sounds);
    expect(before).toContain("work-timber");
    expect(after).not.toContain("work-timber");
    expect(after).toContain("raid-coming");
    expect(loudest).toBeLessThanOrEqual(DESK.ceiling);
    expect(loudest).toBeGreaterThan(0.3);
  });

  test("nothing clicks when it is cut short", async ({ page }) => {
    const step = await page.evaluate(async () => {
      const [studio, voice, listen] = (await Promise.all(
        ["/test/helpers/studio.ts", "/src/sound/voice.ts", "/test/helpers/listen.ts"].map(
          (from) => import(from),
        ),
      )) as [
        typeof import("../test/helpers/studio"),
        typeof import("../src/sound/voice"),
        typeof import("../test/helpers/listen"),
      ];
      const rate = listen.RATE;
      const low = { wave: "sine", hz: 100, rise: 0.05, hold: 3, fall: 0.5, level: 0.5 } as const;
      const ears = await studio.record(3, (desk, chance) => {
        const recipe = { gain: 0.5, layers: [low] };
        const heard = voice.play(desk, desk.sounds, chance, { recipe, at: 0 });
        (desk.ctx as OfflineAudioContext).suspend(1).then(() => {
          heard.stop();
          return (desk.ctx as OfflineAudioContext).resume();
        });
      });
      const part = (from: number, to: number) =>
        ears.map((ear) => ear.subarray(from * rate, to * rate));
      return {
        before: listen.jump(part(0.5, 0.95)),
        cut: listen.jump(part(0.95, 1.3)),
        left: listen.peak(part(2.5, 3)),
      };
    });
    // Cut off square, a hundred hertz would jump some fifty times as far as it ever does by itself.
    expect(step.before).toBeGreaterThan(0);
    expect(step.cut).toBeLessThan(step.before * 1.5);
    expect(step.left).toBeLessThan(0.002);
  });
});
