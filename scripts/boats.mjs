// A picture sheet of boats (T-L02): the six hulls, as whoever, however pushed, sound, hurt and laden.
//   node scripts/boats.mjs
// Writes shots/boats-<drive>.png, large enough to look at; shots/boats-usual.png, at the size of the game's
// usual view; and shots/boats-far.png, from high up.
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const server = await createServer({
  logLevel: "error",
  server: { port: 0, host: "localhost", hmr: false },
  // The page only loads our own modules, so there is nothing to look for.
  optimizeDeps: { noDiscovery: true, entries: [] },
});
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1500, height: 1000 },
  deviceScaleFactor: 2,
});
page.on("pageerror", (e) => {
  throw e;
});
await page.route("**/sheet", (route) =>
  route.fulfill({ contentType: "text/html", body: "<body style='margin:0'><canvas></canvas>" }),
);
await page.goto(`${url}sheet`);

/** Draw one sheet: a row for each look, a column for each hull. `zoom` is the chart's, or null to fill the cell. */
const sheet = async (name, looks, zoom, cell) => {
  const { width, height } = await page.evaluate(
    async ({ looks, zoom, cell }) => {
      const [{ drawVessel }, { trimOf }, { HULLS, HULL_IDS }, { INK, SEA, lettering }] =
        await Promise.all([
          import("/src/render/paint.ts"),
          import("/src/render/rigging.ts"),
          import("/src/content/hulls.ts"),
          import("/src/render/ink.ts"),
        ]);
      const canvas = document.querySelector("canvas");
      const [wide, tall] = cell;
      const size = { width: wide * HULL_IDS.length, height: tall * looks.length };
      canvas.width = size.width * 2;
      canvas.height = size.height * 2;
      canvas.style.width = `${size.width}px`;
      const ctx = canvas.getContext("2d");
      ctx.scale(2, 2);
      ctx.fillStyle = SEA[1][1];
      ctx.fillRect(0, 0, size.width, size.height);
      looks.forEach(({ says, wind = 0.9, heading = 0, time = 3, ...look }, row) => {
        HULL_IDS.forEach((kind, i) => {
          const k = zoom
            ? Math.max(1.5, 0.45 / zoom) * (HULLS[kind].radius / HULLS.skiff.radius) * zoom
            : (wide * 0.8) / 56;
          ctx.save();
          ctx.translate((i + 0.5) * wide - (zoom ? 0 : 6), (row + 0.5) * tall);
          ctx.rotate(heading);
          ctx.scale(k, k);
          const usual = {
            kind,
            livery: "player",
            hull: 100,
            rig: 100,
            sail: 2,
            gear: [],
            laden: 0,
          };
          drawVessel(ctx, { ...usual, ...look }, trimOf(0, wind, 40, time), time, k);
          ctx.restore();
        });
        ctx.fillStyle = INK;
        ctx.font = lettering(12);
        ctx.fillText(says, 6, row * tall + 14);
      });
      return size;
    },
    { looks, zoom, cell },
  );
  const clip = { x: 0, y: 0, width, height };
  await page.screenshot({ path: `shots/${name}.png`, clip, fullPage: true });
};

const gear = ["guns", "guns", "muskets", "grapnels", "chaser"];
for (const drive of ["sail", "steam", "solar", "diesel", "nuclear"])
  await sheet(
    `boats-${drive}`,
    [
      { says: `${drive}, sound`, drive },
      { says: "badly hurt", drive, hull: 15, rig: 35, livery: "honest" },
      { says: "laden and armed", drive, laden: 1, gear, wind: -2 },
    ],
    null,
    [250, 230],
  );
const all = [
  { says: "player" },
  { says: "trader, laden", livery: "honest", laden: 0.7, heading: 0.4 },
  { says: "pirate, armed", livery: "pirate", gear: ["guns", "guns"], heading: -0.4 },
  { says: "furled", sail: 0 },
  { says: "head to wind", wind: 3.1 },
  { says: "hurt", hull: 30, rig: 40, livery: "honest" },
  ...["steam", "solar", "diesel", "nuclear"].map((drive) => ({ says: drive, drive })),
];
await sheet("boats-usual", all, 0.62, [170, 130]);
await sheet("boats-far", all, 0.2, [90, 70]);
await browser.close();
await server.close();
