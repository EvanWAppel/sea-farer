import { SEA } from "../content/seas/finders-words";
import { DISC, TICKS_PER_SECOND } from "../content/tuning";
import { DUST } from "../content/ur-dangers";
import { CLAY } from "../content/ur-gamesh";
import { VIEW } from "../content/view";
import { SYSTEM } from "../content/weather";
import { HEADING, MAPPED, PUFFS, STRONG, UNDER } from "../content/weather-art";
import { TAU, type Vec } from "../sim/geometry";
import { aheadOf, nowAt, reachAt, type Weather } from "../sim/sky";
import type { Game } from "../sim/state";
import { regionAt } from "../sim/world";
import { type Camera, inView, toScreen } from "./camera";
import type { Scene } from "./chart";
import { receipts } from "./finders-keepers";
import { CLOTH, FOAM, INK, look, PAPER } from "./ink";
import { Sliding } from "./layer";
import { scatter } from "./scatter";

/**
 * Cloud and storms on the chart (T-1106), as an engraver would have them: banks of cloud, ruled rain,
 * and a whirl of lines in the worst. How strong one is can be told by the pen alone. Everything about
 * it that really moves goes by the tick, and what moves for show stands still if the player wants that.
 */

type Ctx = CanvasRenderingContext2D;

/** One of them as it is now. */
interface Front extends Vec {
  receipts?: true;
  dust?: true;
  id: number;
  /** 0 for cloud. */
  strength: number;
  reach: number;
  /** Which way it is going. */
  to: number;
}

/** What is on the screen of it, cloud first and the worst on top. */
export function frontsIn(game: Game, camera: Camera, marksOnly = false): Front[] {
  const fronts: Front[] = [];
  for (const system of game.sky.systems) {
    if (marksOnly && system.kind === "cloud") continue;
    // Most of them are nowhere near, and then where it is to the pixel doesn't matter.
    if (!inView(camera, system, system.reach + PUFFS.wide)) continue;
    const reach = reachAt(system, game.tick);
    if (reach > 0) fronts.push(frontOf(game, system, reach, marksOnly));
  }
  return fronts.sort((a, b) => a.strength - b.strength || a.id - b.id);
}

function frontOf(game: Game, system: Weather, reach: number, marksOnly: boolean): Front {
  const { id, kind, strength } = system;
  const to = marksOnly ? 0 : aheadOf(game, system).to;
  return {
    ...nowAt(game, system),
    ...(kind === "storm" &&
      regionAt(game.world, system).name === SEA &&
      game.seas[SEA]?.facts.end !== "found" && { receipts: true as const }),
    ...(system.dust && { dust: system.dust }),
    id,
    strength: kind === "cloud" ? 0 : strength,
    reach,
    to,
  };
}

interface Fade {
  mark: number;
  detail: number;
}

/** Storm marks go below the coasts. The full drawing fades in above them. */
export function drawWeather(
  ctx: Ctx,
  { camera, game, dpr, speed = 1 }: Pick<Scene, "camera" | "game" | "dpr" | "speed">,
  coasts: readonly Coast[],
  time: number,
  px: number,
  layer: "marks" | "detail" | "both" = "both",
  clay?: Path2D,
): void {
  const from = VIEW.zoom.islands;
  const share = Math.min(1, Math.max(0, (camera.zoom - from) / (MAPPED.full - from)));
  const fade = { mark: layer === "detail" ? 0 : 1 - share, detail: layer === "marks" ? 0 : share };
  if (!fade.mark && !fade.detail) return;
  // At disc scale the entire sky takes over a second to move half a pixel.
  // Use a single picture there, after the camera has settled.
  const ticks = Math.floor((MAPPED.drift * TICKS_PER_SECOND * px) / SYSTEM.pace);
  if (ticks > 1 && camera.zoom < VIEW.zoom.regions && game.sky.systems.length > MAPPED.cacheAbove) {
    const maps = layer === "marks" ? markMaps : skyMaps;
    const key = [
      layer,
      camera.x,
      camera.y,
      camera.width,
      camera.height,
      camera.zoom,
      dpr,
      ...Object.values(look),
    ].join();
    const map = maps.get(ctx);
    if (map?.key === key && map.game === game) {
      if (!map.picture || game.tick < map.tick || game.tick - map.tick >= ticks) {
        map.picture ??= new OffscreenCanvas(
          Math.round(camera.width * dpr),
          Math.round(camera.height * dpr),
        );
        const to = map.picture.getContext("2d") as unknown as Ctx;
        to.resetTransform();
        to.clearRect(0, 0, map.picture.width, map.picture.height);
        const k = dpr * camera.zoom;
        to.setTransform(
          k,
          0,
          0,
          k,
          (dpr * camera.width) / 2 - camera.x * k,
          (dpr * camera.height) / 2 - camera.y * k,
        );
        paintWeather(to, game, camera, dpr, speed, coasts, time, px, fade, clay, true);
        map.tick = game.tick;
      }
      ctx.save();
      ctx.resetTransform();
      ctx.drawImage(map.picture, 0, 0);
      ctx.restore();
      return;
    }
    maps.set(ctx, { key, game, tick: game.tick, picture: null });
    // A moving camera needs the same drawing as the picture that replaces it.
    // Don't keep hundreds of individual stamps at each intermediate zoom.
    paintWeather(ctx, game, camera, dpr, speed, coasts, time, px, fade, clay, true);
    return;
  }
  paintWeather(ctx, game, camera, dpr, speed, coasts, time, px, fade, clay);
}
type SkyMap = { key: string; game: Game; tick: number; picture: OffscreenCanvas | null };
const markMaps = new WeakMap<Ctx, SkyMap>();
const skyMaps = new WeakMap<Ctx, SkyMap>();

function paintWeather(
  ctx: Ctx,
  game: Game,
  camera: Camera,
  dpr: number,
  speed: number,
  coasts: readonly Coast[],
  time: number,
  px: number,
  fade: Fade,
  clay?: Path2D,
  composite = false,
) {
  const fronts = frontsIn(game, camera, !fade.detail);
  if (fronts.length === 0) return;
  const pictures = kept.get(ctx) ?? {
    stamps: new Stamps(),
    fronts: new Map(),
    ...{ time, shown: time / speed },
  };
  kept.set(ctx, pictures);
  const { stamps } = pictures;
  // Rain falls as it always does, however fast the storm is going by. It goes on from where it was, or
  // it would all jump whenever that changes.
  pictures.shown += (time - pictures.time) / speed;
  pictures.time = time;
  const { shown } = pictures;
  stamps.next(camera.zoom, dpr);
  const isMapped = camera.zoom < VIEW.zoom.regions;
  // Those that have gone by are done with. They are large.
  for (const id of pictures.fronts.keys())
    if (isMapped || !fronts.some((f) => f.id === id)) pictures.fronts.delete(id);
  const pens: Pens = { ctx, camera, px, stamps };
  const draw = (front: Front) => {
    if (front.dust) {
      ctx.save();
      if (clay) ctx.clip(clay);
      ctx.translate(front.x, front.y);
      drawDust(ctx, front, px, fade);
      ctx.restore();
      return;
    }
    // When the entire layer is kept there is no use for hundreds of
    // individual bitmaps as well. A stretched bitmap would also freeze the fade.
    if (composite || (fade.mark < 1 && fade.detail < 1)) {
      ctx.save();
      ctx.translate(front.x, front.y);
      paintMapped(ctx, front, px, fade);
      ctx.restore();
      return;
    }
    if (isMapped) {
      drawMapped(pens, front, fade);
      return;
    }
    drawStill(pens, front, pictures.fronts, dpr);
    if (front.strength === 0) return;
    if (front.receipts) receipts(ctx, front, shown, px);
    else drawRain(pens, front, shown);
    drawCoasts(pens, front, coasts);
    if (front.strength >= UNDER.bolts.from) drawBolts(pens, front, shown);
  };
  // What has gone over the edge isn't over anything. Cutting it off takes a while, so those come last.
  const over = fade.detail
    ? fronts.filter((f) => Math.hypot(f.x, f.y) + f.reach > DISC.radius)
    : [];
  ctx.save();
  for (const front of fronts) if (!over.includes(front)) draw(front);
  if (over.length > 0) {
    ctx.beginPath();
    ctx.arc(0, 0, DISC.radius, 0, TAU);
    ctx.clip();
    over.forEach(draw);
  }
  ctx.restore();
}

/** A granular ochre bank with wisps along the wind, clipped at the brick border. */
function drawDust(ctx: Ctx, front: Front, px: number, { mark, detail }: Fade) {
  const { reach, id, to } = front;
  if (mark) paintMark(ctx, front.strength, markRadius(front, px), mark, CLAY.brick);
  if (!detail) return;
  ctx.rotate(to);
  ctx.fillStyle = CLAY.ochre;
  ctx.globalAlpha = 0.45 * detail;
  ctx.beginPath();
  ctx.arc(0, 0, reach, 0, TAU);
  ctx.fill();
  pen(ctx, CLAY.brick, 0.9, 2 * px, detail);
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < DUST.grains; i++) {
    const angle = TAU * scatter(i, id, 1);
    const radius = reach * Math.sqrt(scatter(i, id, 2));
    const x = radius * Math.cos(angle),
      y = radius * Math.sin(angle);
    const length = px + reach * scatter(i, id, 3) ** 4 * 0.07;
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + length, y - length * 0.3, x + 2 * length, y);
  }
  ctx.stroke();
  ctx.translate(reach + MAPPED.arrow.long * px, 0);
  ctx.scale(px, px);
  pen(ctx, INK, 1, MAPPED.arrow.pen, detail);
  ctx.stroke(path(arrowPath(MAPPED.arrow.long, MAPPED.arrow.head, 0, 0)));
}

interface Pictures {
  stamps: Stamps;
  /** What stands still in those that are larger than the screen, by their ids. */
  fronts: Map<number, Sliding>;
  /** The game's time when it was last drawn, and the rain's own, both in seconds. */
  time: number;
  shown: number;
}
const kept = new WeakMap<Ctx, Pictures>();

/** Its pictures have been lost, so make them again. */
export function forgetWeather(ctx: Ctx): void {
  markMaps.delete(ctx);
  skyMaps.delete(ctx);
  kept.delete(ctx);
}

/** An island's shore, and about how far it is from the middle of it. */
export interface Coast {
  island: Vec & { reach: number };
  coast: Path2D;
}

/** What everything here is drawn with. */
interface Pens {
  ctx: Ctx;
  camera: Camera;
  px: number;
  stamps: Stamps;
}

const of = (values: readonly number[], strength: number): number => values[strength - 1] ?? 0;

function pen(ctx: Ctx, colour: string, alpha: number, wide: number, fade = 1): void {
  ctx.strokeStyle = colour;
  ctx.globalAlpha = Math.min(1, alpha * (look.strong ? STRONG.alpha : 1)) * fade;
  ctx.lineWidth = wide * (look.strong ? STRONG.pen : 1);
}

// ---- Close in

/**
 * Everything in one that only moves when all of it does, which is kept as a picture. If that would be
 * larger than the screen it is of what is near the screen, as with the sea and the land, but this one
 * goes along with the weather. Both go by whole pixels.
 */
function drawStill(
  { ctx, camera, px, stamps }: Pens,
  front: Front,
  sliding: Map<number, Sliding>,
  dpr: number,
): void {
  const { id, x, y, strength } = front;
  // Its growing and its turning go by steps, or it would be painted again in every frame.
  const reach = Math.max(1, Math.round(front.reach / GROWS)) * GROWS;
  const turn = degrees(front.to, TURNS);
  const still: Front = { id, x: 0, y: 0, strength, reach, to: (turn / 180) * Math.PI };
  const paint = (to: Ctx, px: number, cam: Camera) => {
    to.lineCap = "round";
    to.lineJoin = "round";
    const pens = { ctx: to, camera: cam, px, stamps };
    if (strength === 0) drawCloud(pens, still);
    else drawStorm(pens, still);
  };
  const half = reach + PUFFS.wide / 2;
  const side = half * 2 * camera.zoom;
  if (side * side < camera.width * camera.height) {
    sliding.delete(id);
    stamps.put(ctx, camera, `front ${id} ${strength} ${reach} ${turn}`, front, {
      box: [-half, -half, half, half],
      perUnit: camera.zoom,
      paint,
    });
    return;
  }
  let picture = sliding.get(id);
  if (!picture) {
    picture = new Sliding();
    sliding.set(id, picture);
  }
  const k = camera.zoom * dpr;
  const from = { x: Math.round((camera.x - x) * k) / k, y: Math.round((camera.y - y) * k) / k };
  const key = `${[strength, reach, turn, look.strong]}`;
  picture.draw(ctx, key, { ...camera, ...from }, dpr, (to, cam) => {
    to.save();
    const [left, top] = [cam.width / 2 - cam.x * cam.zoom, cam.height / 2 - cam.y * cam.zoom];
    to.setTransform(k, 0, 0, k, left * dpr, top * dpr);
    paint(to, px, cam);
    to.restore();
  });
}

/** Units that one grows by at a time, and degrees that its arrows turn by. */
const GROWS = 20;
const TURNS = 3;

/** How far out from its middle the sea is dark: to the middle of the bank, which hides where that ends. */
const darkOf = ({ reach }: Front): number => Math.max(0, reach - PUFFS.wide * PUFFS.inset);

function drawStorm(pens: Pens, front: Front): void {
  const { ctx, camera, px } = pens;
  const { strength, reach, to } = front;
  ctx.fillStyle = INK;
  ctx.globalAlpha = of(UNDER.dark, strength);
  ctx.beginPath();
  ctx.arc(0, 0, darkOf(front), 0, TAU);
  ctx.fill();
  if (strength >= UNDER.whirl.from) {
    // Long lines that wind in to the middle.
    ctx.save();
    ctx.scale(reach, reach);
    pen(ctx, INK, UNDER.whirl.ink, (UNDER.whirl.pen * px) / reach);
    ctx.stroke(path(WHIRL));
    ctx.restore();
  }
  drawBank(pens, front);
  drawArrow(pens, front, to, strength);
  for (let i = 0; i < HEADING.round; i++) {
    const angle = to + (i / HEADING.round) * TAU;
    const out = reach * HEADING.at;
    const at = { x: Math.cos(angle) * out, y: Math.sin(angle) * out };
    if (inView(camera, at, HEADING.long * px)) drawArrow(pens, at, to, strength);
  }
}

/** Nobody should run aground because there was a cloud in the way. */
function drawCoasts({ ctx, px }: Pens, front: Front, coasts: readonly Coast[]): void {
  pen(ctx, INK, PUFFS.coast, 2.2 * px);
  for (const { island, coast } of coasts) {
    const off = Math.hypot(island.x - front.x, island.y - front.y) - darkOf(front);
    if (Math.abs(off) < island.reach + PUFFS.wide / 2) ctx.stroke(coast);
  }
}

function drawCloud(pens: Pens, front: Front): void {
  const { id, reach } = front;
  const count = Math.max(3, Math.round((Math.PI * reach * reach) / PUFFS.loose ** 2));
  const puffs: Puff[] = [];
  for (let i = 0; i < count; i++) {
    // Seeds in a sunflower are as far apart as they can be.
    const angle = i * 2.4 + id;
    const out = Math.sqrt((i + 0.5) / count) * (reach - PUFFS.wide / 2);
    puffs.push({ x: Math.cos(angle) * out, y: Math.sin(angle) * out, i });
  }
  drawPuffs(pens, front, puffs);
  drawArrow(pens, front, front.to, 0);
}

/** One cloud, by where it is from the middle. */
interface Puff extends Vec {
  i: number;
}

/** The bank round a storm. */
function drawBank(pens: Pens, front: Front): void {
  const { reach, strength } = front;
  const puffs: Puff[] = [];
  for (let row = 0; row < of(PUFFS.rows, strength); row++) {
    const out = Math.max(0, reach - PUFFS.wide * (PUFFS.inset + row * PUFFS.behind));
    // They are wider than they are tall, so down the sides there are more of them.
    let i = 0;
    for (let angle = row / 2; angle < TAU + row / 2; i++) {
      const [x, y] = [Math.cos(angle), Math.sin(angle)];
      puffs.push({ x: x * out, y: y * out, i: row * 97 + i });
      const step = PUFFS.wide / Math.hypot(y / PUFFS.apart.x, x / PUFFS.apart.y);
      angle += Math.min(1, step / Math.max(1, out));
    }
  }
  drawPuffs(pens, front, puffs);
}

function drawPuffs({ ctx, camera, stamps }: Pens, front: Front, puffs: Puff[]): void {
  const { id, strength } = front;
  // The nearer to the bottom of the page, the nearer to whoever is looking.
  for (const { x, y, i } of puffs.sort((a, b) => a.y - b.y)) {
    const at = { x, y };
    if (!inView(camera, at, PUFFS.wide)) continue;
    const pick = (salt: number, count: number) => Math.floor(scatter(i, id, salt) * count);
    const [size, kind, flipped] = [pick(31, SIZES), pick(32, CLOUDS.length), pick(33, 2) === 1];
    const usual = PUFFS.wide * (strength > 0 ? 1 : PUFFS.larger);
    const wide = usual * (1 + ((size / (SIZES - 1)) * 2 - 1) * PUFFS.varies);
    const [side, top, foot] = [wide * 0.56, wide * -0.4, wide * 0.06];
    stamps.put(ctx, camera, `puff ${strength} ${size} ${kind} ${flipped}`, at, {
      box: [-side, top, side, foot],
      perUnit: camera.zoom,
      paint: (to, px) => {
        to.scale(flipped ? -wide : wide, wide);
        paintPuff(to, CLOUDS[kind] as CloudArt, strength, px / wide);
      },
    });
  }
}

/** So many sizes of cloud there are. More would be more pictures to keep. */
const SIZES = 4;

function paintPuff(ctx: Ctx, art: CloudArt, strength: number, px: number): void {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const isStorm = strength > 0;
  const ink = isStorm ? PUFFS.ink : PUFFS.faint;
  ctx.fillStyle = PUFFS.wash[strength] ?? PAPER;
  ctx.globalAlpha = isStorm ? PUFFS.solid : PUFFS.pale;
  ctx.fill(path(art.edge));
  pen(ctx, INK, ink, PUFFS.pen * px);
  ctx.stroke(path(art.edge));
  pen(ctx, INK, ink, PUFFS.pen * PUFFS.fine * px);
  ctx.stroke(path(art.shade[strength] as string));
}

/** Rain, in strokes of the pen that fall and fade. It thins out toward the edge, as the storm does. */
function drawRain({ ctx, camera, px, stamps }: Pens, front: Front, time: number): void {
  const { rain } = UNDER;
  const { x, y, strength } = front;
  // Inside the bank, as nobody could see it behind that.
  const reach = darkOf(front) - (of(PUFFS.rows, strength) - 1) * PUFFS.behind * PUFFS.wide;
  if (reach <= 0) return;
  // As with the wind, they are twice as far apart rather than sliding about with the zoom.
  const gap = 2 ** Math.floor(Math.log2(rain.gap * px));
  // Closer together than was asked for, fewer of them are there, so it is as thick at any zoom.
  const share = of(rain.share, strength) * (gap / (rain.gap * px)) ** 2;
  const [w, h] = [(camera.width / 2) * px + gap, (camera.height / 2) * px + gap];
  const turn = degrees(front.to, 3);
  const to = (turn / 180) * Math.PI;
  const lean = { x: Math.cos(to) * rain.leans, y: 1 + Math.sin(to) * rain.leans * 0.4 };
  const far = Math.hypot(lean.x, lean.y);
  const [ux, uy] = [lean.x / far, lean.y / far];
  const long = of(rain.long, strength);
  // A few strokes to a picture, each beside and below the last, as every picture takes a while.
  const strokes = of(rain.together, strength);
  const [sx, sy] = [(rain.beside * (strokes - 1)) / 2, (rain.below * (strokes - 1)) / 2];
  const [ex, ey] = [(ux * long) / 2, (uy * long) / 2];
  let line = "";
  for (let i = 0; i < strokes; i++) {
    const [cx, cy] = [i * rain.beside - sx, i * rain.below - sy];
    line += `M${num(cx - ex)} ${num(cy - ey)}L${num(cx + ex)} ${num(cy + ey)}`;
  }
  // No more of a picture than there is on it, as clear pixels take as long as any.
  const [side, half] = [Math.abs(ex) + sx + 2, Math.abs(ey) + sy + 2];
  // Which is which is looked up once, as there are hundreds of them.
  const drops = [INK, FOAM].map((colour) =>
    Array.from({ length: SHADES }, (_, i) =>
      stamps.of(`rain ${strength} ${turn} ${i} ${colour}`, {
        box: [-side, -half, side, half],
        perUnit: 1,
        paint: (to) => {
          to.lineCap = "round";
          pen(to, colour, of(rain.ink, strength) * ((i + 1) / SHADES), of(rain.pen, strength));
          to.stroke(path(line));
        },
      }),
    ),
  );
  ctx.save();
  const from = (middle: number, wide: number, at: number) =>
    Math.floor(Math.max(middle - wide, at - reach) / gap);
  const upTo = (middle: number, wide: number, at: number) =>
    Math.min(middle + wide, at + reach) / gap;
  for (let i = from(camera.x, w, x); i < upTo(camera.x, w, x); i++)
    for (let j = from(camera.y, h, y); j < upTo(camera.y, h, y); j++) {
      if (scatter(i, j, 21) > share) continue;
      const at = { x: (i + scatter(i, j, 22)) * gap, y: (j + scatter(i, j, 23)) * gap };
      const out = Math.hypot(at.x - x, at.y - y) / reach;
      if (scatter(i, j, 24) > (1 - out) / SYSTEM.edge) continue;
      const fallen = look.still ? 0.5 : (time * rain.rate + scatter(i, j, 25)) % 1;
      const shade = Math.min(SHADES, Math.ceil(Math.sin(fallen * Math.PI) * SHADES));
      if (shade === 0) continue;
      const isLight = scatter(i, j, 26) * rain.light < 1;
      const down = (fallen - 0.5) * rain.falls * px;
      at.x += ux * down;
      at.y += uy * down;
      (drops[Number(isLight)] as Drop[])[shade - 1]?.(ctx, camera, at);
    }
  ctx.restore();
}

/** How many steps rain fades in and out by. */
const SHADES = 4;

/** An angle in whole degrees, to the nearest so many, so that not every one needs a picture. */
const degrees = (angle: number, step: number): number =>
  Math.round((angle * 180) / Math.PI / step) * step;

function drawBolts({ ctx, camera, px }: Pens, front: Front, time: number): void {
  const { bolts } = UNDER;
  const beat = time / bolts.every + scatter(front.id, 0, 41);
  // With less motion there is always one, in the same place.
  if (!look.still && (beat % 1) * bolts.every > bolts.lasts) return;
  const slot = look.still ? 0 : Math.floor(beat);
  const angle = scatter(front.id, slot, 42) * TAU;
  const out = (0.12 + 0.4 * scatter(front.id, slot, 43)) * front.reach;
  const at = { x: front.x + Math.cos(angle) * out, y: front.y + Math.sin(angle) * out };
  const tall = Math.max(bolts.tall, 70 * px);
  if (!inView(camera, at, tall)) return;
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.scale(tall, tall);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // A light line with ink on both sides of it, not a light on the whole sky.
  for (const [colour, wide] of [
    [INK, 4.6],
    [CLOTH, 2.2],
  ] as const) {
    pen(ctx, colour, 1, (wide * px) / tall);
    ctx.stroke(path(BOLT));
  }
  ctx.restore();
}

/** Which way it is going. A storm's has as many feathers as it is strong. */
function drawArrow({ ctx, px }: Pens, at: Vec, to: number, strength: number): void {
  const { long, head, feather } = HEADING;
  const line = path(arrowPath(long, head, feather, strength));
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(to);
  ctx.scale(px, px);
  pen(ctx, PAPER, 0.7, HEADING.pen + 3);
  ctx.stroke(line);
  pen(ctx, INK, strength > 0 ? HEADING.ink : PUFFS.faint, HEADING.pen);
  ctx.stroke(line);
  ctx.restore();
}

// ---- On the whole chart

function drawMapped({ ctx, camera, px, stamps }: Pens, front: Front, fade: Fade): void {
  const { id, strength } = front;
  if (fade.mark) {
    const half = markRadius(front, px);
    if (half <= 0) return;
    stamps.put(ctx, camera, `mark ${id} ${strength} ${half}`, front, {
      box: [-half, -half, half, half],
      perUnit: camera.zoom,
      paint: (to) => paintMark(to, strength, half, fade.mark),
    });
    return;
  }
  const turn = degrees(front.to, 1);
  // While it gathers it grows by steps too small to see, and not a little in every frame.
  const reach = Math.max(1, Math.round(front.reach / GROWS)) * GROWS;
  const { arrow } = MAPPED;
  const half = reach * 1.1 + (arrow.gap + arrow.long + arrow.pen + 2) * px;
  stamps.put(ctx, camera, `map ${id} ${strength} ${reach} ${turn}`, front, {
    box: [-half, -half, half, half],
    perUnit: camera.zoom,
    paint: (to, px) => paintMapped(to, { ...front, reach, to: (turn / 180) * Math.PI }, px, fade),
  });
}

const edges = new Map<number, Path2D>();
const hatching = new Map<number, Path2D>();

// Taper at the rim so the mark stays on the water without clipping the chart.
const markRadius = ({ reach, x, y }: Front, px: number) =>
  Math.min(reach * MAPPED.mark.share, MAPPED.mark.radius * px, DISC.radius - Math.hypot(x, y));

function paintMark(ctx: Ctx, strength: number, radius: number, fade: number, colour = INK) {
  const { ink, pen: width, radius: limit } = MAPPED.mark;
  let lines = hatching.get(strength);
  if (!lines) {
    lines = path(ruled(strength));
    hatching.set(strength, lines);
  }
  ctx.save();
  ctx.scale(radius, radius);
  ctx.lineCap = "round";
  pen(ctx, colour, of(ink, strength), width / limit, fade);
  ctx.stroke(lines);
  ctx.restore();
}

function paintMapped(ctx: Ctx, front: Front, px: number, { mark, detail }: Fade): void {
  const { strength, reach, to } = front;
  const isStorm = strength > 0;
  if (mark && isStorm) {
    const radius = markRadius(front, px);
    if (radius > 0) paintMark(ctx, strength, radius, mark);
  }
  if (!detail) return;
  const { cloud, storm, arrow } = MAPPED;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const count = Math.max(7, Math.round((TAU * reach) / MAPPED.bulge));
  let edge = edges.get(count);
  if (!edge) {
    edge = path(scallops(count));
    edges.set(count, edge);
  }
  ctx.save();
  ctx.scale(reach, reach);
  ctx.fillStyle = PAPER;
  ctx.globalAlpha = (isStorm ? storm.pale : cloud.pale) * detail;
  ctx.fill(edge);
  if (isStorm) {
    ctx.fillStyle = INK;
    ctx.globalAlpha = of(storm.dark, strength) * detail;
    ctx.fill(edge);
  }
  const wide = (isStorm ? of(storm.pen, strength) : cloud.pen) * px;
  pen(ctx, INK, isStorm ? storm.ink : cloud.ink, wide / reach, detail);
  ctx.stroke(edge);
  if (isStorm)
    ctx.stroke(path(strength >= UNDER.whirl.from ? EYE : ruled(of(MAPPED.rain, strength))));
  ctx.restore();
  ctx.rotate(to);
  ctx.translate(reach + (arrow.gap + arrow.long / 2) * px, 0);
  ctx.scale(px, px);
  const line = path(arrowPath(arrow.long, arrow.head, 0, 0));
  pen(ctx, PAPER, 0.7, arrow.pen + 2, detail);
  ctx.stroke(line);
  pen(ctx, INK, isStorm ? storm.ink : cloud.ink, arrow.pen, detail);
  ctx.stroke(line);
}

// ---- Kept pictures

/** Something small that is drawn many times, or often. */
interface Art {
  /** All that it touches, in its own units round its own middle: left, top, right, bottom. */
  box: readonly [number, number, number, number];
  /** Pixels to one of those units. */
  perUnit: number;
  /**
   * Draws it about the origin, in those units. `px` is one pixel, and `camera` is what shows the origin
   * where it is, for whatever goes by that.
   */
  paint: (ctx: Ctx, px: number, camera: Camera) => void;
}

/** Draws one with its middle here in the world. */
type Drop = (ctx: Ctx, camera: Camera, at: Vec) => void;

interface Stamp {
  /** Null until it has been wanted in a second frame. */
  picture: OffscreenCanvas | null;
  /** Device pixels to a unit when it was made. */
  scale: number;
  /** The frames it was first wanted in, and last. */
  first: number;
  last: number;
}

/** For how many frames one is kept that nobody wants. */
const IDLE = 60;

/**
 * Pictures of everything small in the weather, for one canvas. As with a boat's, one is only made of
 * what was there in the frame before as well. While the zoom changes they are stretched, and once it
 * has stopped they are made again, or it would be all new ones in every frame.
 */
class Stamps {
  readonly #all = new Map<string, Stamp>();
  #frame = 0;
  #zoom = 0;
  #dpr = 1;
  #isZooming = false;

  /** Begin a frame. */
  next(zoom: number, dpr: number): void {
    this.#frame++;
    this.#isZooming = zoom !== this.#zoom;
    this.#zoom = zoom;
    this.#dpr = dpr;
    for (const [key, { last }] of this.#all) if (last < this.#frame - IDLE) this.#all.delete(key);
  }

  /** Draw it with its middle here in the world. */
  put(ctx: Ctx, camera: Camera, what: string, at: Vec, art: Art): void {
    ctx.save();
    this.of(what, art)(ctx, camera, at);
    ctx.restore();
  }

  /** What draws it, for something there are many of. That leaves the canvas in some other place. */
  of(what: string, art: Art): Drop {
    const { box, perUnit, paint } = art;
    const dpr = this.#dpr;
    const scale = perUnit * dpr;
    const key = look.strong ? `${what} strong` : what;
    let stamp = this.#all.get(key);
    if (!stamp) {
      stamp = { picture: null, scale, first: this.#frame, last: 0 };
      this.#all.set(key, stamp);
    }
    stamp.last = this.#frame;
    if (stamp.first === this.#frame) {
      return (ctx, camera, at) => {
        const { x, y } = toScreen(camera, at);
        ctx.setTransform(scale, 0, 0, scale, x * dpr, y * dpr);
        paint(ctx, 1 / perUnit, { ...camera, x: camera.x - at.x, y: camera.y - at.y });
      };
    }
    if (!stamp.picture || (stamp.scale !== scale && !this.#isZooming)) {
      stamp.picture = pictureOf(art, scale);
      stamp.scale = scale;
    }
    const { picture } = stamp;
    const k = scale / stamp.scale;
    return (ctx, camera, at) => {
      // As `toScreen` has it, but without making anything, for the sake of the rain. By whole pixels,
      // which is quick and leaves it sharp.
      const zoom = camera.zoom;
      const x = Math.round(((at.x - camera.x) * zoom + camera.width / 2) * dpr + box[0] * scale);
      const y = Math.round(((at.y - camera.y) * zoom + camera.height / 2) * dpr + box[1] * scale);
      ctx.resetTransform();
      ctx.globalAlpha = 1;
      if (k === 1) ctx.drawImage(picture, x, y);
      else ctx.drawImage(picture, x, y, picture.width * k, picture.height * k);
    };
  }
}

function pictureOf({ box, perUnit, paint }: Art, scale: number): OffscreenCanvas {
  const [left, top, right, bottom] = box;
  const [wide, tall] = [(right - left) * scale, (bottom - top) * scale];
  const picture = new OffscreenCanvas(Math.ceil(wide), Math.ceil(tall));
  // The same to draw on, for everything that is drawn here.
  const to = picture.getContext("2d") as unknown as Ctx;
  to.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
  const middle = { x: (left + right) / 2, y: (top + bottom) / 2 };
  const [width, height] = [(right - left) * perUnit, (bottom - top) * perUnit];
  paint(to, 1 / perUnit, { ...middle, zoom: perUnit, width, height });
  return picture;
}

// ---- The shapes, each an SVG path

const paths = new Map<string, Path2D>();
function path(d: string): Path2D {
  let made = paths.get(d);
  if (!made) {
    made = new Path2D(d);
    paths.set(d, made);
  }
  return made;
}

const num = (v: number) => String(Math.round(v * 1000) / 1000);

/** An arrow to the right with its middle at the origin, and feathers on its tail. */
function arrowPath(long: number, head: number, feather: number, feathers: number): string {
  const [tail, tip] = [-long / 2, long / 2];
  let d = `M${tail} 0L${tip} 0M${tip - head} ${-head * 0.6}L${tip} 0L${tip - head} ${head * 0.6}`;
  for (let i = 0; i < feathers; i++) {
    const x = tail + i * feather * 0.75;
    d += `M${x - feather * 0.6} ${-feather * 0.7}L${x} 0L${x - feather * 0.6} ${feather * 0.7}`;
  }
  return d;
}

/** A cloud's own edge, one wide with its flat side on the origin, and its hatching by strength of storm. */
interface CloudArt {
  edge: string;
  shade: readonly string[];
}

/** Bulges by way of these points, which are on the way round from its left end to its right. */
function cloudOf(...points: (readonly [number, number])[]): CloudArt {
  const all = [[-0.5, 0], ...points, [0.5, 0]] as const;
  let edge = "M-0.5 0";
  let curls = "";
  for (let i = 1; i < all.length; i++) {
    const [a, b] = [all[i - 1] as readonly number[], all[i] as readonly number[]];
    const [ax, ay, bx, by] = [a[0] ?? 0, a[1] ?? 0, b[0] ?? 0, b[1] ?? 0];
    const r = num(Math.hypot(bx - ax, by - ay) * 0.56);
    edge += `A${r} ${r} 0 0 1 ${num(bx)} ${num(by)}`;
    // Each bulge goes on a little way in behind the next.
    if (i < all.length - 1)
      curls += `M${num(bx)} ${num(by)}q${num(-bx * 0.1 + 0.03)} ${num(0.05)} ${num(-bx * 0.24 + 0.01)} ${num(0.075)}`;
  }
  edge += "Q0.3 0.035 0.1 0.012Q-0.1 -0.012 -0.28 0.02Q-0.42 0.03 -0.5 0Z";
  const top = Math.min(...points.map(([, y]) => y));
  /** Where its sides are at this height, near enough: the bulges go a little further. */
  const sides = (y: number): [number, number] => {
    const xs = all.slice(1).flatMap(([bx, by], i) => {
      const [ax, ay] = all[i] as readonly [number, number];
      return (ay - y) * (by - y) <= 0 && ay !== by ? [ax + ((bx - ax) * (y - ay)) / (by - ay)] : [];
    });
    return [Math.min(...xs), Math.max(...xs)];
  };
  const rows = (count: number, share: number) => {
    let d = "";
    for (let i = 0; i < count; i++) {
      const y = -0.025 + ((i + 0.3) / count) * top * share;
      const [left, right] = sides(y);
      // Light falls from the left, so each line starts some way in.
      const from = left + (right - left) * (0.06 + 0.4 * ((i * 0.37) % 0.7));
      const to = right - 0.02;
      d += `M${num(from)} ${num(y)}Q${num((from + to) / 2)} ${num(y + 0.012)} ${num(to)} ${num(y)}`;
    }
    return d;
  };
  return {
    edge,
    shade: [
      curls + rows(2, 0.2),
      curls + rows(3, 0.35),
      curls + rows(6, 0.6),
      curls + rows(10, 0.85),
    ],
  };
}

const CLOUDS: readonly CloudArt[] = [
  cloudOf([-0.4, -0.1], [-0.24, -0.2], [0.02, -0.27], [0.24, -0.19], [0.4, -0.09]),
  cloudOf([-0.42, -0.08], [-0.3, -0.21], [-0.08, -0.26], [0.12, -0.17], [0.32, -0.14]),
  cloudOf([-0.36, -0.12], [-0.12, -0.17], [0.1, -0.3], [0.33, -0.2], [0.43, -0.07]),
];

/** Forked, one tall and its middle at the origin. */
const BOLT =
  "M0.02 -0.5L-0.09 -0.29L0.03 -0.2L-0.06 0.02L0.05 0.1L-0.03 0.29L0.03 0.35L-0.02 0.5" +
  "M0.03 -0.2L0.15 -0.08L0.12 0.04L0.23 0.17M-0.06 0.02L-0.17 0.12L-0.15 0.24";

/** Arms of a few lines each that wind in from one share of the reach to another. */
function whirlOf(arms: number, lines: number, from: number, to: number, round: number): string {
  let d = "";
  const STEPS = 40;
  for (let arm = 0; arm < arms; arm++)
    for (let l = 0; l < lines; l++) {
      const first = l * 2;
      for (let s = 0; s <= STEPS - l * 7; s++) {
        const t = (s + first) / (STEPS + first);
        const r = from + (to - from) * t ** 1.2;
        const angle = (arm / arms) * TAU - round * t + l * 0.13;
        d += `${s === 0 ? "M" : "L"}${num(Math.cos(angle) * r)} ${num(Math.sin(angle) * r)}`;
      }
    }
  return d;
}
const WHIRL = whirlOf(UNDER.whirl.arms, UNDER.whirl.lines, 0.08, 0.8, 3.6);
/** The same for the whole chart, where there is room for a few lines only. */
const EYE = whirlOf(3, 1, 0.12, 0.82, 3.4);

/** A round edge of so many bulges, one across from the middle. */
function scallops(count: number): string {
  const at = (i: number) => {
    const angle = (i / count) * TAU;
    return `${num(Math.cos(angle) * 0.95)} ${num(Math.sin(angle) * 0.95)}`;
  };
  const r = num((Math.PI / count) * 0.95 * 1.08);
  let d = `M${at(0)}`;
  for (let i = 1; i <= count; i++) d += `A${r} ${r} 0 0 1 ${at(i)}`;
  return `${d}Z`;
}

/** So many slanted lines across a circle. */
function ruled(count: number): string {
  let d = "";
  for (let i = 0; i < count; i++) {
    const off = ((i + 0.5) / count) * 1.6 - 0.8;
    const half = Math.sqrt(0.82 ** 2 - off ** 2) * 0.92;
    // Across the line, and then along it.
    const at = (along: number) =>
      `${num(off * 0.85 + along * 0.5)} ${num(off * -0.5 + along * 0.85)}`;
    d += `M${at(-half)}L${at(half)}`;
  }
  return d;
}
