import { ON_CHART } from "../content/empire-words";
import { ATTACK } from "../content/power-words";
import { POWERS, type PowerId } from "../content/powers";
import { TAU, type Vec } from "../sim/geometry";
import { raidOdds } from "../sim/raids";
import { landOf } from "../sim/regions";
import { isHungry } from "../sim/stability";
import { type Game, type Holding, ticksIn } from "../sim/state";
import { GAP, type Holder, hatchOf, LINES } from "./borders";
import { toScreen } from "./camera";
import { inset } from "./cells";
import type { Scene } from "./chart";
import { forShow, INK, lettering, look, PAPER, POWER_INK, RED } from "./ink";
import { drawCount, flagCounts } from "./signs";

/** How wide the softer band inside a region's border is, in pixels. */
const BAND = 9;
/** How much wider everything is with stronger patterns, and how far apart the strokes across are. */
const STRONG = { wider: 1.7, apart: 15 };

/** What is drawn for one holder, for every region it is wanted in. */
interface Tint {
  wash: Path2D;
  band: Path2D;
  line: Path2D;
  hatch: Path2D;
}

function trace(path: Path2D, corners: readonly Vec[]): void {
  corners.forEach(({ x, y }, i) => {
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  });
  path.closePath();
}

/**
 * Regions somebody controls: washed in their colour, inside a line of a kind of their own where others
 * have faint dashes. With two in control of one, their lines run side by side. The player's comes first.
 *
 * All of a colour is drawn at once, and set in from the border rather than clipped to it: a clip for
 * each region took longer than the rest of the chart.
 */
export function drawRealm(
  ctx: CanvasRenderingContext2D,
  cells: readonly (readonly Vec[])[],
  ours: readonly boolean[],
  theirs: readonly (readonly PowerId[])[],
  px: number,
): void {
  const { strong } = look;
  const wider = strong ? STRONG.wider : 1;
  const tints = new Map<Holder, Tint>();
  const tintOf = (holder: Holder): Tint => {
    const tint = tints.get(holder) ?? {
      wash: new Path2D(),
      band: new Path2D(),
      line: new Path2D(),
      hatch: new Path2D(),
    };
    tints.set(holder, tint);
    return tint;
  };
  cells.forEach((cell, id) => {
    const holders: Holder[] = [...(ours[id] ? (["you"] as const) : []), ...(theirs[id] ?? [])];
    let into = 0;
    holders.forEach((holder, i) => {
      const { wash, band, line, hatch } = tintOf(holder);
      const { wide, lanes, hatch: degrees } = LINES[holder];
      for (let lane = 0; lane < lanes; lane++) {
        trace(line, inset(cell, (into + (wide * wider) / 2) * px));
        into += wide * wider + GAP;
      }
      if (i > 0) return;
      trace(wash, cell);
      trace(band, inset(cell, (BAND / 2) * px));
      if (!strong) return;
      for (const [a, b] of hatchOf(cell, degrees, STRONG.apart * px)) {
        hatch.moveTo(a.x, a.y);
        hatch.lineTo(b.x, b.y);
      }
    });
  });
  for (const [holder, { wash, band, line, hatch }] of tints) {
    const { wide, dash, round } = LINES[holder];
    const ink = holder === "you" ? RED : POWER_INK[holder];
    ctx.lineCap = "butt";
    ctx.fillStyle = ink;
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.09;
    ctx.fill(wash);
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = BAND * px;
    ctx.stroke(band);
    if (strong) {
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 1.2 * px;
      ctx.stroke(hatch);
    }
    ctx.lineCap = round ? "round" : "butt";
    ctx.setLineDash(dash.map((n) => n * (round && n < 1 ? 1 : wider) * px));
    // The sea by the rim is nearly as dark as the inks are, so there is paper under each line.
    ctx.strokeStyle = PAPER;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = (wide * wider + 1.6) * px;
    ctx.stroke(line);
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 1;
    ctx.lineWidth = wide * wider * px;
    ctx.stroke(line);
    ctx.setLineDash([]);
  }
  ctx.lineCap = "butt";
  ctx.globalAlpha = 1;
}

/** What the chart says is wrong on an island: raiders on their way, or something less. */
function markOn(game: Game, holding: Holding): "raid" | "trouble" | null {
  if (holding.raid) return "raid";
  return holding.stage !== "calm" || isHungry(holding, game) ? "trouble" : null;
}

/** Flags on the islands held, with whatever is wrong beside them. Names too, on the whole chart. */
export function drawHoldings(ctx: CanvasRenderingContext2D, scene: Scene, whole: boolean): void {
  const { camera, game, point } = scene;
  const placed = game.holdings.map((holding) => {
    const island = landOf(game, holding.island);
    return { holding, region: island.region, name: island.name, ...toScreen(camera, island) };
  });
  // Something aboard may want to go there too, and its flag flies the other way.
  const wanted = new Set(game.trades.map((t) => t.to));
  const size = whole ? 0.72 : 1;
  const counts = whole ? flagCounts(placed) : null;
  for (const at of placed) {
    const { holding, x, y } = at;
    const mark = markOn(game, holding);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    if (counts?.get(at) !== 0) drawPennant(ctx);
    ctx.translate(wanted.has(holding.island) ? 26 : 13, -13);
    if (mark === "trouble") drawTrouble(ctx);
    if (mark === "raid") drawRaid(ctx);
    ctx.restore();
  }
  if (counts) for (const [at, count] of counts) if (count) drawCount(ctx, at, count);
  // Words last, so that no flag is planted in one.
  const taken: Box[] = [];
  for (const { holding, name, x, y } of placed) {
    if (!holding.raid) continue;
    const lines = raidWords(game, holding, name, whole);
    // Write away from the cluster on the whole chart.
    const side = whole && outward(game, holding) < 0 ? "right" : "left";
    const from =
      side === "right" ? x - 16 * size : x + (wanted.has(holding.island) ? 39 : 26) * size;
    const level = clearOf(taken, lines, from, y - 13 * size + 4, side);
    lines.forEach((text, i) => {
      label(ctx, text, from, level + i * lineHeight(), side);
    });
  }
  if (!point) return;
  for (const { holding, name, x, y } of placed)
    if (point.islands.includes(holding.island)) {
      drawPointer(ctx, x, y, point.left);
      if (whole && !holding.raid) label(ctx, name, x + 25, y - 9);
    }
}

/** How far apart lines of words are, and about how wide a letter is. In pixels. */
const lineHeight = () => 14 * look.text;
const letter = () => 6.5 * look.text;

/** Where some words are, by the baselines of the first and the last line. */
interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** The first level, going down from here, where these words run into none that are there already. */
function clearOf(
  taken: Box[],
  lines: readonly string[],
  x: number,
  y: number,
  side: "left" | "right",
): number {
  // Near enough. Measuring them is slow, and they are drawn every frame.
  const wide = Math.max(...lines.map((text) => text.length)) * letter();
  const left = side === "right" ? x - wide : x;
  const tall = (lines.length - 1) * lineHeight();
  let top = y;
  const inWay = () =>
    taken.find(
      (b) =>
        left < b.right &&
        b.left < left + wide &&
        top < b.bottom + lineHeight() &&
        b.top < top + tall + lineHeight(),
    );
  for (let box = inWay(); box; box = inWay()) top = box.bottom + lineHeight();
  taken.push({ left, right: left + wide, top, bottom: top + tall });
  return top;
}

/** When a raid lands. One of a power's says whose it is, and what its chances are, on a line of its own. */
function raidWords(game: Game, holding: Holding, name: string, whole: boolean): string[] {
  const { raid } = holding;
  if (!raid) return [];
  const days = (raid.lands - game.tick) / ticksIn(1);
  if (!raid.by) return [whole ? ON_CHART.raidAt(name, days) : ON_CHART.raid(days)];
  const them = POWERS[raid.by].short;
  const odds = Math.round(raidOdds(game, holding, raid) * 100);
  return [
    whole ? ATTACK.onChart(name, them, days) : ATTACK.close(them, days),
    ATTACK.oddsOnChart(raid.strength, odds),
  ];
}

/** Swallow-tailed, and flown to the left, so it can't be taken for the flag at home. */
export function drawPennant(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = RED;
  ctx.beginPath();
  for (const [dx, dy] of [
    [0, -20],
    [-14, -20],
    [-10, -15.5],
    [-14, -11],
    [0, -11],
  ] as const)
    ctx.lineTo(dx, dy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillRect(-1, -21, 2, 21);
}

/** A paper triangle with a stroke and a dot in it. */
function drawTrouble(ctx: CanvasRenderingContext2D): void {
  ctx.lineJoin = "round";
  ctx.fillStyle = "#fbf4e0";
  ctx.strokeStyle = RED;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(7.5, 6);
  ctx.lineTo(-7.5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = RED;
  ctx.fillRect(-0.9, -2.5, 1.8, 4.6);
  ctx.fillRect(-0.9, 3, 1.8, 1.8);
}

/** A solid red disc with two crossed blades. */
function drawRaid(ctx: CanvasRenderingContext2D): void {
  ctx.lineCap = "round";
  ctx.fillStyle = RED;
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 9.5, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 1.8;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(5 * side, -5);
    ctx.lineTo(-4.5 * side, 4.5);
    ctx.moveTo(-5 * side, 1.6);
    ctx.lineTo(-1.6 * side, 5);
    ctx.stroke();
  }
}

/** Rings closing in on a place, over and over. */
function drawPointer(ctx: CanvasRenderingContext2D, x: number, y: number, left: number): void {
  ctx.strokeStyle = RED;
  for (const lag of [0, 0.5]) {
    const beat = 1 - ((forShow(left) * 0.7 + 0.35 + lag) % 1);
    ctx.globalAlpha = 0.25 + beat * 0.75;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, 52 - beat * 28, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Which side of its region an island is on: less than nothing for the left. */
function outward(game: Game, { island }: Holding): number {
  const { x, region } = landOf(game, island);
  return x - (game.world.regions[region]?.x ?? 0);
}

export function label(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  side: "left" | "right" = "left",
): void {
  ctx.font = lettering(13, "italic 700");
  ctx.textAlign = side;
  ctx.lineJoin = "round";
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 4;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = RED;
  ctx.fillText(text, x, y);
}
