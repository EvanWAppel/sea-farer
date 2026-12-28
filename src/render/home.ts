import { SETTLEMENT, SITE_ART, WASH, type Washes } from "../content/drawing";
import { HARBOUR_ART, HARBOUR_LEVELS } from "../content/harbour";
import type { Game } from "../sim/game";
import { TAU, type Vec, wrap } from "../sim/geometry";
import type { Site } from "../sim/sites";
import { islandById } from "../sim/world";
import { type Camera, inView } from "./camera";
import {
  bend,
  type Coat,
  dab,
  fadeAt,
  newCoat,
  type Picture,
  type Points,
  paintPicture,
  shaky,
  siteSpot,
  trace,
} from "./illustrations";
import {
  BUILDS,
  type Build,
  FLAT,
  groundOn,
  house,
  type Kit,
  type Land,
  lieOf,
  opening,
  type Part,
  pictureOf,
  pile,
  scaffold,
  settlementSpot,
  sizeOn,
} from "./settlements";

/**
 * Home, drawn at the level it has reached (T-H16): a beach, a post and a shed to begin with, and at
 * each level after that whatever the level put up. The parts are made with the kit the buildings of
 * a held island are made with, and stand the same way, each in a place of its own.
 */

/** A boat seen from above, lying from `stern` to `bow`, with a thwart or two across it. */
function boat(
  to: Coat,
  p: (seaward: number, across: number) => [number, number],
  [a0, c0]: readonly [number, number],
  [a1, c1]: readonly [number, number],
  beam: number,
): void {
  const [da, dc] = [a1 - a0, c1 - c0];
  const long = Math.hypot(da, dc);
  const [na, nc] = [(-dc / long) * beam, (da / long) * beam];
  const [ma, mc] = [(a0 + a1) / 2, (c0 + c1) / 2];
  for (const path of [to.ground, to.wash, to.ink]) {
    path.moveTo(...p(a0, c0));
    path.quadraticCurveTo(...p(ma + na, mc + nc), ...p(a1, c1));
    path.quadraticCurveTo(...p(ma - na, mc - nc), ...p(a0, c0));
    path.closePath();
  }
  for (const t of [0.38, 0.62]) {
    const [ta, tc] = [a0 + da * t, c0 + dc * t];
    trace(to.ink, [...p(ta + na * 0.42, tc + nc * 0.42), ...p(ta - na * 0.42, tc - nc * 0.42)]);
  }
}

/** Sand where the boats are run up, the tide's mark along it, and one boat hauled out. */
const beach: Build = (at, s, _done, roll, out, washes, along) => {
  const sand = newCoat(washes.sand, null);
  const p = lieOf(at, s, out, along);
  bend(
    sand.wash,
    shaky(
      roll,
      s * 0.04,
      [
        p(0.24, -1.35),
        p(0.34, -0.5),
        p(0.3, 0.5),
        p(0.22, 1.35),
        p(-0.3, 1.15),
        p(-0.46, 0),
        p(-0.3, -1.15),
      ].flat(),
    ),
    true,
  );
  for (let c = -1.1; c < 1; c += 0.55) {
    const off = 0.42 + roll() * 0.08;
    bend(sand.ink, [...p(off, c), ...p(off + 0.04, c + 0.16), ...p(off, c + 0.32)]);
  }
  for (let i = 0; i < 9; i++)
    dab(sand.solid, ...p(-0.34 + roll() * 0.5, -1.1 + roll() * 2.2), s * 0.03);
  const hauled = newCoat(washes.wood);
  boat(hauled, p, [-0.24, 0.52], [0.2, 0.2], 0.2);
  return [
    { coat: sand, depth: FLAT },
    { coat: hauled, depth: FLAT },
  ];
};

/** A post in the shallows to tie up to, and the line from it to a peg on the beach. */
const post: Build = (at, s, _done, roll, out, washes, along) => {
  const coat = newCoat(washes.wood);
  const { x, y } = at;
  const [w, h] = [s * 0.05, s * 0.52];
  const body = shaky(roll, s * 0.008, [x - w, y, x - w, y - h, x + w, y - h, x + w, y]);
  trace(coat.ground, body, true);
  trace(coat.wash, body, true);
  trace(coat.ink, body, true);
  trace(coat.ink, [x - w * 1.7, y - h, x + w * 1.7, y - h]);
  trace(
    coat.solid,
    [x - w, y - h * 0.8, x + w, y - h * 0.8, x + w, y - h * 0.68, x - w, y - h * 0.68],
    true,
  );
  for (const [wide, down] of [
    [0.17, 0.03],
    [0.1, 0.08],
  ] as const)
    bend(coat.ink, [
      x - s * wide,
      y + s * down,
      x,
      y + s * (down + 0.045),
      x + s * wide,
      y + s * down,
    ]);
  const [px, py] = lieOf(at, s, out, along)(-0.62, 0.3);
  coat.ink.moveTo(x, y - h * 0.74);
  coat.ink.quadraticCurveTo((x + px) / 2, (y + py) / 2 + s * 0.12, px, py);
  dab(coat.solid, px, py, s * 0.06);
  return [{ coat, depth: y }];
};

/** The shed home starts with: a door, and the bench outside it that the first things are made at. */
const shed: Build = (at, s, done, roll, _out, washes) => {
  const coat = newCoat(washes.thatch);
  const { x, y } = at;
  const shape = { front: s * 0.5, wall: s * 0.3, peak: s * 0.54, deep: s * 0.62 };
  const h = house(coat, x, y, shape, done, roll);
  if (!done) return [{ coat, depth: y }];
  opening(coat, h.fl, h.fr, 0.5, 0.42, shape.wall * 0.72);
  const [bx, by] = [h.fl[0] - s * 0.34, y + s * 0.06];
  const top = [
    bx - s * 0.19,
    by - s * 0.2,
    bx + s * 0.19,
    by - s * 0.2,
    bx + s * 0.19,
    by - s * 0.16,
    bx - s * 0.19,
    by - s * 0.16,
  ];
  trace(coat.ground, top, true);
  trace(coat.ink, top, true);
  for (const side of [-1, 1])
    trace(coat.ink, [bx + side * s * 0.13, by - s * 0.16, bx + side * s * 0.17, by]);
  trace(coat.ink, [bx - s * 0.15, by - s * 0.07, bx + s * 0.15, by - s * 0.07]);
  dab(coat.solid, bx + s * 0.09, by - s * 0.235, s * 0.07);
  return [{ coat, depth: y }];
};

/** A quay of stone along the shore, with posts to tie up to and steps down at one end. */
const wall: Build = (at, s, done, roll, out, washes, along) => {
  const coat = newCoat(washes.stone);
  const p = lieOf(at, s, out, along);
  const wobble = s * 0.012;
  const [from, to] = [-1, 1];
  const [back, face] = [-0.12, 0.4];
  const laid = done ? to : -0.1;
  const edge = shaky(
    roll,
    wobble,
    [p(back, from), p(face, from), p(face, laid), p(back, laid)].flat(),
  );
  trace(coat.ground, edge, true);
  trace(coat.wash, edge, true);
  trace(coat.ink, edge, true);
  // Two courses of stone, their joints staggered, and posts along the edge to tie up to.
  const middle = (back + face) / 2;
  trace(coat.ink, shaky(roll, wobble, [...p(middle, from), ...p(middle, laid)]));
  let inner = true;
  for (let c = from + 0.2; c < laid - 0.05; c += 0.2) {
    trace(coat.ink, [...p(inner ? back : middle, c), ...p(inner ? middle : face, c)]);
    inner = !inner;
  }
  for (let c = from + 0.3; c < laid - 0.1; c += 0.5)
    dab(coat.solid, ...p(face - 0.07, c), s * 0.08);
  if (!done) {
    // The line it will follow, pegged out, and the stone for it.
    trace(coat.ink, [...p(face, laid), ...p(face, to)]);
    for (let c = laid + 0.3; c <= to; c += 0.3) dab(coat.solid, ...p(face, c), s * 0.05);
    const stack = newCoat(washes.stone);
    const [sx, sy] = p(-0.5, 0.55);
    pile(stack, sx, sy, s * 0.5, roll);
    return [
      { coat, depth: FLAT },
      { coat: stack, depth: sy },
    ];
  }
  for (let i = 1; i <= 3; i++)
    trace(coat.ink, [...p(face + i * 0.055, to - 0.36), ...p(face + i * 0.055, to - 0.06)]);
  return [{ coat, depth: FLAT }];
};

/** A crane on the quay: a post, a jib out over the water, and something hanging from it. */
const crane: Build = (at, s, done, roll, out, washes) => {
  const coat = newCoat(washes.wood);
  const { x, y } = at;
  const wobble = s * 0.01;
  const side = out.x < 0 ? -1 : 1;
  const up = (points: Points): Points =>
    points.map((v, i) => (i % 2 ? y - v * s : x + v * side * s));
  for (const edge of [-0.035, 0.035])
    trace(coat.ink, shaky(roll, wobble, up([edge, 0, edge, done ? 1 : 0.62])));
  trace(coat.ink, up([-0.26, 0, 0.26, 0]));
  for (const foot of [-0.22, 0.22]) trace(coat.ink, up([foot, 0, 0, 0.32]));
  if (!done) {
    scaffold(coat, x, y, s * 0.34, s * 0.7, roll);
    pile(coat, x - side * s * 0.55, y + s * 0.04, s * 0.4, roll);
    return [{ coat, depth: y }];
  }
  const tip = up([0.74, 1.12]);
  trace(coat.ink, shaky(roll, wobble, [...up([-0.2, 0.5]), ...tip]));
  trace(coat.ink, shaky(roll, wobble, [...up([-0.17, 0.56]), ...up([0.74, 1.17])]));
  trace(coat.ink, [...up([0, 1]), ...tip]);
  trace(coat.ink, [...up([0, 1]), ...up([-0.2, 0.5])]);
  // The winch, and its handle.
  const [wx, wy, wr] = [...up([-0.12, 0.3]), s * 0.085] as [number, number, number];
  const rim: Points = [];
  for (let i = 0; i < 8; i++)
    rim.push(wx + Math.cos((i / 8) * TAU) * wr, wy + Math.sin((i / 8) * TAU) * wr);
  bend(coat.ground, rim, true);
  bend(coat.ink, rim, true);
  trace(coat.ink, [wx, wy, wx - side * wr * 1.7, wy - wr * 0.9]);
  // The fall, and a bale on the end of it.
  const [hx, hy] = up([0.74, 0.5]) as [number, number];
  trace(coat.ink, [...tip, hx, hy]);
  const bale = shaky(roll, wobble, [
    hx - s * 0.1,
    hy,
    hx + s * 0.1,
    hy,
    hx + s * 0.1,
    hy + s * 0.17,
    hx - s * 0.1,
    hy + s * 0.17,
  ]);
  trace(coat.ground, bale, true);
  trace(coat.wash, bale, true);
  trace(coat.ink, bale, true);
  trace(coat.ink, [hx - s * 0.1, hy + s * 0.085, hx + s * 0.1, hy + s * 0.085]);
  trace(coat.ink, [hx, hy, hx, hy + s * 0.17]);
  return [{ coat, depth: y }];
};

/** Market stalls in a row: poles, a striped awning each, and a counter with things on it. */
const stalls: Build = (at, s, done, roll, out, washes, along) => {
  const p = lieOf(at, s, out, along);
  const tints = [washes.roof, washes.shoal, washes.thatch];
  const stood = tints.map((tint, i) => {
    const coat = newCoat(tint);
    const [x, y] = p(0, (i - 1) * 0.62);
    const [half, tall] = [s * 0.23, s * 0.42];
    for (const pole of [-half, half]) trace(coat.ink, [x + pole, y, x + pole, y - tall]);
    if (!done) {
      trace(coat.ink, [x - half, y - tall, x + half, y - tall]);
      trace(coat.ink, [x - half, y - tall * 0.5, x + half, y - tall]);
      if (i === 0) pile(coat, x, y + s * 0.2, s * 0.42, roll);
      return { coat, depth: y };
    }
    const awning = shaky(roll, s * 0.012, [
      x - half - s * 0.03,
      y - tall,
      x + half + s * 0.03,
      y - tall,
      x + half + s * 0.09,
      y - tall * 0.62,
      x - half - s * 0.09,
      y - tall * 0.62,
    ]);
    trace(coat.ground, awning, true);
    trace(coat.wash, awning, true);
    trace(coat.ink, awning, true);
    for (const t of [0.25, 0.5, 0.75])
      trace(coat.ink, [
        x - half + t * half * 2,
        y - tall,
        x - half * 1.25 + t * half * 2.5,
        y - tall * 0.62,
      ]);
    const counter = [
      x - half,
      y - tall * 0.34,
      x + half,
      y - tall * 0.34,
      x + half,
      y - tall * 0.08,
      x - half,
      y - tall * 0.08,
    ];
    trace(coat.ground, counter, true);
    trace(coat.ink, counter, true);
    for (const t of [0.3, 0.55, 0.8])
      dab(coat.solid, x - half + t * half * 2, y - tall * 0.4, s * (0.04 + roll() * 0.03));
    return { coat, depth: y };
  });
  return stood;
};

/** More roofs: houses in a row behind the rest, where the people who came for the work live. */
const roofs: Build = (at, s, done, roll, out, washes, along) => {
  const p = lieOf(at, s, out, along);
  const tints = [washes.roof, washes.thatch, washes.roof];
  return tints.map((tint, i) => {
    const coat = newCoat(tint);
    const [x, y] = p(i === 1 ? -0.14 : 0, (i - 1) * 0.86);
    const tall = 1 + (i === 1 ? 0.18 : 0) + roll() * 0.08;
    const shape = {
      front: s * 0.4,
      wall: s * 0.26 * tall,
      peak: s * 0.48 * tall,
      deep: s * (0.42 + roll() * 0.12),
    };
    const h = house(coat, x, y, shape, done, roll);
    if (!done) return { coat, depth: y };
    opening(coat, h.fl, h.fr, 0.5, 0.36, shape.wall * 0.7);
    const sill: [number, number] = [h.fr[0], h.fr[1] - shape.wall * 0.42];
    opening(coat, sill, [h.br[0], h.br[1] - shape.wall * 0.42], 0.5, 0.3, shape.wall * 0.3);
    return { coat, depth: y };
  });
};

/** A statue on a plinth. Nobody will say who it is of. */
const statue: Build = (at, s, done, roll, _out, washes) => {
  const coat = newCoat(washes.stone);
  const { x, y } = at;
  const wobble = s * 0.01;
  const up = (points: Points): Points => points.map((v, i) => (i % 2 ? y - v * s : x + v * s));
  for (const [half, low, high] of [
    [0.26, 0, 0.1],
    [0.2, 0.1, 0.18],
    [0.14, 0.18, 0.56],
    [0.18, 0.56, 0.63],
  ] as const) {
    const block = shaky(roll, wobble, up([-half, low, -half, high, half, high, half, low]));
    trace(coat.ground, block, true);
    trace(coat.wash, block, true);
    trace(coat.ink, block, true);
  }
  // Something was cut into the front of it once.
  for (const line of [0.42, 0.34, 0.26])
    trace(coat.ink, up([-0.07, line, 0.07 - line * 0.1, line]));
  if (!done) {
    scaffold(coat, x, y, s * 0.5, s * 1.05, roll);
    pile(coat, x - s * 0.62, y + s * 0.05, s * 0.4, roll);
    return [{ coat, depth: y }];
  }
  // A long coat, one arm up, and a head. That is as much as anybody agrees on.
  const figure = shaky(
    roll,
    wobble,
    up([
      -0.11, 0.63, -0.08, 0.98, -0.12, 1.1, -0.05, 1.15, 0.05, 1.15, 0.1, 1.12, 0.25, 1.36, 0.29,
      1.33, 0.13, 1.02, 0.09, 0.9, 0.12, 0.63,
    ]),
  );
  trace(coat.ground, figure, true);
  trace(coat.wash, figure, true);
  trace(coat.ink, figure, true);
  const [hx, hy] = up([0, 1.22]) as [number, number];
  const head: Points = [];
  for (let i = 0; i < 7; i++)
    head.push(hx + Math.cos((i / 7) * TAU) * s * 0.06, hy + Math.sin((i / 7) * TAU) * s * 0.07);
  bend(coat.ground, head, true);
  bend(coat.wash, head, true);
  bend(coat.ink, head, true);
  trace(coat.ink, up([0.02, 0.66, 0.01, 0.95]));
  return [{ coat, depth: y }];
};

/** Everything home can have, and how each is drawn. Three are a held island's, built here as well. */
const HOME_BUILDS = {
  beach,
  post,
  shed,
  jetty: BUILDS.harbour,
  wall,
  crane,
  stalls,
  works: BUILDS.workshop,
  roofs,
  slip: BUILDS.yard,
  statue,
} satisfies Record<keyof typeof HARBOUR_ART.slots & keyof typeof HARBOUR_ART.room, Build>;
export type HomeKind = keyof typeof HOME_BUILDS;
export const HOME_KINDS = Object.keys(HOME_BUILDS) as HomeKind[];
export type HomePart = Part<HomeKind>;

export const HOME_KIT: Kit<HomeKind> = { builds: HOME_BUILDS, slots: HARBOUR_ART.slots, salt: 70 };

/** What stands at home: everything its levels have put up, and what the next is putting up now. */
export function homeParts({ level, ready }: Pick<Game["harbour"], "level" | "ready">): HomePart[] {
  const at = (n: number, done: boolean): HomePart[] => {
    const id = HARBOUR_LEVELS[n]?.id;
    return id ? HARBOUR_ART.parts[id].map((kind) => ({ kind, done })) : [];
  };
  const parts = HARBOUR_LEVELS.slice(0, level).flatMap((_, n) => at(n, true));
  return ready === null ? parts : [...parts, ...at(level, false)];
}

type Sites = readonly Pick<Site, "island" | "x" | "y">[];
type Isle = Land & Vec;

/** A round of ground about the middle of an island. */
interface Round extends Vec {
  r: number;
}

/** A round that a part of home takes up, built or not. */
export interface HomeRoom extends Round {
  kind: HomeKind;
}

/** The ground home stands on about a spot on its coast: square to the shore, as a jetty has to be. */
const groundAt = (island: Land, spot: number) => groundOn(island, spot, true);

/**
 * The room every part of home would take up about a spot on the coast, about the middle of the
 * island. Each part's place is the one it is drawn at, from the same ground.
 */
function roomsAt(island: Land, spot: number): HomeRoom[] {
  const ground = groundAt(island, spot);
  const s = sizeOn(island);
  return HOME_KINDS.flatMap((kind) => {
    const [far, inland] = HARBOUR_ART.slots[kind];
    const { at, out, along } = ground(far, inland);
    return HARBOUR_ART.room[kind].map(([across, seaward, up, r]) => ({
      kind,
      x: at.x + (along.x * across + out.x * seaward) * s,
      y: at.y + (along.y * across + out.y * seaward - up) * s,
      r: r * s,
    }));
  });
}

/** What the places to work on an island and just off it take up: the mark of each, and its drawing. */
function worked(island: Isle, sites: Sites): Round[] {
  const near = island.reach + SETTLEMENT.size.max * HARBOUR_ART.reach;
  const taken: Round[] = [];
  for (const site of sites) {
    const at = { x: site.x - island.x, y: site.y - island.y };
    if (site.island === island.id) {
      const drawing = siteSpot(site, island);
      taken.push({ ...at, r: SITE_ART.clear });
      taken.push({ x: at.x + drawing.x, y: at.y + drawing.y, r: drawing.r });
    } else if (site.island === null && Math.hypot(at.x, at.y) < near + SITE_ART.atSea)
      taken.push({ ...at, r: siteSpot(site, null).r });
  }
  return taken;
}

/** Where home was found to stand, for as long as the planet has the same places to work. */
const stood = new WeakMap<Land, { sites: Sites; count: number; spot: number }>();

/**
 * Where on its island's coast home stands, as an angle clockwise from east. It looks first where a
 * settlement would stand, and moves on round the coast until everything its last level will have
 * is clear of the drawings of the places to work, known or not, and of the name written under the
 * island. If nowhere is, it takes the place that comes nearest. It is the same at every level, so
 * nothing moves when one is built.
 */
export function homeSpot(island: Isle, sites: Sites = []): number {
  const have = stood.get(island);
  if (have && have.sites === sites && have.count === sites.length) return have.spot;
  const { tries, apart } = HARBOUR_ART;
  const first = settlementSpot(island, sites);
  const want = apart * sizeOn(island);
  const taken = worked(island, sites);
  const named = (at: Vec) =>
    Math.abs(wrap(Math.atan2(at.y, at.x) - Math.PI / 2)) < SETTLEMENT.name * TAU;
  let spot = first;
  let most = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < tries && most < want; i++) {
    const angle = (first + (i / tries) * TAU) % TAU;
    const rooms = roomsAt(island, angle);
    if (rooms.some(named)) continue;
    let free = want;
    for (const room of rooms)
      for (const other of taken)
        free = Math.min(free, Math.hypot(room.x - other.x, room.y - other.y) - room.r - other.r);
    if (free <= most) continue;
    spot = angle;
    most = free;
  }
  stood.set(island, { sites, count: sites.length, spot });
  return spot;
}

/**
 * The room home takes up on its island by its last level, about the middle of the island. Whatever
 * else is drawn there keeps out of it.
 */
export function homeRooms(island: Isle, sites: Sites = []): HomeRoom[] {
  return roomsAt(island, homeSpot(island, sites));
}

/** The drawing of home, about the middle of its island. */
export function homePicture(
  island: Isle,
  parts: readonly HomePart[],
  sites: Sites = [],
  washes: Washes = WASH,
): Picture {
  const ground = groundAt(island, homeSpot(island, sites));
  return pictureOf(HOME_KIT, parts, ground, sizeOn(island), island.id, washes);
}

/** Home as drawn already, and what it was made from. */
const kept = new WeakMap<Land, { key: string; picture: Picture }>();

/**
 * Home on the chart, if it is in view and near enough to make out. Drawn in world units: `px` is one
 * screen pixel in them. The shapes are made once and kept until the level changes, or work on the
 * next begins or ends.
 */
export function drawHome(
  ctx: CanvasRenderingContext2D,
  game: Pick<Game, "harbour" | "home" | "world">,
  camera: Camera,
  px: number,
): void {
  const alpha = fadeAt(camera.zoom);
  if (alpha <= 0) return;
  const island = islandById(game.world, game.home);
  const far = island.reach + SETTLEMENT.size.max * HARBOUR_ART.reach;
  if (!island.seen || !inView(camera, island, far)) return;
  const { level, ready } = game.harbour;
  const spot = homeSpot(island, game.world.sites);
  const key = `${spot} ${level} ${ready !== null}`;
  let have = kept.get(island);
  if (!have || have.key !== key) {
    const ground = groundAt(island, spot);
    have = {
      key,
      picture: pictureOf(
        HOME_KIT,
        homeParts(game.harbour),
        ground,
        sizeOn(island),
        island.id,
        WASH,
      ),
    };
    kept.set(island, have);
  }
  ctx.translate(island.x, island.y);
  paintPicture(ctx, have.picture, px, alpha, alpha < 1);
  ctx.translate(-island.x, -island.y);
}
