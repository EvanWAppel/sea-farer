import { CONTACTS, MONUMENT } from "../content/contacts";
import { type LANDMARKS, type LandmarkId, MARKS, type MarkId } from "../content/tales";
import { LABEL } from "../content/view";
import { TAU } from "../sim/geometry";
import { questOn } from "../sim/quests";
import { landOf } from "../sim/regions";
import { written } from "../sim/sea-memory";
import { plinth } from "../sim/seas/reasonable";
import type { Game } from "../sim/state";
import { coastRadius, type Island } from "../sim/world";
import { type Camera, inView, toScreen } from "./camera";
import { INK, LAND, lettering, look, PAPER } from "./ink";
import { drawQuest } from "./marks";
import { drawMonument } from "./monument";
import { type Box, leader, meets, placeLabel, type SeaName } from "./names";

/** Hand-made places have a hand of their own: whoever drew them in wasn't one of the surveyors. */
const HAND = '"Snell Roundhand", "Apple Chancery", "Segoe Script", "URW Chancery L", cursive';

type Point = readonly [number, number];
type Pen = CanvasRenderingContext2D;

function line(ctx: Pen, ...points: Point[]): void {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.stroke();
}

function arc(ctx: Pen, x: number, y: number, r: number, from = 0, to = TAU): void {
  ctx.beginPath();
  ctx.arc(x, y, r, from, to);
  ctx.stroke();
}

/** A line that has been drawn without a ruler. */
function curve(ctx: Pen, [x, y]: Point, by: Point, to: Point): void {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(...by, ...to);
  ctx.stroke();
}

type Small = Exclude<
  LandmarkId,
  {
    [Id in LandmarkId]: (typeof LANDMARKS)[Id] extends { continent: true } ? Id : never;
  }[LandmarkId]
>;

/** One small drawing each, about the origin in a space 28 units across. */
const DRAWINGS: Record<Small, (ctx: Pen) => void> = {
  // A desk with a chair on each side.
  complaints: (ctx) => {
    line(ctx, [-6, -1], [6, -1.4]);
    line(ctx, [-5, -1], [-5, 7]);
    line(ctx, [5, -1.2], [5, 7]);
    line(ctx, [-12, -6], [-11.5, 2], [-7.5, 2], [-7.5, 7]);
    line(ctx, [-11.5, 2], [-11.5, 7]);
    line(ctx, [12, -6], [11.5, 2], [7.5, 2], [7.5, 7]);
    line(ctx, [11.5, 2], [11.5, 7]);
    arc(ctx, 1, -2.4, 1.6, Math.PI, 0);
  },
  // A bell on a frame.
  bell: (ctx) => {
    line(ctx, [-10, 9], [-8, -9], [8, -9.4], [10, 9]);
    curve(ctx, [-5, 4], [-3.5, 1], [-3, -4]);
    curve(ctx, [-3, -4], [0, -8.5], [3, -4]);
    curve(ctx, [3, -4], [3.5, 1], [5, 4]);
    line(ctx, [-5.4, 4], [5.4, 4]);
    arc(ctx, 0, 5.6, 1.4);
  },
  // A lighthouse, with the sun just as bright beside it.
  daylight: (ctx) => {
    line(ctx, [-4, 9], [-2.4, -5], [2.4, -5], [4, 9]);
    line(ctx, [-3, -5], [-3, -9], [3, -9], [3, -5]);
    line(ctx, [-3.6, -9], [0, -12], [3.6, -9]);
    line(ctx, [-3.2, 2], [3.2, 1]);
    line(ctx, [-5, -7], [-10, -8.5]);
    line(ctx, [-5, -6], [-10, -4]);
    arc(ctx, 9.5, -7, 2.6);
    for (const a of [0, 1.3, 2.5, 3.8, 5]) {
      const [x, y] = [Math.cos(a), Math.sin(a)];
      line(ctx, [9.5 + x * 3.8, -7 + y * 3.8], [9.5 + x * 5.2, -7 + y * 5.2]);
    }
  },
  // An island, on an island.
  model: (ctx) => {
    curve(ctx, [-13, 7], [-9, -13], [2, -9]);
    curve(ctx, [2, -9], [14, -7], [13, 7]);
    line(ctx, [-13, 7], [13, 7]);
    curve(ctx, [-5, 4], [-3, -4], [1, -2.5]);
    curve(ctx, [1, -2.5], [5, -2], [5, 4]);
    line(ctx, [-5, 4], [5, 4]);
    line(ctx, [8, 4], [10.5, 4]);
    line(ctx, [9.2, 4], [9.2, 0], [10.6, 2.4], [9.2, 2.4]);
  },
  // Up, and down again.
  stairs: (ctx) => {
    line(ctx, [-13, 8], [-10, 8], [-10, 4], [-7, 4], [-7, 0], [-4, 0], [-4, -4], [0, -4]);
    line(ctx, [0, -4], [4, -4], [4, 0], [7, 0], [7, 4], [10, 4], [10, 8], [13, 8]);
    line(ctx, [-13, 1], [-3, -11]);
    line(ctx, [3, -11], [13, 1]);
    line(ctx, [-3, -11], [3, -11]);
  },
  // Trees in rows, each with its label.
  orchard: (ctx) => {
    for (const [x, y] of [
      [-9, -5],
      [0, -6],
      [9, -5],
      [-9, 6],
      [0, 5],
      [9, 6],
    ] as const) {
      arc(ctx, x, y - 2, 2.9);
      line(ctx, [x, y + 1], [x, y + 4]);
      line(ctx, [x + 1.4, y + 2.6], [x + 3.4, y + 2.6]);
    }
  },
  // Shelves, and what is on them.
  property: (ctx) => {
    line(ctx, [-12, 8], [-12, -7], [0, -12], [12, -7], [12, 8]);
    line(ctx, [-12, -2], [12, -2]);
    line(ctx, [-12, 3.5], [12, 3.5]);
    arc(ctx, -7, -4.4, 2);
    line(ctx, [-2, -2.2], [-1, -6.5], [2, -6.5], [3, -2.2]);
    line(ctx, [7, -2.2], [7, -6], [9, -6]);
    line(ctx, [-9, 3.3], [-9, 0], [-5, 0], [-5, 3.3]);
    arc(ctx, 1, 1.4, 1.8);
    line(ctx, [5, 3.2], [9, 0]);
  },
  // Threads, and a wave coming off the end of them.
  loom: (ctx) => {
    line(ctx, [-12, -9], [-12, 9]);
    line(ctx, [12, -9], [12, 9]);
    line(ctx, [-13.5, -6], [13.5, -6.4]);
    for (let x = -9; x <= 9; x += 3) line(ctx, [x, -6], [x, 1]);
    for (const y of [2.5, 5.5, 8.5]) {
      curve(ctx, [-12, y], [-9, y - 3], [-6, y]);
      curve(ctx, [-6, y], [-3, y + 3], [0, y]);
      curve(ctx, [0, y], [3, y - 3], [6, y]);
      curve(ctx, [6, y], [9, y + 3], [12, y]);
    }
  },
  // Two arches and the beginning of a third.
  bridge: (ctx) => {
    line(ctx, [-14, -4], [6, -4.4], [7.4, -3], [8.6, -4.6]);
    line(ctx, [-14, -7], [5, -7.2]);
    arc(ctx, -10, 6, 5, Math.PI, 0);
    arc(ctx, 1, 6, 5, Math.PI, 0);
    line(ctx, [-4.5, 9], [-4.5, 5]);
    curve(ctx, [6.6, 5], [7, 1], [9, -0.6]);
    line(ctx, [11, -5], [12, -5]);
    line(ctx, [13.4, -5], [14, -5]);
  },
  // A chair, and three walls of a room for it.
  waiting: (ctx) => {
    line(ctx, [-12, 9], [-12, -9], [12, -9], [12, 9]);
    line(ctx, [-3.4, -5], [-3, 2], [3.4, 2], [3.4, 8]);
    line(ctx, [-3, 2], [-3, 8]);
    line(ctx, [6, -5.5], [9.5, -5.5], [9.5, -3], [6, -3], [6, -5.5]);
  },
  // Round, and round, and down. The plug is beside it.
  drain: (ctx) => {
    ctx.beginPath();
    for (let i = 0; i <= 44; i++) {
      const [a, r] = [i * 0.42, 11 - i * 0.22];
      ctx.lineTo(-2 + Math.cos(a) * r, 1 + Math.sin(a) * r * 0.62);
    }
    ctx.stroke();
    line(ctx, [9.6, -9], [13.4, -9], [12.6, -5.6], [10.4, -5.6], [9.6, -9]);
    curve(ctx, [11.5, -9], [6, -14], [3, -6]);
  },
  // Standing stones, about to.
  choir: (ctx) => {
    for (const [x, tall] of [
      [-10, 12],
      [-3.4, 15],
      [3.4, 14],
      [10, 12],
    ] as const) {
      const top = 8 - tall;
      line(ctx, [x - 2.6, 8], [x - 2.2, top + 2]);
      curve(ctx, [x - 2.2, top + 2], [x, top - 2.4], [x + 2.2, top + 2]);
      line(ctx, [x + 2.2, top + 2], [x + 2.6, 8]);
      arc(ctx, x, top + 4.4, 1.2);
    }
  },
  // Columns, and a glass case with nothing in it yet.
  museum: (ctx) => {
    line(ctx, [-13, -6], [0, -12], [13, -6], [-13, -6]);
    for (const x of [-11, -7.5, 7.5, 11]) line(ctx, [x, -6], [x, 8]);
    line(ctx, [-13, 8], [13, 8]);
    line(ctx, [-4, 8], [-4, 0], [4, 0], [4, 8]);
    line(ctx, [-2.4, 3.4], [-0.6, 1.6]);
  },
  // A boat on the beach, with grass in it.
  remains: (ctx) => {
    line(ctx, [-11, 1], [-7, 8], [6, 8], [12, -1]);
    line(ctx, [-11, 1], [12, -1]);
    line(ctx, [0, 0], [4, -11]);
    line(ctx, [1.6, -4.6], [6.6, -5.6]);
    for (const x of [-7, -4, 7]) {
      curve(ctx, [x, 0], [x, -3], [x - 1.6, -5]);
      curve(ctx, [x, 0], [x + 0.4, -3], [x + 1.8, -4]);
    }
  },
};

/** A post with a board for a place without a drawing of its own. */
const board = (ctx: Pen): void => {
  line(ctx, [0, -9], [0.4, 9]);
  line(ctx, [-8, -8], [8, -8.6], [8.4, -1.4], [-7.6, -1], [-8, -8]);
  line(ctx, [-5, -5.6], [5, -6]);
  line(ctx, [-5, -3.4], [2, -3.6]);
};

const isSmall = (id: MarkId): boolean => !MARKS[id].continent;
const drawingOf = (id: MarkId): ((ctx: Pen) => void) => DRAWINGS[id as Small] ?? board;

/** A drawing, once wide in the paper's colour and then in ink, so it reads over coast and contour. */
function drawPlace(ctx: Pen, id: MarkId, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [colour, width] of [
    [LAND, 4.5],
    [INK, 1.2],
  ] as const) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    drawingOf(id)(ctx);
  }
  ctx.restore();
}

function write(ctx: Pen, text: string, x: number, y: number, strength = 1): void {
  ctx.globalAlpha = 0.8 * strength;
  ctx.lineWidth = 4;
  ctx.strokeText(text, x, y);
  ctx.globalAlpha = strength;
  ctx.fillText(text, x, y);
  ctx.globalAlpha = 1;
}

/** Baselines of a name and of the note under it, from the middle of the land, in pixels. */
interface Lines {
  name: number;
  note: number;
  /** How far up the drawing moves to make room. */
  lift: number;
}

const fonts = () => ({ name: lettering(21, "", HAND), note: lettering(15, "", HAND) });
/** Room for the mark of a place to work, which can be anywhere on a coast. */
const MARK = 18;
/** How far over and under the middle of a region its name, its seals and what is said of it reach. */
const REGION = { above: 32, below: 47 };

/**
 * Where to write about a landmark: under its drawing, if the land has room for that inside its coast,
 * and otherwise off the coast, on the side where the ship isn't.
 */
function linesOf(land: Island, zoom: number, half: number, isShipBelow: boolean): Lines {
  const lift = 20;
  const { text } = look;
  const lines = { name: 15 + 15 * text, note: 15 + 33 * text, lift };
  const isInside = (x: number, y: number) =>
    Math.hypot(x, y) + MARK < coastRadius(land, Math.atan2(y, x)) * zoom;
  const [top, bottom] = [lines.name - 15 * text, lines.note + 5 * text];
  // Along the edges too, not only at the corners, or a bay could come in between.
  const across = [-1, -0.5, 0, 0.5, 1].flatMap((x) => [
    isInside(x * half, top),
    isInside(x * half, bottom),
  ]);
  if (across.every(Boolean) && isInside(0, -lift - 28)) return lines;
  const ends = land.coast.map((c, i) => c * Math.sin((i / land.coast.length) * TAU) * zoom);
  if (!isShipBelow) {
    const edge = Math.max(...ends) + MARK;
    return { name: edge + 16 * text, note: edge + 34 * text, lift: 0 };
  }
  const edge = Math.min(...ends) - MARK;
  return { name: edge - 24 * text, note: edge - 6 * text, lift: 0 };
}

/** Every landmark the player has seen: its drawing and its name, or a name right across it. */
export function drawLandmarks(
  ctx: Pen,
  game: Game,
  camera: Camera,
  whole: boolean,
  names?: readonly SeaName[],
): void {
  ctx.save();
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.strokeStyle = PAPER;
  ctx.fillStyle = INK;
  const quest = (land: Island, right: number, top: number) => {
    const what = questOn(game, land);
    if (what) drawQuest(ctx, what, right + LABEL.quest, top);
  };
  for (const { id, island } of game.world.landmarks) {
    const land = landOf(game, island);
    if (!land.seen || !inView(camera, land, land.reach + 120)) continue;
    const { x, y } = toScreen(camera, land);
    const { name: mark, note } = MARKS[id];
    const share = written(game.world, land.region)?.combineShores;
    const name =
      (share && "landmark" in share && share.landmark === id) ||
      CONTACTS.some((c) => c.former === mark && c.island === land.name)
        ? land.name
        : mark;
    if (!isSmall(id)) {
      if (whole && names?.length === 0) continue;
      const wide = land.reach * camera.zoom;
      const size = Math.min(72, Math.max(11, wide * 0.17));
      // It has grown with the land. On the whole chart there is no room for more than that.
      ctx.font = lettering(size, "", HAND, whole ? 1 : look.text);
      // Spread out over the land, as far as the letters will stretch.
      ctx.letterSpacing = whole ? "0px" : `${size * 0.35}px`;
      const sea = names?.[land.region];
      const middle = toScreen(camera, game.world.regions[land.region] ?? land).y;
      const clear =
        sea && sea.y < y
          ? Math.max(y + REGION.above, middle + REGION.below)
          : Math.min(y - REGION.above, middle - REGION.above);
      if (whole && sea && names) {
        const width = ctx.measureText(name).width ?? name.length * LABEL.letter;
        const area = { x, y: clear - size / 2, wide: width, tall: size + LABEL.gap };
        const mark = { x, y, wide: wide * 2, tall: wide * 2 };
        const box = names.some((n) => meets(n, area))
          ? placeLabel(mark, width, area.tall, names, camera)
          : area;
        leader(ctx, mark, box);
        write(ctx, name, box.x, box.y + size / 2);
      } else {
        write(ctx, name, x, y + size * 0.3, 0.7);
        quest(land, x + (ctx.measureText(name).width ?? 0) / 2, y - size * 0.4);
      }
      ctx.letterSpacing = "0px";
      continue;
    }
    const size = whole ? 0.55 : Math.min(1.9, Math.max(0.8, camera.zoom * 2.4));
    const draw = (at: number) =>
      name === MONUMENT
        ? drawMonument(ctx, x, at, whole ? 0.34 : size, plinth(game))
        : drawPlace(ctx, id, x, at, size);
    if (whole) {
      draw(y);
      continue;
    }
    const { name: large, note: small } = fonts();
    ctx.font = large;
    const wide = ctx.measureText(name).width;
    ctx.font = small;
    const half = Math.max(wide, ctx.measureText(note).width) / 2;
    const lines = linesOf(land, camera.zoom, half, game.ship.y > land.y);
    draw(y - lines.lift);
    write(ctx, note, x, y + lines.note, 0.7);
    ctx.font = large;
    write(ctx, name, x, y + lines.name);
    quest(land, x + wide / 2, y + lines.name - 12 * look.text);
  }
  ctx.restore();
}

/** What is said of places nobody has seen yet, by region. Which island it is said of, it doesn't tell. */
export function hearsayOf(game: Game): Map<number, string> {
  const unseen = game.world.landmarks.filter((l) => !landOf(game, l.island).seen);
  return new Map(
    unseen.map(({ id, island }) => [landOf(game, island).region, `“${MARKS[id].note}”`]),
  );
}

/** One of those, under the name of the region. */
export function writeHearsay(
  ctx: Pen,
  text: string,
  sea: SeaName,
  taken: Box[],
  camera: Camera,
): void {
  ctx.save();
  ctx.font = lettering(LABEL.size, "", HAND, 1);
  ctx.fillStyle = INK;
  const width = ctx.measureText(text).width ?? text.length * LABEL.letter;
  // A sea may be out of shot altogether while the chart is zooming.
  const near =
    sea.x + width > 0 &&
    sea.x - width < camera.width &&
    sea.y + sea.tall > 0 &&
    sea.y - sea.tall < camera.height;
  if (near) {
    const box = placeLabel(sea, width, LABEL.line, taken, camera);
    taken.push(box);
    write(ctx, text, box.x, box.y + LABEL.line / 2, 0.75);
  }
  ctx.restore();
}
