// What the sounds come to (T-903), rendered in headless Chromium: loudness, peak, length and brightness.
//   node scripts/sound.mjs                 every sound, instrument and part of the sea, and the music
//   node scripts/sound.mjs sea:            only those whose names start so
//   node scripts/sound.mjs gains [NAME...] what each gain should be for its loudness to be right
//   node scripts/sound.mjs pictures DIR    spectrograms, to look at
//   node scripts/sound.mjs cost            the main thread's time for it, at sea and in a fight
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const [what = "", dir = "shots"] = process.argv.slice(2);
const server = await createServer({
  logLevel: "error",
  server: { port: 0, host: "localhost", hmr: false },
  // The page only loads our own modules, so there is nothing to look for.
  optimizeDeps: { noDiscovery: true, entries: [] },
});
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage();
page.on("pageerror", (e) => {
  throw e;
});
await page.route("**/studio", (route) =>
  route.fulfill({ contentType: "text/html", body: "<canvas></canvas>" }),
);
await page.goto(`${server.resolvedUrls.local[0]}studio`);

/** Rows of [name, how loud it should be or null, what was measured]. */
const table = (start) =>
  page.evaluate(async (start) => {
    const { SOUNDS, SOUND_IDS, BED_IDS } = await import("/src/content/sounds.ts");
    const { TEMPERS } = await import("/src/content/music.ts");
    const { recordSound, recordNote, recordBed, recordMusic, measure } = await import(
      "/test/helpers/studio.ts"
    );
    const { LOUDNESS, NOTE_LOUDNESS } = await import("/test/helpers/listen.ts");
    const rows = [];
    const isAsked = (name) => name.startsWith(start);
    for (const id of SOUND_IDS.filter(isAsked))
      rows.push([id, LOUDNESS[SOUNDS[id].rank], measure(await recordSound(id))]);
    for (const [id, loud] of Object.entries(NOTE_LOUDNESS).filter(([id]) => isAsked(id)))
      rows.push([id, loud, measure(await recordNote(id, id === "drone" ? 73.4 : 293.7))]);
    for (const id of BED_IDS.filter((id) => isAsked(`sea: ${id}`)))
      rows.push([`sea: ${id}`, null, measure(await recordBed({ [id]: { level: 1, tone: 1 } }))]);
    for (const temper of Object.keys(TEMPERS).filter((t) => isAsked(`music: ${t}`)))
      rows.push([
        `music: ${temper}`,
        null,
        measure(await recordMusic({ mode: "middling", temper }, 90)),
      ]);
    return rows;
  }, start);

/** Turn each up or down until it is right. The last stage isn't even, so it takes a few goes. */
const gains = (names) =>
  page.evaluate(async (names) => {
    const isAsked = (name) => names.length === 0 || names.includes(name);
    const { SOUNDS, SOUND_IDS } = await import("/src/content/sounds.ts");
    const { INSTRUMENTS } = await import("/src/content/music.ts");
    const { recordSound, recordNote } = await import("/test/helpers/studio.ts");
    const { LOUDNESS, NOTE_LOUDNESS, loudest } = await import("/test/helpers/listen.ts");
    const settle = async (gain, aim, take) => {
      for (let i = 0; i < 5; i++) {
        const off = aim - loudest(await take(gain));
        if (Math.abs(off) < 0.2) break;
        gain *= 10 ** (off / 20);
      }
      return Number(gain.toPrecision(3));
    };
    const found = [];
    for (const id of SOUND_IDS.filter(isAsked)) {
      // The middle of a few, as no two are the same.
      const each = [];
      for (const seed of [1, 2, 3]) {
        const take = (gain) => recordSound(id, seed, gain);
        each.push(await settle(SOUNDS[id].gain, LOUDNESS[SOUNDS[id].rank], take));
      }
      found.push([id, each.sort((a, b) => a - b)[1]]);
    }
    for (const [id, aim] of Object.entries(NOTE_LOUDNESS).filter(([id]) => isAsked(id))) {
      const take = (gain) => recordNote(id, id === "drone" ? 73.4 : 293.7, gain);
      found.push([id, await settle(INSTRUMENTS[id].gain, aim, take)]);
    }
    return found;
  }, names);

/** Pitch upward, from 40 Hz to 16 kHz, and time to the right. */
const picture = (name) =>
  page.evaluate(async (name) => {
    const { recordSound, recordMusic, recordBed } = await import("/test/helpers/studio.ts");
    const { spectra, RATE } = await import("/test/helpers/listen.ts");
    const [kind, which] = name.split(":");
    const open = { level: 0.8, tone: 0.8 };
    const ears =
      kind === "music"
        ? await recordMusic({ mode: "middling", temper: which }, 60)
        : kind === "sea"
          ? await recordBed({ sea: open, wind: open, hull: open }, 30)
          : await recordSound(name);
    const long = kind === "music" || kind === "sea";
    const [seconds, wide, high] = [long ? ears[0].length / RATE : 3, 480, 200];
    const hop = Math.round((seconds * RATE) / wide);
    const all = spectra(ears[0].subarray(0, seconds * RATE), hop);
    const canvas = document.querySelector("canvas");
    Object.assign(canvas, { width: wide, height: high + 18 });
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, wide, high + 18);
    all.forEach((spectrum, x) => {
      for (let y = 0; y < high; y++) {
        const hz = 40 * 400 ** (1 - y / high);
        const much = 20 * Math.log10(spectrum[Math.round((hz * 2048) / RATE)] + 1e-6);
        const light = Math.min(1, Math.max(0, (much + 40) / 75));
        ctx.fillStyle = `hsl(${260 - 220 * light} 90% ${light * 65}%)`;
        ctx.fillRect(x, y, 1, 1);
      }
    });
    ctx.fillStyle = "#fff";
    ctx.font = "13px sans-serif";
    ctx.fillText(`${name}  ${seconds} s, 40 Hz to 16 kHz`, 4, high + 13);
    return canvas.toDataURL("image/png").split(",")[1];
  }, name);

/** Milliseconds a second spent in the sound's own code, and in whatever it calls, by the browser's profiler. */
async function cost(where, seconds) {
  await page.evaluate(async (where) => {
    const [{ listen }, { Session }, { newGame }, helpers] = await Promise.all(
      [
        "/src/sound/room.ts",
        "/src/app/session.ts",
        "/src/sim/game.ts",
        "/test/helpers/fight.ts",
      ].map((from) => import(from)),
    );
    const game = newGame("Trivet Major");
    Object.assign(game.ship, { x: 0, y: 3200, anchored: false, sail: 2, gear: ["muskets"] });
    const boat = helpers.addBoat(game, "pirate");
    if (where === "fight") helpers.joinBattle(game, boat);
    else game.quiet = 1e9;
    console.debug = () => {};
    const session = new Session(game);
    const stop = listen(session);
    const sail = setInterval(() => session.frame(16), 16);
    // Somebody fires at every step of the playback, which is more than anybody can.
    const guns = {
      what: "fired",
      who: 0,
      at: 1,
      by: "guns",
      aim: "hull",
      shots: 2,
      hits: 1,
      lost: 3,
    };
    const shots = setInterval(() => {
      if (session.scene) session.hear({ what: "note", note: guns, scene: session.scene });
    }, 520);
    window.over = () => {
      for (const id of [sail, shots]) clearInterval(id);
      stop();
    };
  }, where);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Profiler.enable");
  await cdp.send("Profiler.setSamplingInterval", { interval: 100 });
  await page.waitForTimeout(3000);
  await cdp.send("Profiler.start");
  await page.waitForTimeout(seconds * 1000);
  const { profile } = await cdp.send("Profiler.stop");
  await page.evaluate(() => window.over());
  const isOurs = ({ callFrame }) => /\/src\/(sound\/|app\/sounds)/.test(callFrame.url);
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const ours = new Set();
  const visit = (node, inside) => {
    const now = inside || isOurs(node);
    if (now) ours.add(node.id);
    for (const id of node.children ?? []) visit(byId.get(id), now);
  };
  visit(profile.nodes[0], false);
  const spent = profile.samples.reduce(
    (sum, id, i) => sum + (ours.has(id) ? profile.timeDeltas[i] : 0),
    0,
  );
  return (spent * 1000) / (profile.endTime - profile.startTime);
}

const pad = (x, n) => String(x).padStart(n);
if (what === "gains") {
  for (const [id, gain] of await gains(process.argv.slice(3))) console.log(`${id} ${gain}`);
} else if (what === "cost") {
  for (const where of ["sea", "fight"]) {
    const ms = await cost(where, 15);
    console.log(
      `${where}: ${ms.toFixed(2)} ms a second, ${(ms / 10).toFixed(3)}% of the main thread`,
    );
  }
} else if (what === "pictures") {
  mkdirSync(dir, { recursive: true });
  const names = process.argv.slice(4);
  for (const name of names.length > 0 ? names : ["alarm", "coin", "guns", "music:day", "sea:"])
    writeFileSync(join(dir, `${name.replace(":", "-")}.png`), await picture(name), "base64");
} else {
  console.log("name              aim   LUFS laptop   peak  length  middle  off centre");
  for (const [name, aim, m] of await table(what))
    console.log(
      `${name.padEnd(16)}${pad(aim ?? "", 5)} ${pad(m.loudest.toFixed(1), 6)} ${pad(m.onLaptop.toFixed(1), 6)} ${pad(m.peak.toFixed(2), 6)} ${pad(m.lasts.toFixed(2), 6)}s ${pad(Math.round(m.brightness), 6)} ${m.offCentre.toExponential(1)}`,
    );
}
await browser.close();
await server.close();
