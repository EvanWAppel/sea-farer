import { MONUMENT, OLD_MAN } from "../content/contacts";
import {
  DRAWING,
  SETTLEMENT,
  SITE_ART,
  THEME_ART,
  THEME_LAND,
  THEME_WASH,
  WASH,
  type Washes,
} from "../content/drawing";
import { HARBOUR_ART } from "../content/harbour";
import { HILT } from "../content/seas/up-to-the-hilt";
import type { ThemeId } from "../content/themes";
import { UR_GAMESH } from "../content/ur-gamesh";
import type { Game } from "../sim/game";
import { polar, TAU, type Vec, wrap } from "../sim/geometry";
import type { Site } from "../sim/sites";
import { coastRadius, type Island, type World } from "../sim/world";
import { type Camera, inView } from "./camera";
import { homeRooms } from "./home";
import {
  bend,
  blot,
  type Coat,
  fadeAt,
  newCoat,
  type Picture,
  type Points,
  type Roll,
  rolls,
  round,
  shaky,
  siteSpot,
  spotsOn,
  trace,
} from "./illustrations";
import { INK, LAND } from "./ink";
import { settlementSpot, sizeOn } from "./settlements";

/**
 * What a region is like, drawn on its islands (T-H12, D-062): a wash for the land, a palette for
 * whatever else is drawn there, and things of the theme's own scattered over the ground. Each island's
 * scatter is worked out from its number, so it is the same on every frame, reload and save. When a
 * place to work is found or the island is taken, whatever stood in the way goes and nothing else moves.
 */

type Land = Pick<Island, "id" | "coast" | "reach">;
type Range = readonly [number, number];
/** So many for each lot of land, and no more than this. */
type Count = readonly [each: number, most: number];

/** Somewhere a theme's drawings keep out of, about the middle of the island. */
export interface Clearing extends Vec {
  r: number;
}

/** What a region or anything in it is like. Nothing, in the hub. */
export function themeOf(world: Pick<World, "regions">, place: { region: number }): ThemeId | null {
  return world.regions[place.region]?.theme ?? null;
}

/** The colour of an island's ground: the paper, under its region's wash. */
export function landOf(world: Pick<World, "regions">, island: { region: number }): string {
  const theme = themeOf(world, island);
  return theme ? THEME_LAND[theme] : LAND;
}

/** The washes for anything drawn in a place's region. The same ones every time it is asked. */
export function washesIn(world: Pick<World, "regions">, place: { region: number }): Washes {
  const theme = themeOf(world, place);
  return theme ? THEME_WASH[theme] : WASH;
}

const between = (roll: Roll, [least, most]: Range): number => least + (most - least) * roll();

/** The places to work that an island's drawings have to mind: its own, and any just off its coast. */
function sitesBy(world: Pick<World, "sites">, island: Land & Vec): Site[] {
  const near = island.reach + THEME_ART.margin + THEME_ART.clear.atSea;
  return world.sites.filter((site) =>
    site.island === null
      ? Math.hypot(site.x - island.x, site.y - island.y) < near
      : site.island === island.id,
  );
}

const isHeld = (game: Pick<Game, "holdings" | "home">, island: Land): boolean =>
  island.id === game.home || game.holdings.some((h) => h.island === island.id);

/**
 * Where a theme's drawings give way on an island: the drawing and the mark of each place to work that
 * is known, where the buildings stand if the island is the player's, and at home everything that
 * home will ever have.
 */
export function clearingsOn(
  game: Pick<Game, "world" | "holdings" | "home">,
  island: Land & Vec,
): Clearing[] {
  const { clear } = THEME_ART;
  const keep: Clearing[] = [];
  for (const site of sitesBy(game.world, island)) {
    if (!site.known) continue;
    const at = { x: site.x - island.x, y: site.y - island.y };
    if (site.island === null) {
      keep.push({ ...at, r: clear.atSea });
      continue;
    }
    keep.push({ ...at, r: SITE_ART.clear });
    const spot = siteSpot(site, island);
    keep.push({ x: at.x + spot.x, y: at.y + spot.y, r: spot.r + clear.site });
  }
  const s = sizeOn(island);
  if (island.id === game.home) {
    // Home's own parts where it draws them, and every level's from the first.
    const more = HARBOUR_ART.clear * s;
    for (const { x, y, r } of homeRooms(island, game.world.sites)) keep.push({ x, y, r: r + more });
    return keep;
  }
  if (!isHeld(game, island)) return keep;
  // Every place a building may stand, built on yet or not, so that a new one moves nothing.
  const spot = settlementSpot(island, game.world.sites);
  const shore = coastRadius(island, spot);
  const back = polar(spot, 1);
  for (const [along, inland] of Object.values(SETTLEMENT.slots)) {
    const angle = spot + (along * s) / shore;
    const foot = polar(angle, coastRadius(island, angle));
    keep.push({
      x: foot.x - back.x * inland * s,
      y: foot.y - back.y * inland * s - s / 2,
      r: s * clear.town,
    });
  }
  return keep;
}

/** How much room a thing takes about the point it stands on: to each side, above and below. */
interface Box {
  half: number;
  up: number;
  down: number;
}

/** One thing on an island: where it stands, how big it is, and the round it takes up. */
interface Thing extends Vec {
  size: number;
  /** Numbers of its own, the same whatever else is or isn't on the island. */
  roll: Roll;
  cx: number;
  cy: number;
  r: number;
  /** Something else has its place: the drawing of a place to work, or a building. */
  gone: boolean;
}

const touching = (a: Thing, b: Thing): boolean =>
  Math.hypot(a.cx - b.cx, a.cy - b.cy) < (a.r + b.r) * 0.8;

/** An island's ground, and what has been stood on it so far. */
class Ground {
  /** How much land there is to fill, once things are as big as they are drawn here. */
  readonly lots: number;
  /** How many times the size things are here that they are on a small island. */
  readonly scale: number;
  /** How far it is round the coast, near enough. */
  readonly round: number;
  private readonly placed: Thing[] = [];

  constructor(
    readonly island: Land,
    private readonly keep: readonly Clearing[],
  ) {
    const { coast } = island;
    const { lot, grow } = THEME_ART;
    const square = coast.reduce((sum, r) => sum + r * r, 0) / coast.length;
    const lots = (Math.PI * square) / lot;
    const share = Math.min(1, Math.max(0, (lots - grow.from) / (grow.lots - grow.from)));
    this.scale = 1 + (grow.by - 1) * share;
    this.lots = lots / this.scale ** 2;
    this.round = TAU * Math.sqrt(square);
  }

  /** Whether a point is on the land, at least `edge` in from the coast. */
  onLand(x: number, y: number, edge = 0): boolean {
    return Math.hypot(x, y) <= coastRadius(this.island, Math.atan2(y, x)) - edge;
  }

  howMany([each, most]: Count): number {
    return Math.min(most, Math.max(1, Math.round(this.lots * each)));
  }

  /** A size from a range, as big as things are on this island. */
  sized(roll: Roll, sizes: Range): number {
    return between(roll, sizes) * this.scale;
  }

  /** Whether a round is free of everything the drawings give way to. */
  isClear(x: number, y: number, r: number): boolean {
    return this.keep.every((k) => Math.hypot(x - k.x, y - k.y) >= r + k.r);
  }

  /** A thing standing at a point, taking up this much room. */
  thing(at: Vec, size: number, box: Box, roll: Roll): Thing {
    const cy = at.y + (box.down - box.up) / 2;
    const r = Math.hypot(box.half, (box.up + box.down) / 2);
    return { ...at, size, roll, cx: at.x, cy, r, gone: !this.isClear(at.x, cy, r) };
  }

  /**
   * Stand so many things about the island, each wholly on the land, clear of its middle and of each
   * other. All of them come back, those that have had to give way as well, marked as gone.
   */
  put(
    count: Count,
    salt: number,
    sizes: Range,
    edge: number,
    boxOf: (size: number) => Box,
  ): Thing[] {
    const want = this.howMany(count);
    const things: Thing[] = [];
    const spots = spotsOn(this.island, want * THEME_ART.tries, salt, edge);
    for (const [n, spot] of spots.entries()) {
      if (things.length >= want) break;
      const roll = rolls(this.island.id * 4099 + n, salt);
      const size = this.sized(roll, sizes);
      const box = boxOf(size);
      const thing = this.thing(spot, size, box, roll);
      if (Math.hypot(thing.cx, thing.cy) < thing.r + THEME_ART.clear.middle) continue;
      const corners = [
        [-box.half, box.down],
        [box.half, box.down],
        [-box.half, -box.up],
        [box.half, -box.up],
        [0, -box.up],
      ] as const;
      if (!corners.every(([dx, dy]) => this.onLand(spot.x + dx, spot.y + dy, 2))) continue;
      if (this.placed.some((other) => touching(thing, other))) continue;
      this.placed.push(thing);
      things.push(thing);
    }
    return things;
  }
}

/**
 * When a thing shows as the chart comes nearer: with the washes and the biggest things, with the
 * rest of what makes the theme out, or last of all with the small things nobody misses from afar.
 */
type Turn = "first" | "rest" | "fine";

/** Which turn the nth of a kind of thing takes: a quarter first, a quarter next, and half last. */
const turnOf = (n: number): Turn => (n % 2 ? "fine" : n % 4 ? "rest" : "first");

/**
 * A part of an island's scatter, about a point of its own, so that only the parts on the screen need
 * drawing: a picture for each turn.
 */
export interface Stretch extends Vec, Record<Turn, Picture> {
  /** Nothing in it is farther than this from its point. */
  r: number;
}

/** One coat for each of a theme's tints. */
type Coats<T extends readonly string[]> = { [K in keyof T]: Coat };

/** The coats of a theme, a set of them for each square of the island and each turn. */
class Sheet<T extends readonly string[]> {
  private readonly squares = new Map<string, Stretch>();

  /** `tints` are the washes of the coats, in the order they are painted. Nothing is painted out. */
  constructor(private readonly tints: T) {}

  /**
   * The coats for something standing at a spot that goes no farther than `reach` from it: one to
   * each tint, in the same order.
   */
  at(spot: Vec, reach: number, turn: Turn): Coats<T> {
    const { square } = THEME_ART;
    const [i, j] = [Math.floor(spot.x / square), Math.floor(spot.y / square)];
    let have = this.squares.get(`${i} ${j}`);
    if (!have) {
      const coats = () => this.tints.map((tint) => newCoat(tint, null));
      const [x, y] = [(i + 0.5) * square, (j + 0.5) * square];
      have = { x, y, r: 0, first: coats(), rest: coats(), fine: coats() };
      this.squares.set(`${i} ${j}`, have);
    }
    have.r = Math.max(have.r, Math.hypot(spot.x - have.x, spot.y - have.y) + reach);
    return have[turn] as Coats<T>;
  }

  /** The coats for a thing that has been stood on the island. */
  under(thing: Thing, turn: Turn): Coats<T> {
    return this.at(thing, thing.r + Math.abs(thing.cy - thing.y), turn);
  }

  stretches(): Stretch[] {
    return [...this.squares.values()];
  }
}

/** Points worked out about a point, in a measure of their own and turned. */
function frame(x: number, y: number, unit: number, tilt = 0) {
  const [c, s] = [Math.cos(tilt) * unit, Math.sin(tilt) * unit];
  return (points: Points): Points => {
    const out: Points = [];
    for (let i = 0; i + 1 < points.length; i += 2) {
      const [u, v] = [points[i] as number, points[i + 1] as number];
      out.push(x + u * c - v * s, y + u * s + v * c);
    }
    return out;
  };
}

/** Part of a round, as points: from one angle to another, about (x, y). */
function arc(x: number, y: number, r: number, from: number, to: number, n: number): Points {
  const points: Points = [];
  for (let i = 0; i <= n; i++) {
    const angle = from + ((to - from) * i) / n;
    points.push(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
  }
  return points;
}

/** The same points, last first. */
function backward(points: Points): Points {
  const out: Points = [];
  for (let i = points.length - 2; i >= 0; i -= 2)
    out.push(points[i] as number, points[i + 1] as number);
  return out;
}

/** Washed and inked to the one edge. */
function shape(to: Coat, edge: Points): void {
  trace(to.wash, edge, true);
  trace(to.ink, edge, true);
}

/** A small mark of the pen, for a grain of sand or a leaf. */
function tick(to: Coat, x: number, y: number, long: number): void {
  trace(to.ink, [x - long / 2, y, x + long / 2, y + long * 0.3]);
}

/**
 * A conifer standing at (x, y), `tall` high: two skirts of boughs with a wash put loosely over them.
 * Lighter work than the ones that stand where timber is cut, as there are so many more of them.
 */
function pine(to: Coat, x: number, y: number, tall: number, roll: Roll): void {
  const lean = (roll() - 0.5) * 0.12 * tall;
  const half = tall * (0.25 + roll() * 0.06);
  const [top, waist, skirt] = [y - tall, y - tall * 0.54, y - tall * 0.14];
  trace(
    to.ink,
    shaky(roll, tall * 0.025, [
      x + lean,
      top,
      x - half * 0.62 + lean / 2,
      waist,
      x - half * 0.28 + lean / 2,
      waist - tall * 0.05,
      x - half,
      skirt,
      x + half,
      skirt,
      x + half * 0.28 + lean / 2,
      waist - tall * 0.05,
      x + half * 0.62 + lean / 2,
      waist,
    ]),
    true,
  );
  const off = tall * 0.04;
  trace(
    to.wash,
    shaky(roll, tall * 0.05, [
      x + lean - off,
      top + tall * 0.08,
      x - half - off,
      skirt + off,
      x + half * 0.9 - off,
      skirt + off,
    ]),
    true,
  );
  trace(to.ink, [x, skirt, x, y]);
  trace(to.ink, [x + half * 0.55, skirt - tall * 0.07, x + half * 0.1, skirt - tall * 0.24]);
}

/** Standing water, `wide` to each side of (x, y): the water and its near bank, then the wind on it. */
function pool(first: Coat, rest: Coat, x: number, y: number, wide: number, roll: Roll): void {
  bend(first.wash, round(x, y, wide, wide * 0.38, roll, 9), true);
  const from = 0.3 + roll() * 0.2;
  bend(first.ink, arcOf(x, y, wide * 0.9, wide * 0.34, from * Math.PI, (from + 0.55) * Math.PI, 4));
  for (let i = 0; i < 2; i++) {
    const [rx, ry] = [x + (roll() - 0.5) * wide * 0.7, y + (i - 0.5) * wide * 0.24];
    const w = wide * (0.12 + roll() * 0.1);
    bend(rest.ink, [
      rx - w,
      ry,
      rx - w / 3,
      ry - wide * 0.025,
      rx + w / 3,
      ry + wide * 0.025,
      rx + w,
      ry,
    ]);
  }
}

/** Part of a flattened round. */
function arcOf(
  x: number,
  y: number,
  rx: number,
  ry: number,
  from: number,
  to: number,
  n: number,
): Points {
  return arc(0, 0, 1, from, to, n).map((v, i) => (i % 2 ? y + v * ry : x + v * rx));
}

/** A few blades of something that likes wet feet. */
function tuft(to: Coat, x: number, y: number, tall: number, roll: Roll): void {
  const blades = 3 + Math.floor(roll() * 2);
  for (let i = 0; i < blades; i++) {
    const side = i / (blades - 1) - 0.5;
    const high = tall * (0.7 + roll() * 0.3);
    to.ink.moveTo(x + side * tall * 0.25, y);
    to.ink.quadraticCurveTo(x + side * tall * 0.3, y - high * 0.6, x + side * tall, y - high);
  }
  trace(to.ink, [x - tall * 0.6, y + tall * 0.1, x + tall * 0.5, y + tall * 0.1]);
  trace(to.wash, [x - tall * 0.55, y, x, y - tall * 0.9, x + tall * 0.55, y], true);
}

/** The broken lines a chart gives ground that is neither land nor water. */
function sedge(to: Coat, x: number, y: number, long: number, roll: Roll): void {
  for (let i = 0; i < 3; i++) {
    const level = y + (i - 1) * long * 0.22;
    const from = x - long * (0.5 - roll() * 0.2);
    const end = x + long * (0.5 - roll() * 0.2);
    const gap = from + (end - from) * (0.3 + roll() * 0.4);
    trace(to.ink, [from, level, gap - long * 0.06, level]);
    trace(to.ink, [gap + long * 0.06, level, end, level]);
  }
}

/** A stone standing at (x, y), `s` to each side, one face turned from the light. */
function boulder(to: Coat, x: number, y: number, s: number, roll: Roll): void {
  const edge = shaky(roll, s * 0.09, [
    x - s,
    y,
    x - s * 0.82,
    y - s * 0.55,
    x - s * 0.2,
    y - s * 0.92,
    x + s * 0.45,
    y - s * 0.78,
    x + s * 0.92,
    y - s * 0.3,
    x + s,
    y,
  ]);
  shape(to, edge);
  trace(to.ink, [edge[4] as number, edge[5] as number, x + s * 0.12, y - s * 0.42, x + s * 0.3, y]);
  trace(to.ink, [x + s * 0.52, y - s * 0.55, x + s * 0.62, y - s * 0.12]);
}

/** Bare rock breaking the ground: a ridge `long` from end to end, its steep side hatched. */
function outcrop(to: Coat, x: number, y: number, long: number, roll: Roll): void {
  const peaks = 3 + Math.floor(roll() * 2);
  const left = x - long / 2;
  const top: Points = [left, y];
  const tips: [number, number, number][] = [];
  for (let k = 0; k < peaks; k++) {
    const middle = (k + 0.5) / peaks;
    const high = long * (0.2 + roll() * 0.2) * (1 - 0.5 * Math.abs(middle * 2 - 1));
    const px = left + long * (middle + (roll() - 0.5) * 0.08);
    top.push(px, y - high);
    tips.push([px, y - high, high]);
    if (k < peaks - 1) top.push(left + (long * (k + 1)) / peaks, y - high * (0.3 + roll() * 0.3));
  }
  top.push(left + long, y);
  const edge = shaky(roll, long * 0.012, top);
  trace(to.wash, edge, true);
  trace(to.ink, edge);
  for (const [px, py, high] of tips) {
    trace(
      to.ink,
      shaky(roll, long * 0.008, [px, py, px - high * 0.12, py + high * 0.5, px + high * 0.05, y]),
    );
    for (let i = 1; i <= 2; i++)
      trace(to.ink, [
        px + high * 0.22 * i,
        py + high * 0.3 * i,
        px + high * (0.22 * i - 0.1),
        py + high * (0.3 * i + 0.28),
      ]);
  }
  trace(to.ink, [left - long * 0.02, y, left + long * 0.34, y]);
  trace(to.ink, [left + long * 0.52, y, left + long * 0.8, y]);
}

/** Small stones that have come down off something. */
function scree(to: Coat, x: number, y: number, spread: number, roll: Roll): void {
  const stones = 4 + Math.floor(roll() * 3);
  for (let i = 0; i < stones; i++) {
    const [sx, sy] = [x + (roll() - 0.5) * spread * 2, y + (roll() - 0.5) * spread];
    const s = spread * (0.1 + roll() * 0.14);
    trace(to.ink, shaky(roll, s * 0.25, [sx - s, sy, sx - s * 0.2, sy - s, sx + s, sy]), true);
  }
}

/** A clipped hedge, `long` from end to end, one end a little higher up the slope than the other. */
function hedge(to: Coat, x: number, y: number, long: number, roll: Roll): void {
  const high = long * 0.12 + 2.5 + roll() * 1.5;
  const rise = (roll() - 0.5) * long * 0.2;
  const bumps = Math.max(3, Math.round(long / (high * 1.15)));
  const base = (t: number): [number, number] => [x - long / 2 + long * t, y + rise * (t - 0.5)];
  const knots: [number, number][] = [];
  const tops: [number, number][] = [];
  for (let k = 0; k <= bumps; k++) {
    const [kx, ky] = base(k / bumps);
    knots.push([kx, ky - high * 0.55]);
    if (k === bumps) break;
    const [mx, my] = base((k + 0.5) / bumps);
    tops.push([mx, my - high * (1.3 + roll() * 0.3)]);
  }
  for (const path of [to.wash, to.ink]) {
    path.moveTo(...base(0));
    path.lineTo(...(knots[0] as [number, number]));
    tops.forEach((top, k) => {
      path.quadraticCurveTo(...top, ...(knots[k + 1] as [number, number]));
    });
    path.lineTo(...base(1));
    path.closePath();
  }
  // The side away from the light.
  for (let k = 1; k < bumps; k += 2) {
    const [sx, sy] = base((k + 0.75) / bumps);
    trace(to.ink, [sx, sy - high * 0.12, sx, sy - high * 0.5]);
  }
}

/**
 * Three beds cut into a slope, one above another: the beds and the edge of each, then the walls that
 * hold them up and what grows on them.
 */
function terrace(
  beds: Coat,
  green: Coat,
  rest: Coat,
  x: number,
  y: number,
  wide: number,
  roll: Roll,
): void {
  const step = wide * 0.13;
  const lines: Points[] = [];
  for (let k = 0; k < 4; k++) {
    const half = (wide / 2) * (1 - 0.13 * k);
    const level = y - k * step;
    const cup = step * 0.45;
    lines.push(
      shaky(roll, wide * 0.008, [
        x - half,
        level - cup,
        x - half * 0.5,
        level,
        x + half * 0.5,
        level,
        x + half,
        level - cup,
      ]),
    );
  }
  const [front, middle, far, back] = lines as [Points, Points, Points, Points];
  trace(green.wash, [...front, ...backward(back)], true);
  trace(beds.wash, [...middle, ...backward(far)], true);
  for (const line of lines) bend(green.ink, line);
  for (let k = 0; k < 3; k++) {
    const half = (wide / 2) * (1 - 0.13 * k);
    for (let i = 0; i < 5; i++) {
      const tx = x - half * 0.8 + ((half * 1.6) / 4) * i + (roll() - 0.5) * step * 0.3;
      trace(rest.ink, [tx, y - k * step + step * 0.1, tx, y - k * step + step * 0.38]);
      tick(rest, tx + step * 0.3, y - (k + 0.55) * step, wide * 0.03);
    }
  }
}

/** A tree somebody trims: a ball, a cone, or one ball on another. */
function topiary(to: Coat, x: number, y: number, tall: number, roll: Roll): void {
  const kind = Math.floor(roll() * 3);
  const stem = tall * (kind === 1 ? 0.25 : 0.42);
  trace(to.ink, [x, y, x, y - stem]);
  trace(to.ink, [x - tall * 0.1, y, x + tall * 0.3, y + tall * 0.02]);
  if (kind === 1) {
    shape(
      to,
      shaky(roll, tall * 0.02, [x - tall * 0.27, y - stem, x, y - tall, x + tall * 0.27, y - stem]),
    );
    trace(to.ink, [
      x + tall * 0.08,
      y - stem - tall * 0.08,
      x + tall * 0.03,
      y - stem - tall * 0.3,
    ]);
    return;
  }
  const low = y - stem - tall * (kind === 0 ? 0.27 : 0.2);
  const heads = [round(x, low, tall * (kind === 0 ? 0.3 : 0.27), tall * 0.24, roll, 7)];
  if (kind === 2) heads.push(round(x, y - stem - tall * 0.5, tall * 0.17, tall * 0.15, roll, 6));
  for (const head of heads) {
    bend(to.wash, head, true);
    bend(to.ink, head, true);
  }
  trace(to.ink, [x + tall * 0.1, low + tall * 0.12, x + tall * 0.18, low - tall * 0.02]);
}

/**
 * A bar of sand `long` from end to end, lying along `tilt`, with the sea on the `sea` side of it: the
 * sand and where the water breaks on it, then the grain.
 */
function bar(
  first: Coat,
  rest: Coat,
  x: number,
  y: number,
  long: number,
  tilt: number,
  sea: number,
  roll: Roll,
): void {
  const at = frame(x, y, long, tilt);
  const rim: Points = [];
  const N = 10;
  for (let i = 0; i < N; i++) {
    const angle = (i / N) * TAU;
    const out = 0.8 + 0.2 * roll();
    rim.push(Math.cos(angle) * 0.5 * out, Math.sin(angle) * 0.16 * out);
  }
  bend(first.wash, at(rim), true);
  bend(first.ink, at([-0.42, sea * 0.08, -0.2, sea * 0.17, 0.02, sea * 0.17]));
  bend(first.ink, at([0.14, sea * 0.16, 0.32, sea * 0.13, 0.46, sea * 0.04]));
  bend(rest.ink, at([-0.22, sea * 0.25, -0.1, sea * 0.235, 0.02, sea * 0.255, 0.12, sea * 0.24]));
  for (let i = 0; i < 6; i++) {
    const [gx, gy] = at([(roll() - 0.5) * 0.7, (roll() - 0.5) * 0.16]) as [number, number];
    tick(rest, gx, gy, 1.2);
  }
}

/** What is left of a hull, `long` from stem to stern: the keel and some of the ribs. */
function ribs(to: Coat, x: number, y: number, long: number, tilt: number, roll: Roll): void {
  const at = frame(x, y, long, tilt);
  bend(to.ink, shaky(roll, long * 0.012, at([-0.5, -0.02, -0.2, 0.07, 0.2, 0.07, 0.5, -0.04])));
  trace(to.ink, at([-0.5, -0.02, -0.57, -0.26]));
  trace(
    to.wash,
    at([-0.5, -0.02, -0.2, 0.08, 0.2, 0.08, 0.5, -0.04, 0.2, -0.07, -0.2, -0.07]),
    true,
  );
  const curve = (points: Points) => {
    const [x0, y0, x1, y1, x2, y2] = at(points) as [number, number, number, number, number, number];
    to.ink.moveTo(x0, y0);
    to.ink.quadraticCurveTo(x1, y1, x2, y2);
  };
  const COUNT = 5;
  for (let i = 0; i < COUNT; i++) {
    const rx = -0.34 + (i / (COUNT - 1)) * 0.68;
    const broken = i % 3 === 1;
    const high = (broken ? 0.14 : 0.34 - Math.abs(rx) * 0.3) + roll() * 0.06;
    curve([rx, 0.05, rx - 0.07, -high * 0.5, rx + 0.02, -high]);
    if (!broken) curve([rx + 0.05, 0.03, rx + 0.12, -high * 0.45, rx + 0.045, -high * 0.9]);
  }
}

/** Sand the wind has heaped: a crest, the slack side stippled, and now and then grass on top. */
function dune(to: Coat, x: number, y: number, wide: number, roll: Roll): void {
  const at = frame(x, y, wide);
  bend(to.ink, shaky(roll, wide * 0.02, at([-0.5, 0, -0.22, -0.2, 0.12, -0.25, 0.5, -0.03])));
  for (let i = 0; i < 5; i++) {
    const [gx, gy] = at([0.05 + roll() * 0.4, -0.14 + roll() * 0.2]) as [number, number];
    tick(to, gx, gy, 1.2);
  }
  if (roll() < 0.4)
    for (const lean of [-0.12, 0, 0.14])
      trace(to.ink, at([-0.1 + lean * 0.3, -0.21, -0.1 + lean, -0.21 - 0.22 - roll() * 0.1]));
}

/**
 * A toothed wheel `r` across its half, standing in the ground it has sunk into, with a seam of light
 * still running round it and the light that throws on the ground.
 */
function wheel(
  stone: Coat,
  lit: Coat,
  glow: Coat,
  x: number,
  y: number,
  r: number,
  roll: Roll,
): void {
  const sunk = r * (0.05 + roll() * 0.4);
  const cy = y + sunk;
  /** How much of a ring this far out is above the ground. */
  const shows = (out: number): Range | null => {
    if (out <= sunk) return null;
    const dip = Math.asin(sunk / out);
    return [Math.PI + dip, TAU - dip];
  };
  const outer = shows(r) as Range;
  const inner = shows(r * 0.7);
  blot(glow.wash, x, y + r * 0.04, r * 1.3, r * 0.3, roll);
  // The rim, toothed where there are still teeth on it.
  const TEETH = 11;
  const turn = roll();
  const rim: Points = [];
  let at = outer[0];
  for (let t = 0; t < TEETH * 2; t++) {
    const angle = ((t + turn) / TEETH) * TAU;
    if (angle < outer[0] + 0.14 || angle > outer[1] - 0.14) continue;
    rim.push(...arc(x, cy, r, at, angle - 0.11, 1));
    rim.push(...arc(x, cy, r * 1.17, angle - 0.09, angle + 0.09, 1));
    at = angle + 0.11;
  }
  rim.push(...arc(x, cy, r, at, outer[1], 1));
  if (inner) rim.push(...backward(arc(x, cy, r * 0.7, ...inner, 7)));
  shape(stone, shaky(roll, r * 0.015, rim));
  if (inner) {
    const SPOKES = 6;
    const spin = roll();
    for (let k = 0; k < SPOKES; k++) {
      const angle = ((k + spin) / SPOKES) * TAU;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      if (s > -0.2) continue;
      const from = Math.max(r * 0.2, sunk / -s);
      if (from > r * 0.62) continue;
      trace(stone.ink, [x + c * from, cy + s * from, x + c * r * 0.7, cy + s * r * 0.7]);
    }
    const hub = shows(r * 0.2);
    if (hub) {
      const boss = arc(x, cy, r * 0.2, ...hub, 4);
      trace(stone.ink, boss);
      trace(lit.wash, boss, true);
    }
  }
  const span = outer[1] - outer[0];
  const from = outer[0] + span * (0.12 + roll() * 0.25);
  const to = from + span * (0.3 + roll() * 0.25);
  trace(
    lit.wash,
    [...arc(x, cy, r * 0.9, from, to, 5), ...backward(arc(x, cy, r * 0.8, from, to, 5))],
    true,
  );
  // The ground it stands in.
  trace(stone.ink, shaky(roll, r * 0.03, [x - r * 1.28, y, x - r * 1.02, y]));
  trace(stone.ink, shaky(roll, r * 0.03, [x + r * 1.04, y, x + r * 1.28, y]));
}

/** A standing slab that has begun to lean, banded, its top broken off and a slit in it still lit. */
function pylon(stone: Coat, lit: Coat, x: number, y: number, tall: number, roll: Roll): void {
  const lean = (roll() - 0.5) * tall * 0.45;
  const w = tall * 0.17;
  const along = (t: number, side: number): [number, number] => [
    x + lean * t + side * w * (1 - 0.2 * t),
    y - tall * 0.92 * t,
  ];
  shape(
    stone,
    shaky(roll, tall * 0.015, [
      ...along(0, -1),
      ...along(1, -1),
      x - w * 0.1 + lean,
      y - tall,
      x + w * 0.25 + lean,
      y - tall * 0.86,
      ...along(1.01, 1),
      ...along(0, 1),
    ]),
  );
  for (const t of [0.3, 0.68]) trace(stone.ink, [...along(t, -1), ...along(t, 1)]);
  trace(
    lit.wash,
    [...along(0.37, -0.4), ...along(0.61, -0.4), ...along(0.61, 0.4), ...along(0.37, 0.4)],
    true,
  );
  for (const t of [0.08, 0.18]) trace(stone.ink, [...along(t, 0.45), ...along(t + 0.05, 1)]);
  trace(stone.ink, [x - w * 1.7, y, x - w * 1.1, y]);
  trace(stone.ink, [x + w * 1.15, y, x + w * 2, y]);
}

/** A plate of the old floor lying where the ground has left it, in squares, one of them alight. */
function plate(stone: Coat, lit: Coat, x: number, y: number, w: number, roll: Roll): void {
  const skew = w * 0.45 * (roll() < 0.5 ? 1 : -1);
  const deep = w * 0.5;
  const thick = w * 0.12;
  const at = (u: number, v: number): [number, number] => [
    x - w + 2 * w * u + skew * (v - 0.5),
    y - deep * v,
  ];
  const wobble = w * 0.012;
  shape(
    stone,
    shaky(roll, wobble, [
      at(0, 0)[0],
      at(0, 0)[1] + thick,
      at(1, 0)[0],
      at(1, 0)[1] + thick,
      ...at(1, 1),
      ...at(0, 1),
    ]),
  );
  trace(stone.ink, shaky(roll, wobble, [...at(0, 0), ...at(1, 0)]));
  for (const u of [1 / 3, 2 / 3]) trace(stone.ink, shaky(roll, wobble, [...at(u, 0), ...at(u, 1)]));
  trace(stone.ink, shaky(roll, wobble, [...at(0, 0.5), ...at(1, 0.5)]));
  const [i, j] = [Math.floor(roll() * 3), Math.floor(roll() * 2)];
  trace(
    lit.wash,
    [
      ...at(i / 3, j / 2),
      ...at((i + 1) / 3, j / 2),
      ...at((i + 1) / 3, (j + 1) / 2),
      ...at(i / 3, (j + 1) / 2),
    ],
    true,
  );
}

/** Makes one theme's scatter on an island's ground. */
type Maker = (ground: Ground, washes: Washes) => Stretch[];

/** Conifers down to the waterline. */
const pinewood: Maker = (ground, washes) => {
  const { trees, tall, edge } = THEME_ART.pinewood;
  const sheet = new Sheet([washes.timber] as const);
  const stood = ground.put(trees, 61, tall, edge, (s) => ({
    half: s * 0.38,
    up: s * 1.03,
    down: s * 0.04,
  }));
  stood.forEach((tree, n) => {
    if (!tree.gone) pine(sheet.under(tree, turnOf(n))[0], tree.x, tree.y, tree.size, tree.roll);
  });
  return sheet.stretches();
};

/** Pools, tufts of whatever grows in them, and the broken lines of ground that is half water. */
const marsh: Maker = (ground, washes) => {
  const art = THEME_ART.marsh;
  const sheet = new Sheet([washes.water, washes.reed] as const);
  const pools = ground.put(art.pools, 62, art.wide, 6, (s) => ({
    half: s * 1.04,
    up: s * 0.56,
    down: s * 0.42,
  }));
  for (const [n, p] of pools.entries()) {
    if (p.gone) continue;
    const [water, green] = sheet.under(p, n % 2 ? "rest" : "first");
    const [wind] = sheet.under(p, "fine");
    pool(water, wind, p.x, p.y, p.size, p.roll);
    // Something growing at one end of it, its feet in the water.
    const side = p.roll() < 0.5 ? -1 : 1;
    tuft(green, p.x + side * p.size * 0.6, p.y + p.size * 0.1, p.size * 0.42, p.roll);
  }
  const tufts = ground.put(art.tufts, 63, art.tall, 3, (s) => ({
    half: s * 0.72,
    up: s * 1.05,
    down: s * 0.2,
  }));
  tufts.forEach((t, n) => {
    if (!t.gone) tuft(sheet.under(t, turnOf(n))[1], t.x, t.y, t.size, t.roll);
  });
  const wet = ground.put(art.sedge, 64, art.long, 3, (s) => ({
    half: s * 0.6,
    up: s * 0.35,
    down: s * 0.35,
  }));
  for (const w of wet) if (!w.gone) sedge(sheet.under(w, "fine")[0], w.x, w.y, w.size, w.roll);
  return sheet.stretches();
};

/** Outcrops, boulders, and scree. */
const rock: Maker = (ground, washes) => {
  const art = THEME_ART.rock;
  const sheet = new Sheet([washes.rock] as const);
  const crops = ground.put(art.outcrops, 65, art.long, 4, (s) => ({
    half: s * 0.56,
    up: s * 0.44,
    down: s * 0.04,
  }));
  for (const c of crops) if (!c.gone) outcrop(sheet.under(c, "first")[0], c.x, c.y, c.size, c.roll);
  const stones = ground.put(art.boulders, 66, art.size, 3, (s) => ({
    half: s * 1.12,
    up: s * 1.05,
    down: s * 0.1,
  }));
  stones.forEach((b, n) => {
    if (!b.gone) boulder(sheet.under(b, turnOf(n))[0], b.x, b.y, b.size, b.roll);
  });
  const spills = ground.put(art.scree, 67, art.spill, 3, (s) => ({
    half: s * 1.3,
    up: s * 0.8,
    down: s * 0.6,
  }));
  for (const s of spills) if (!s.gone) scree(sheet.under(s, "fine")[0], s.x, s.y, s.size, s.roll);
  return sheet.stretches();
};

/** Terraces, hedges, and the odd tree that somebody trims. */
const gardens: Maker = (ground, washes) => {
  const art = THEME_ART.gardens;
  const sheet = new Sheet([washes.soil, washes.crop] as const);
  const steps = ground.put(art.terraces, 68, art.wide, 5, (s) => ({
    half: s * 0.54,
    up: s * 0.48,
    down: s * 0.07,
  }));
  for (const t of steps) {
    if (t.gone) continue;
    const [beds, green] = sheet.under(t, "first");
    terrace(beds, green, sheet.under(t, "fine")[1], t.x, t.y, t.size, t.roll);
  }
  const hedges = ground.put(art.hedges, 69, art.long, 4, (s) => ({
    half: s * 0.52,
    up: s * 0.32 + 6,
    down: s * 0.11,
  }));
  for (const h of hedges) if (!h.gone) hedge(sheet.under(h, "rest")[1], h.x, h.y, h.size, h.roll);
  const trees = ground.put(art.trees, 70, art.tall, 4, (s) => ({
    half: s * 0.34,
    up: s * 1.1,
    down: s * 0.05,
  }));
  trees.forEach((t, n) => {
    if (!t.gone) topiary(sheet.under(t, turnOf(n))[1], t.x, t.y, t.size, t.roll);
  });
  return sheet.stretches();
};

/** Bars of sand along the coast, the ribs of old hulls on some of them, and dunes behind the beach. */
const shoals: Maker = (ground, washes) => {
  const art = THEME_ART.shoals;
  const { island } = ground;
  const sheet = new Sheet([washes.sand, washes.hulk] as const);
  const shore = (angle: number, off: number): Vec => polar(angle, coastRadius(island, angle) + off);

  const bars = Math.min(art.most, Math.max(3, Math.round(ground.round / art.every / ground.scale)));
  for (let i = 0; i < bars; i++) {
    const roll = rolls(island.id * 4099 + i, 71);
    const angle = ((i + 0.15 + roll() * 0.7) / bars) * TAU;
    const long = ground.sized(roll, art.long);
    const off = between(roll, art.off) + long * 0.17;
    const hull = roll() < art.ribbed ? ground.sized(roll, art.hull) : 0;
    if (Math.abs(wrap(angle - Math.PI / 2)) < THEME_ART.clear.name * TAU) continue;
    const at = shore(angle, off);
    const [a, b] = [shore(angle - 0.04, 0), shore(angle + 0.04, 0)];
    const tilt = Math.atan2(b.y - a.y, b.x - a.x);
    // Lying along the coast, the whole of it in the water.
    const end = { x: (Math.cos(tilt) * long) / 2, y: (Math.sin(tilt) * long) / 2 };
    const wet = [-1, -0.5, 0, 0.5, 1].every(
      (t) => !ground.onLand(at.x + end.x * t, at.y + end.y * t, -long * 0.17 - 3),
    );
    if (!wet || !ground.isClear(at.x, at.y, long / 2)) continue;
    // Which side of its own length the open sea is on.
    const sea = -Math.sin(tilt) * at.x + Math.cos(tilt) * at.y > 0 ? 1 : -1;
    const [sand, hulls] = sheet.at(at, long * 0.56, "first");
    bar(sand, sheet.at(at, long * 0.56, "rest")[0], at.x, at.y, long, tilt, sea, roll);
    if (hull > 0) ribs(hulls, at.x, at.y, hull, (roll() - 0.5) * 0.5, roll);
  }

  // The beach, a grain at a time.
  const grains = Math.min(art.grains, Math.round(ground.round / art.grain));
  const roll = rolls(island.id, 72);
  for (let i = 0; i < grains; i++) {
    const at = shore(((i + roll()) / grains) * TAU, -(3 + roll() * 8));
    const size = 1 + roll() * 0.6;
    if (ground.isClear(at.x, at.y, size)) tick(sheet.at(at, size, "fine")[0], at.x, at.y, size);
  }

  const dunes = ground.put(art.dunes, 73, art.wide, 12, (s) => ({
    half: s * 0.56,
    up: s * 0.58,
    down: s * 0.12,
  }));
  dunes.forEach((d, n) => {
    if (!d.gone) dune(sheet.under(d, turnOf(n))[0], d.x, d.y, d.size, d.roll);
  });
  return sheet.stretches();
};

/** Old machinery, half buried and still on. */
const ruins: Maker = (ground, washes) => {
  const art = THEME_ART.ruins;
  const sheet = new Sheet([art.glow, washes.stone, art.lit] as const);
  const wheels = ground.put(art.wheels, 74, art.across, 5, (s) => ({
    half: s * 1.34,
    up: s * 1.22,
    down: s * 0.36,
  }));
  for (const w of wheels) {
    if (w.gone) continue;
    const [glow, stone, lit] = sheet.under(w, "first");
    wheel(stone, lit, glow, w.x, w.y, w.size, w.roll);
  }
  const pylons = ground.put(art.pylons, 76, art.tall, 4, (s) => ({
    half: s * 0.46,
    up: s * 1.04,
    down: s * 0.05,
  }));
  pylons.forEach((p, n) => {
    if (p.gone) return;
    const [, stone, lit] = sheet.under(p, turnOf(n));
    pylon(stone, lit, p.x, p.y, p.size, p.roll);
  });
  const plates = ground.put(art.plates, 75, art.wide, 4, (s) => ({
    half: s * 1.26,
    up: s * 0.54,
    down: s * 0.16,
  }));
  for (const [n, p] of plates.entries()) {
    if (p.gone) continue;
    const [, stone, lit] = sheet.under(p, n % 2 ? "fine" : "rest");
    plate(stone, lit, p.x, p.y, p.size, p.roll);
  }
  return sheet.stretches();
};

const MAKERS: Record<ThemeId, Maker> = { pinewood, marsh, rock, gardens, shoals, ruins };

/**
 * What a theme scatters over an island, about the island's middle, in parts. It gives way to `keep`,
 * and what is left stands exactly where it would have with nothing to give way to.
 */
export function themeScatter(
  island: Land,
  theme: ThemeId,
  keep: readonly Clearing[] = [],
  washes: Washes = THEME_WASH[theme],
): Stretch[] {
  return MAKERS[theme](new Ground(island, keep), washes);
}

/** The same in one piece, for whoever wants to look at all of it. */
export function themePicture(
  island: Land,
  theme: ThemeId,
  keep: readonly Clearing[] = [],
  washes: Washes = THEME_WASH[theme],
): Picture {
  return themeScatter(island, theme, keep, washes).flatMap((s) => [
    ...s.first,
    ...s.rest,
    ...s.fine,
  ]);
}

/**
 * How much shows at this zoom of each turn: none of anything far out, the first two in by
 * `DRAWING.zoom.full`, and the small things by `THEME_ART.fine`.
 */
export function tiersAt(zoom: number): [first: number, rest: number, fine: number] {
  const fade = fadeAt(zoom);
  const { first, fine } = THEME_ART;
  const { full } = DRAWING.zoom;
  const share = (part: number) => Math.min(1, Math.max(0, part));
  return [
    share(fade / first),
    share((fade - first) / (1 - first)),
    share((zoom - full) / (fine - full)),
  ];
}

/** Scatters made already, and what each was made from. */
const kept = new WeakMap<Land, { key: string; scatter: Stretch[] }>();
/** The places to work each island minds, by its number, for as long as the planet has as many. */
const minded = new WeakMap<readonly Site[], { count: number; by: Map<number, Site[]> }>();

function mindedBy(world: Pick<World, "sites">, island: Land & Vec): Site[] {
  let have = minded.get(world.sites);
  if (!have || have.count !== world.sites.length) {
    have = { count: world.sites.length, by: new Map() };
    minded.set(world.sites, have);
  }
  let sites = have.by.get(island.id);
  if (!sites) {
    sites = sitesBy(world, island);
    have.by.set(island.id, sites);
  }
  return sites;
}

/** Lays down coats that have nothing to paint out and nothing in solid ink: a wash, then the pen. */
function paint(ctx: CanvasRenderingContext2D, picture: Picture, alpha: number): void {
  if (alpha <= 0) return;
  for (const coat of picture) {
    ctx.globalAlpha = alpha * DRAWING.wash;
    ctx.fillStyle = coat.tint;
    ctx.fill(coat.wash);
    ctx.globalAlpha = alpha * DRAWING.ink;
    ctx.stroke(coat.ink);
  }
}

/**
 * Each theme's scatter on every island that has been seen, is in view and is near enough to make
 * out. Drawn in world units, over the land and under everything else on it.
 */
export function drawThemePictures(
  ctx: CanvasRenderingContext2D,
  game: Pick<Game, "world" | "holdings" | "home">,
  camera: Camera,
  px: number,
): void {
  const [first, rest, fine] = tiersAt(camera.zoom);
  if (first <= 0) return;
  const { world } = game;
  let pen = false;
  for (const island of world.islands) {
    if (!island.seen || island.name === OLD_MAN || island.name === MONUMENT) continue;
    const sea = world.regions[island.region]?.name;
    if (sea === UR_GAMESH || sea === HILT) continue;
    const theme = themeOf(world, island);
    if (!theme || !inView(camera, island, island.reach + THEME_ART.margin)) continue;
    let key = `${theme} ${isHeld(game, island) ? "held" : ""}`;
    for (const site of mindedBy(world, island)) if (site.known) key += ` ${site.x},${site.y}`;
    let have = kept.get(island);
    if (!have || have.key !== key) {
      have = { key, scatter: themeScatter(island, theme, clearingsOn(game, island)) };
      kept.set(island, have);
    }
    ctx.translate(island.x, island.y);
    for (const part of have.scatter) {
      if (!inView(camera, { x: island.x + part.x, y: island.y + part.y }, part.r)) continue;
      if (!pen) {
        const { perZoom, min } = DRAWING.line;
        // A finer pen than the drawings of places to work, which this sits behind.
        ctx.lineWidth = Math.min(THEME_ART.pen, Math.max(min, perZoom / px)) * px;
        ctx.lineCap = "butt";
        ctx.lineJoin = "bevel";
        ctx.strokeStyle = INK;
        pen = true;
      }
      paint(ctx, part.first, first);
      paint(ctx, part.rest, rest);
      paint(ctx, part.fine, fine);
    }
    ctx.translate(-island.x, -island.y);
  }
  if (pen) ctx.globalAlpha = 1;
}
