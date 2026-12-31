// Keeps the planet of a name as the one everybody plays on (T-1007), in src/content/planet-data.ts:
//   pnpm freeze "Brim Adjacent Again"
// It has to be within the limits in src/bot/planets.ts. What the player sees it called is in
// src/content/planet.ts, and isn't changed by this. Games already begun keep the planet they have.
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { build } from "vite";

const name = process.argv[2];
if (!name) throw new Error("say which planet, by name");
const outDir = "node_modules/.cache/freeze";
await build({ logLevel: "error", build: { ssr: "src/bot/freeze.ts", outDir, emptyOutDir: true } });
const { dataOf } = await import(new URL(`../${outDir}/freeze.js`, import.meta.url).href);
const text = dataOf(name);
const to = "src/content/planet-data.ts";
writeFileSync(new URL(`../${to}`, import.meta.url), text);
const kB = (bytes) => `${(bytes / 1000).toFixed(1)} kB`;
console.log(`${name} is in ${to}: ${kB(text.length)}, ${kB(gzipSync(text).length)} gzipped.`);
