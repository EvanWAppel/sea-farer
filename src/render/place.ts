import { WASH } from "../content/drawing";
import { PLACE_ART } from "../content/harbour";
import type { builtAt } from "../sim/harbour";
import type { Holding } from "../sim/state";
import type { Island } from "../sim/world";
import { drawHillside, type Hamlet } from "./hamlets";
import { HOME_KIT, homeParts } from "./home";
import { type Picture, paintPicture, rolls } from "./illustrations";
import { INK, LAND } from "./ink";
import { drawHarbour } from "./marks";
import {
  BUILDINGS_KIT,
  type Ground,
  type Kit,
  type Part,
  partsOf,
  pictureOf,
  sizeOn,
} from "./settlements";

/**
 * The picture at the top of a harbour's screen (T-H17): the same place the chart draws, made of the
 * same parts by the same hand, but larger, and set on a straight piece of shore seen from a little
 * above and to one side, so that all of it can be seen at once.
 */

/** Where the player is ashore, as far as a picture of it goes. */
export type Place = { village?: Hamlet | null; island: Pick<Island, "id" | "coast" | "reach"> } & (
  | { of: "home"; harbour: ReturnType<typeof builtAt> }
  | { of: "held"; holding: Pick<Holding, "buildings" | "building"> }
  | { of: "port" }
);

/** The size of the paper, in CSS pixels, and how many device pixels there are to one of those. */
export interface Paper {
  width: number;
  height: number;
  dpr: number;
}

const SALT = 97;

/** A straight piece of shore about the middle of a place, `s` to a width. */
const stage = (s: number): Ground => {
  const [ox, oy] = PLACE_ART.sea;
  const [ax, ay] = PLACE_ART.shore;
  const out = { x: ox, y: oy };
  const along = { x: ax, y: ay };
  return (far, inland) => ({
    at: { x: (far * ax - inland * ox) * s, y: (far * ay - inland * oy) * s },
    out,
    along,
  });
};

function staged<Kind extends string>(
  kit: Kit<Kind>,
  parts: readonly Part<Kind>[],
  { island }: Place,
): Picture {
  const s = sizeOn(island);
  return pictureOf(kit, parts, stage(s), s, island.id, WASH);
}

/** What stands there, in a word for each part: two pictures with the same are the same picture. */
export function placeKey(place: Place): string {
  const parts =
    place.of === "home"
      ? homeParts(place.harbour)
      : place.of === "held"
        ? partsOf(place.holding)
        : [];
  const v = place.village;
  const key = `${place.of} ${parts.map((p) => `${p.kind}${p.done ? "" : "?"}`).join()}`;
  if (!v) return key;
  return [
    key,
    "hamlet",
    v.farm && "windmill",
    v.roof && "roof",
    v.warehouse && "stores",
    v.grove && "woodlot",
    v.solitary && (v.felled ? "stump" : "oak"),
  ]
    .filter(Boolean)
    .join(" ");
}

/** The drawing of whatever stands in a place, about the middle of it, in the island's own units. */
export function placePicture(place: Place): Picture {
  if (place.of === "home") return staged(HOME_KIT, homeParts(place.harbour), place);
  if (place.of === "held") return staged(BUILDINGS_KIT, partsOf(place.holding), place);
  return [];
}

/** Places drawn already, and what each was made from. */
const kept = new WeakMap<Place["island"], { key: string; picture: Picture }>();

/** How far the coast strays from level at each `x` across the paper: not at all where the place stands. */
function strayOf(place: Place, middle: number, width: number): (x: number) => number {
  const roll = rolls(place.island.id, SALT);
  const { strays, from, swells } = PLACE_ART.coast;
  const clear = from * width;
  const waves = swells.map(([least, more], i) => ({
    long: least + roll() * more,
    turn: roll() * 7,
    high: 1 / (1 + i * 0.7),
  }));
  return (x) => {
    const swell = Math.min(1, Math.max(0, Math.abs(x - middle) - clear) / clear);
    const wave = waves.reduce((sum, w) => sum + w.high * Math.sin(x / w.long + w.turn), 0);
    return swell * swell * strays * wave;
  };
}

/** How many pixels apart the corners of a line across the paper are. */
const STEP = 6;

/**
 * Paint a place on a piece of paper of its own: the shore, a wash of water along it, the lie of the
 * land behind, and whatever stands there. A harbour with nothing of the player's on it gets the
 * chart's own mark for one.
 */
export function drawPlace(ctx: CanvasRenderingContext2D, place: Place, paper: Paper): void {
  const { width, height, dpr } = paper;
  const { at, width: wide } = PLACE_ART[place.of];
  const scale = height / PLACE_ART.tall;
  const zoom = (wide * scale) / sizeOn(place.island);
  const [middle, stand] = [width * at[0], height * at[1]];
  const level = stand + PLACE_ART.inset * PLACE_ART.sea[1] * wide * scale;
  const stray = strayOf(place, middle, wide * scale);
  /** A line across the paper that follows the coast, this far below it. */
  const line = (below: number, lift = (_x: number) => 0): Path2D => {
    const path = new Path2D();
    for (let x = -STEP; x <= width + STEP; x += STEP) {
      const y = level + stray(x) + below + lift(x);
      if (x < 0) path.moveTo(x, y);
      else path.lineTo(x, y);
    }
    return path;
  };

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const coast = line(0);
  const land = line(0);
  land.lineTo(width + STEP, -STEP);
  land.lineTo(-STEP, -STEP);
  land.closePath();
  const { shallows, depths, hills, mark, lines } = PLACE_ART;
  ctx.globalAlpha = shallows.wash;
  ctx.strokeStyle = WASH.water;
  ctx.lineWidth = shallows.wide * 2 * scale;
  ctx.stroke(coast);
  ctx.globalAlpha = 1;
  ctx.fillStyle = LAND;
  ctx.fill(land);
  ctx.strokeStyle = INK;
  ctx.lineWidth = lines.coast;
  ctx.stroke(coast);
  ctx.lineWidth = lines.fine;
  for (const [out, ink] of depths) {
    ctx.globalAlpha = ink;
    ctx.stroke(line(out * scale));
  }
  const roll = rolls(place.island.id, SALT + 1);
  ctx.globalAlpha = hills.ink;
  for (const [up, high] of hills.lines) {
    const turn = roll() * 7;
    ctx.stroke(line(-height * up, (x) => Math.sin(x / hills.long + turn) * height * high));
  }
  ctx.globalAlpha = 1;

  if (place.village) drawHillside(ctx, place.village, width, level);
  const key = placeKey(place);
  let have = kept.get(place.island);
  if (!have || have.key !== key) {
    have = { key, picture: placePicture(place) };
    kept.set(place.island, have);
  }
  ctx.translate(middle, stand);
  ctx.scale(zoom, zoom);
  paintPicture(ctx, have.picture, PLACE_ART.pen / zoom);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (place.of === "port") drawHarbour(ctx, middle, level - mark.up * scale, mark.size * scale);
}
