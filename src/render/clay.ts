import { PLATE } from "../content/claiming";
import { SEA as MUCH } from "../content/seas/much-obliged-words";
import { SEA } from "../content/seas/neighbours";
import { SEA as PLEASURE } from "../content/seas/pleasure";
import { DISC } from "../content/tuning";
import { CLAY as C, UR_CONTACTS, UR_GAMESH } from "../content/ur-gamesh";
import { VIEW } from "../content/view";
import { dist, polar, TAU, type Vec } from "../sim/geometry";
import { written } from "../sim/sea-memory";
import type { Game } from "../sim/state";
import { coastRadius, type Island, type World } from "../sim/world";
import { type Camera, inView } from "./camera";
import { cutToDisc } from "./cells";
import { siteSpot } from "./illustrations";
import { border } from "./much-obliged";
import { quarters } from "./neighbours";
import { veins } from "./pleasure";
import { scatter } from "./scatter";

type Pen = CanvasRenderingContext2D;

/** Keep the straight bisectors right out to the actual circular edge. */
export function clayOf(world: World, cells: Vec[][]) {
  const sea = world.regions.find((r) => written(world, r.id)?.plate === "clay");
  if (!sea) return null;
  return outline(sea, cells);
}
function outline(sea: World["regions"][number], cells: Vec[][]) {
  const cell = cells[sea.id] as Vec[];
  const path = new Path2D();
  for (const [i, { x, y }] of cell.entries()) {
    if (i) path.lineTo(x, y);
    else path.moveTo(x, y);
  }
  path.closePath();
  return { sea, path, cell, radius: Math.max(...cutToDisc(cell).map((p) => dist(p, sea))) };
}

export function platesOf(world: World, cells: Vec[][]) {
  return world.regions.flatMap((sea) => {
    const plate = written(world, sea.id)?.plate;
    if (!plate || plate === "clay") return [];
    return [
      { ...outline(sea, cells), ...plate, motifs: plate.motifs.map((svg) => new Path2D(svg)) },
    ];
  });
}
export function drawPlates(
  ctx: Pen,
  plates: ReturnType<typeof platesOf>,
  camera: Camera,
  game: Game,
) {
  for (const { sea, radius, path, cell, ink, wash, opacity, motifs } of plates) {
    if (!inView(camera, sea, radius)) continue;
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, DISC.radius, 0, TAU);
    ctx.clip();
    ctx.clip(path);
    if (sea.name === SEA) quarters(ctx, game, sea, radius, camera);
    ctx.globalAlpha = opacity ?? PLATE.opacity;
    ctx.fillStyle = wash;
    ctx.fill(path);
    if (sea.name === PLEASURE) veins(ctx, sea, radius, camera);
    if (sea.name === MUCH) border(ctx, path, 1 / camera.zoom, cell);
    ctx.globalAlpha = PLATE.opacity;
    ctx.strokeStyle = ink;
    let n = 0;
    for (let x = sea.x - radius; x < sea.x + radius; x += PLATE.gap) {
      for (let y = sea.y - radius; y < sea.y + radius; y += PLATE.gap) {
        const motif = motifs[n++ % motifs.length];
        if (!motif || !inView(camera, { x, y }, PLATE.gap)) continue;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(PLATE.scale, PLATE.scale);
        ctx.stroke(motif);
        ctx.restore();
      }
    }
    ctx.restore();
  }
}

export function drawClay(ctx: Pen, clay: ReturnType<typeof clayOf>, camera: Camera) {
  if (!clay || !inView(camera, clay.sea, clay.radius)) return;
  const { path, sea, radius } = clay;
  const px = 1 / camera.zoom;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, DISC.radius, 0, TAU);
  ctx.clip();
  ctx.clip(path);
  // Leave the bands of depth showing through the wet slip.
  const slip = ctx.createRadialGradient(sea.x, sea.y, 0, sea.x, sea.y, radius);
  slip.addColorStop(0, C.land);
  slip.addColorStop(0.42, C.wet);
  slip.addColorStop(1, C.brick);
  ctx.fillStyle = slip;
  ctx.globalAlpha = C.opacity;
  ctx.fill(path);
  // A potter's finger dragged over the surface leaves a shadow and a wet lip.
  const gap = Math.max(C.grain, C.grainPixels * px);
  const w = (camera.width * px) / 2;
  const h = (camera.height * px) / 2;
  const left = Math.max(sea.x - radius, camera.x - w),
    right = Math.min(sea.x + radius, camera.x + w);
  const top = Math.max(sea.y - radius, camera.y - h),
    bottom = Math.min(sea.y + radius, camera.y + h);
  const tracks = new Path2D();
  for (let i = Math.floor(left / gap) - 2; i * gap < right + gap; i++)
    for (let j = Math.floor(top / gap) - 1; j * gap < bottom + gap; j++) {
      const x = (i + scatter(i, j, 61)) * gap,
        y = (j + scatter(i, j, 62)) * gap;
      const n = (0.2 + scatter(i, j, 63)) * gap;
      tracks.moveTo(x, y);
      tracks.quadraticCurveTo(x + n / 2, y + n * 0.13, x + n, y - n * 0.05);
    }
  ctx.lineWidth = 1.4 * px;
  ctx.globalAlpha = 0.14;
  ctx.strokeStyle = C.brick;
  ctx.stroke(tracks);
  ctx.translate(0, 1.5 * px);
  ctx.strokeStyle = C.light;
  ctx.stroke(tracks);
  ctx.translate(0, -1.5 * px);

  // Stroke into the clip. Only the inside half of each brick gets painted.
  ctx.globalAlpha = 1;
  const unit = px * C.brickWidth * (camera.zoom < VIEW.zoom.islands ? C.distantScale : 1);
  ctx.strokeStyle = C.ochre;
  ctx.lineWidth = 2 * unit;
  ctx.stroke(path);
  ctx.strokeStyle = C.lapis;
  ctx.lineWidth = 1.7 * unit;
  ctx.setLineDash([2 * unit, 0.2 * unit]);
  ctx.stroke(path);
  ctx.strokeStyle = C.glaze;
  ctx.lineWidth = 0.42 * unit;
  ctx.stroke(path);
  ctx.restore();
}

const views = new Map<string, (typeof UR_CONTACTS)[number]["view"]>(
  UR_CONTACTS.map((c) => [c.island, c.view]),
);

/** Reserve space for the site's picture even before it is discovered. */
export function carving(world: World, island: Island) {
  if (world.regions[island.region]?.name !== UR_GAMESH) return null;
  const view = views.get(island.name);
  if (!view) return null;
  const sites = world.sites
    .filter((s) => s.island === island.id)
    .map((s) => {
      const spot = siteSpot(s, island);
      return { x: s.x + spot.x, y: s.y + spot.y, r: spot.r };
    });
  const size = Math.min(...island.coast);
  const options = [
    island,
    ...Array.from({ length: C.positions }, (_, i) => {
      const off = polar((i * TAU) / C.positions, size * C.offset);
      return { x: island.x + off.x, y: island.y + off.y };
    }),
  ];
  const room = (p: Vec) =>
    Math.min(C.pictureRadius, size - dist(p, island), ...sites.map((s) => dist(s, p) - s.r));
  const [at] = options.sort((a, b) => room(b) - room(a));
  if (!at) throw Error("missing carving position");
  return { view, x: at.x, y: at.y, size: room(at) };
}

type Carving = NonNullable<ReturnType<typeof carving>>;

/** Coloured reliefs in a circle of radius 54, on the cached land layer. */
export function drawCarving(ctx: Pen, mark: Carving, px: number) {
  const scale = mark.size / 54;
  ctx.save();
  ctx.translate(mark.x, mark.y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.min(2, Math.max(1, px / scale));
  ctx.lineJoin = "round";
  const cut = (d: string, fill?: string) => {
    const path = new Path2D(d);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(path);
    }
    ctx.stroke(path);
  };
  const shift = (x: number, y: number, draw: () => void) => {
    ctx.save();
    ctx.translate(x, y);
    draw();
    ctx.restore();
  };
  switch (mark.view) {
    case "ziggurat":
      cut("M-45 24L-42 8H-33L-30 -8H-22L-19 -23H19L22 -8H30L33 8H42L45 24Z", C.ochre);
      cut("M-13 -23V-40H13V-23Z M-42 8H42V12H-42Z M-30 -8H30V-4H-30Z", C.lapis);
      cut("M-15 29L-4 -23V-35H4V-23L15 29Z", C.light);
      cut("M-13 22H13 M-11 15H11 M-10 8H10 M-8 1H8 M-7 -6H7 M-5 -13H5");
      break;
    case "cities":
      for (let i = 0; i < 9; i++) {
        const w = 42 - i * 3;
        shift(0, 27 - i * 7, () => {
          cut(`M-${w} 0v-11h8v4h${w - 12}v-7h8v7h${w - 12}v-4h8V0Z`, i % 2 ? C.land : C.ochre);
          cut("M-4 0V-6Q0 -12 4 -6V0Z", C.lapis);
        });
      }
      break;
    case "reeds":
      cut("M-48 16Q-15 0 47 13Q37 34 -7 30Q-38 32 -48 16Z", C.glaze);
      for (const x of [-21, 18])
        shift(x, x < 0 ? -4 : 7, () => {
          cut("M-19 9V-7Q-14 -32 16 -18L23 3L8 12Z", C.ochre);
          cut("M-19 9Q-19 -29 2 -15L8 12Z", C.light);
          cut("M-13 9V-4Q-7 -13 -2 -4L1 10Z", C.ink);
          cut("M5 -18L13 9 M11 -18L18 6 M-23 12L10 15L25 7");
        });
      break;
    case "lake":
      cut(
        "M-46 5Q-40 -18 -17 -12Q-1 -25 18 -13Q46 -8 46 8Q39 22 19 20Q-9 34 -24 19Q-45 18 -46 5Z",
        C.tar,
      );
      ctx.strokeStyle = C.glaze;
      cut("M-35 4Q-24 11 -9 5 M0 13Q10 17 22 12 M11 -3Q24 1 34 -4");
      cut("M-24 0a5 5 0 1 1 10 0Z M1 6a8 8 0 1 1 16 0Z M13 -19a4 4 0 1 1 8 0Z", C.lapis);
      break;
    case "brewery":
      for (const x of [-35, -24, -13, -2, 9])
        shift(x, 0, () => {
          cut("M0 24V-31 M0 5L-8 -6 M0 -3L8 -14");
          cut("M0 -9Q-10 -22 0 -34Q10 -22 0 -9Z", C.ochre);
          cut("M-4 -24L4 -19 M-4 -17L2 -13");
        });
      for (const x of [30, 10])
        shift(x, x === 30 ? 0 : 8, () => {
          cut("M-7 -15H7V-9Q23 -2 6 23H-6Q-23 -2 -7 -9Z", C.brick);
          cut("M-12 0H12L11 7H-11Z", C.glaze);
        });
      break;
    case "library":
      cut("M-38 30V-29H38V30Z", C.brick);
      for (const y of [-18, 0, 18])
        for (const x of [-24, -8, 8, 24])
          shift(x, y, () => {
            cut("M-7 6L-6 -7H7L6 6Z", C.land);
            cut("M-4 -3h7l-6 2Z M-4 2h7l-6 2Z", C.ink);
          });
      break;
    case "mine":
      cut("M-46 21L-34 -9L-13 -17L3 -37L22 -22L44 18Z", C.brick);
      cut("M-42 12L-24 -5L-12 -2L11 -26L-8 6L-23 2Z", C.glaze);
      cut("M-5 20V-5H23V20Z", C.ink);
      cut("M-11 21V-11H29V21H23V-5H-5V21Z", C.ochre);
      cut("M5 11L-13 35 M13 11L24 35 M-3 24H18 M-9 30H21");
      break;
    case "cedars":
      cut("M-45 18L-6 -39L38 20Z", C.ochre);
      cut("M-22 -16L-6 -39L10 -18L-6 -24Z", C.light);
      for (const x of [-30, -8, 16, 31])
        shift(x, x === 16 ? 4 : -5, () => {
          cut("M0 31V-11");
          cut("M-15 17L-5 8H-12L-4 0H-9L0 -14L10 0H5L13 8H6L15 17Z", C.cedar);
        });
      break;
    case "shrine":
      cut("M-34 25H34 M-30 30H30 M-22 20V-16H22V20Z", C.light);
      cut("M-26 -16V-23H26V-16Z", C.lapis);
      cut("M-10 20V-9H10V20Z", C.ink);
      cut("M30 8L40 -20 M30 7L22 18L34 22Z", C.ochre);
  }
  ctx.restore();
}

/** A pair of reed impressions below the baseline, within the existing name width. */
export function clayName(ctx: Pen, text: string, x: number, y: number) {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = C.light;
  ctx.fillStyle = C.ink;
  ctx.lineWidth = 5;
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
  ctx.translate(x, y + 5);
  ctx.fill(new Path2D("M-15 -2L-1 0L-15 2L-13 0Z M15 -2L1 0L15 2L13 0Z"));
  ctx.restore();
}

/** Paint over the cached clay so the smoke can move and the first ruin survives either ending. */
export function drawTemple(
  ctx: Pen,
  island: Island,
  mark: Carving,
  ruin: boolean,
  result: "burned" | "kept" | null,
  time: number,
  px: number,
) {
  if (!ruin && !result) return;
  const main = mark.view === "ziggurat" || mark.view === "shrine";
  const size = Math.max(C.temple.minPixels * px, mark.size * (main ? 1 : C.temple.share));
  ctx.save();
  ctx.translate(mark.x, mark.y + (main ? 0 : mark.size * C.temple.offset));
  ctx.scale(size / 54, size / 54);
  ctx.lineJoin = "round";
  ctx.lineWidth = 2;
  ctx.strokeStyle = C.light;
  const path = new Path2D(
    ruin
      ? "M-45 24V9H-33V-7H-24V-31L-13 -25L-9 -30V-10L0 -4L9 -17V-36L19 -26L24 -29V-6H34V10H45V24ZM-6 24V10Q0 2 6 10V24Z"
      : "M-45 24V8H-32V-9H-18V-30H18V-9H32V8H45V24Z",
  );
  if (ruin || !main || 1 / px < VIEW.zoom.regions) {
    ctx.fillStyle = ruin ? C.temple.shell : C.lapis;
    ctx.fill(path, "evenodd");
    ctx.stroke(path);
  }
  if (!ruin) {
    if (!main) ctx.scale(C.temple.plume, C.temple.plume);
    ctx.translate(0, mark.view === "ziggurat" ? -40 : mark.view === "shrine" ? -23 : -30);
    // The pale edges go down first, or each puff would be outlined over the last.
    for (const edge of [3, 0]) {
      ctx.fillStyle = edge ? C.light : C.temple.smoke;
      for (let i = 0; i < C.temple.puffs; i++) {
        const age = (i + time * C.temple.speed) % C.temple.puffs;
        ctx.globalAlpha = 1 - age / C.temple.puffs;
        ctx.beginPath();
        ctx.arc(Math.sin(age) * 6 + age * 2, -age * 12, 7 + age * 2 + edge, 0, TAU);
        ctx.fill();
      }
    }
  }
  ctx.restore();
  if (result !== "burned") return;
  for (const angle of C.temple.crowd) {
    const at = polar(angle, coastRadius(island, angle));
    ctx.save();
    ctx.translate(island.x + at.x, island.y + at.y);
    const unit = Math.max(px, C.temple.figure);
    ctx.scale(unit, unit);
    ctx.strokeStyle = C.tar;
    ctx.lineWidth = 1.4;
    ctx.fillStyle = C.temple.people;
    const robe = new Path2D("M-4 0L-2 -9Q0 -11 2 -9L4 0ZM-2 0V3M2 0V3M-2 -8L-6 -12M2 -8L6 -12");
    ctx.fill(robe);
    ctx.stroke(robe);
    ctx.beginPath();
    ctx.arc(0, -13, 3, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
