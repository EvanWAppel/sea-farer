// Tiles a frame of the film for every half second into sheets, to be looked at before anybody else sees
// it. Run by `pnpm trailer`; `node trailer/sheets.ts` does it again by itself..
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const OUT = join("trailer", "out");
const FILM = join(OUT, "sea-farer-trailer.mp4");
const SHEETS = join(OUT, "sheets");
/** Frames across a sheet and down it, how wide each is, and how many there are in a second. */
const [ACROSS, DOWN, WIDE, EACH] = [3, 4, 640, 2];

rmSync(SHEETS, { recursive: true, force: true });
mkdirSync(SHEETS, { recursive: true });
const tiled = `fps=${EACH},scale=${WIDE}:-1,tile=${ACROSS}x${DOWN}:padding=6:color=red`;
execFileSync("ffmpeg", [
  ...["-v", "error", "-y", "-i", FILM, "-vf", tiled],
  ...["-q:v", "3", join(SHEETS, "%02d.jpg")],
]);
const seconds = (ACROSS * DOWN) / EACH;
for (const [i, sheet] of readdirSync(SHEETS).sort().entries())
  console.log(`${join(SHEETS, sheet)}: from ${i * seconds}s, ${1 / EACH}s apart`);
