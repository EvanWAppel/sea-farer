// Cuts what each scene kept out of its recording and joins the pieces into one film. Run by
// `pnpm trailer` after the scenes are recorded; `node trailer/assemble.ts` does it again by itself.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT = join("trailer", "out");
const CLIPS = join(OUT, "clips");
const CUTS = join(OUT, "cuts");
const FILM = join(OUT, "sea-farer-trailer.mp4");
const FPS = 30;
/** How long the film takes to come up out of the dark, and to go back into it. */
const FADE = 0.5;

interface Take {
  from: number;
  to: number;
}

const ffmpeg = (args: string[]): string => {
  const run = spawnSync("ffmpeg", ["-hide_banner", "-nostdin", "-y", ...args], {
    encoding: "utf8",
  });
  if (run.error) throw run.error;
  if (run.status !== 0) throw new Error(`ffmpeg ${args.join(" ")}\n${run.stderr}`);
  return run.stderr;
};

/** When a recording comes back from the black that every scene starts its clock with. */
function clockStart(video: string): number {
  const black = "blackdetect=d=0.2:pic_th=0.98:pix_th=0.06";
  const said = ffmpeg(["-i", video, "-vf", black, "-an", "-f", "null", "-"]);
  const end = /black_end:([\d.]+)/.exec(said)?.[1];
  if (end === undefined) throw new Error(`${video} never goes black, so its clock can't be set`);
  return Number(end);
}

function seconds(file: string): number {
  const asked = ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file];
  return Number(execFileSync("ffprobe", asked, { encoding: "utf8" }));
}

if (!existsSync(CLIPS)) throw new Error("nothing has been recorded: run `pnpm trailer`");
rmSync(CUTS, { recursive: true, force: true });
mkdirSync(CUTS, { recursive: true });

const pieces: string[] = [];
const scenes = readdirSync(CLIPS)
  .filter((f) => f.endsWith(".webm"))
  .sort();
for (const scene of scenes) {
  const video = join(CLIPS, scene);
  const { takes } = JSON.parse(readFileSync(video.replace(/\.webm$/, ".json"), "utf8")) as {
    takes: Take[];
  };
  const zero = clockStart(video);
  takes.forEach(({ from, to }, i) => {
    const piece = join(CUTS, `${scene.replace(/\.webm$/, "")}-${i}.mp4`);
    const [start, length] = [(zero + from).toFixed(3), (to - from).toFixed(3)];
    console.log(`${piece}: ${length}s from ${start}s`);
    ffmpeg([
      ...["-i", video, "-ss", start, "-t", length],
      ...["-vf", `fps=${FPS},format=yuv420p`, "-an"],
      ...["-c:v", "libx264", "-preset", "slow", "-crf", "16", piece],
    ]);
    pieces.push(piece);
  });
}

const list = join(CUTS, "list.txt");
writeFileSync(list, pieces.map((p) => `file '${p.replace(`${CUTS}/`, "")}'\n`).join(""));
const joined = join(CUTS, "joined.mp4");
ffmpeg(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", joined]);
const length = seconds(joined);
const fades = `fade=t=in:st=0:d=${FADE},fade=t=out:st=${(length - FADE).toFixed(3)}:d=${FADE}`;
ffmpeg([
  ...["-i", joined, "-an", "-vf", `${fades},format=yuv420p`],
  ...["-c:v", "libx264", "-preset", "slow", "-crf", "18", "-r", String(FPS)],
  ...["-pix_fmt", "yuv420p", "-movflags", "+faststart", FILM],
]);
console.log(`${FILM}: ${seconds(FILM).toFixed(1)}s`);
