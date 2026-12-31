import { CROSSINGS } from "../content/crossings";
import { EDGE_ART } from "../content/depth-art";
import { EDGE_WORDS } from "../content/text";
import { type Depth, DISC } from "../content/tuning";
import { VIEW } from "../content/view";
import { bandsPast, crossingAt, isWithin, type Outline, watersOf } from "../sim/depths";
import { dist, polar, TAU, type Vec } from "../sim/geometry";
import { coastRadius, type World } from "../sim/world";
import { type Camera, inView } from "./camera";
import { lettering, look, SEA_INK, WATER } from "./ink";
import { scatter } from "./scatter";

/** Shallow, deep and ocean: a colour for each, and a line where one ends and the next begins. */

/** A line of the rules', and the one that is drawn for it. */
interface Line {
  rule: Outline;
  drawn: Outline;
}

/** Part of a line where it gets deeper, as it runs with the deep side to its left. */
export interface Edge {
  roughness?: number;
  of: Outline;
  /** How deep it is on either side. */
  from: Depth;
  to: "deep" | "ocean";
  points: Vec[];
  /** How far along it each point is. */
  along: number[];
  path: Path2D;
}

/** All of it that doesn't change, worked out once per planet. */
export interface Bands {
  shelves: Line[];
  ocean: Line;
  outer: Line;
  edges: Edge[];
}

/**
 * With more points to it, on a curve through every one that it has. Between them it strays by much less
 * than there is warning of deep water.
 */
function rounded({ x, y, coast, reach }: Outline): Outline {
  const n = coast.length;
  const points = EDGE_ART.points * Math.ceil(reach / EDGE_ART.radius);
  const at = (i: number) => coast[(i + n) % n] as number;
  const fine = Array.from({ length: n * points }, (_, k) => {
    const i = Math.floor(k / points);
    const t = k / points - i;
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const bend = (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3;
    return b + ((c - a) * t + bend) / 2;
  });
  return { x, y, coast: fine, reach: Math.max(...fine) };
}

/** Where a line is at this many of its points round it. */
function pointOn(line: Outline, i: number): Vec {
  const angle = (i / line.coast.length) * TAU;
  const step = polar(angle, coastRadius(line, angle));
  return { x: line.x + step.x, y: line.y + step.y };
}

/** The parts of a line where it gets deeper. `past` says how deep it is past it there, or null if it isn't an edge. */
function partsOf(
  { rule, drawn }: Line,
  from: Depth,
  past: (at: Vec) => Edge["to"] | number | null,
): Edge[] {
  const count = drawn.coast.length;
  const at = (i: number) => pointOn(drawn, i);
  const kinds = Array.from({ length: count }, (_, i) => past(at(i)));
  const kindAt = (i: number) => kinds[i % count] ?? null;
  /** Where between this point and the next it changes, to a small part of the way. */
  const change = (i: number): Vec => {
    let [low, high] = [i, i + 1];
    for (let n = 0; n < 6; n++) {
      const middle = (low + high) / 2;
      if (past(at(middle)) === kindAt(i)) low = middle;
      else high = middle;
    }
    return at((low + high) / 2);
  };
  // Start where it changes, if it does, so that no part is cut in two by where the line begins.
  const turn = kinds.findIndex((kind, i) => kind !== kindAt(i + count - 1));
  if (turn < 0) {
    const [to] = kinds;
    return to ? [edgeBy(rule, from, to, [...kinds.keys(), count].map(at))] : [];
  }
  const edges: Edge[] = [];
  let points = [change(turn + count - 1)];
  for (let i = turn; i < turn + count; i++) {
    points.push(at(i));
    if (kindAt(i) === kindAt(i + 1)) continue;
    const end = change(i);
    const to = kindAt(i);
    if (to) edges.push(edgeBy(rule, from, to, [...points, end]));
    points = [end];
  }
  return edges;
}

function edgeBy(of: Outline, from: Depth, kind: Edge["to"] | number, points: Vec[]): Edge {
  const to = typeof kind === "number" ? "deep" : kind;
  // Where it changes may be right at a point. Then that comes only once, so that every step has a length.
  const kept = points.filter((p, i) => i === 0 || dist(p, points[i - 1] as Vec) > 0);
  const path = new Path2D();
  const along: number[] = [];
  let far = 0;
  for (const [i, p] of kept.entries()) {
    const last = kept[i - 1];
    if (last) {
      far += dist(p, last);
      path.lineTo(p.x, p.y);
    } else path.moveTo(p.x, p.y);
    along.push(far);
  }
  return {
    ...(typeof kind === "number" ? { roughness: kind } : {}),
    of,
    from,
    to,
    points: kept,
    along,
    path,
  };
}

/** Where the depths of this planet meet. Shelves that run into each other have one edge round them all. */
export function bandsOf(world: World): Bands {
  const { shelves: rules, ocean: rule, outer: outside } = watersOf(world);
  const shelves = rules.map((s): Line => ({ rule: s, drawn: rounded(s) }));
  const outer = { rule: outside, drawn: rounded(outside) };
  const ocean = { rule, drawn: rounded(rule) };
  /** Whether a place is on any shelf but this one. */
  const isShallow = ({ x, y }: Vec, but?: Line) =>
    shelves.some((s) => s !== but && isWithin(s.drawn, x, y));
  const isOff = ({ x, y }: Vec) => Math.hypot(x, y) > DISC.radius;
  const edges = shelves.flatMap((shelf) =>
    partsOf(shelf, "shallow", (at) => {
      if (isOff(at) || isShallow(at, shelf)) return null;
      return isWithin(ocean.drawn, at.x, at.y) || !isWithin(outer.drawn, at.x, at.y)
        ? (crossingAt(world, at, "deep")?.roughness ?? "deep")
        : "ocean";
    }),
  );
  edges.push(...partsOf(ocean, "deep", (at) => (isOff(at) || isShallow(at) ? null : "ocean")));
  for (const edge of partsOf(outer, "deep", (at) =>
    isOff(at) || isShallow(at) ? null : "ocean",
  )) {
    edges.push(edgeBy(outside, "deep", "ocean", edge.points.reverse()));
  }
  return { shelves, ocean, outer, edges };
}

/** Whether a ship of this draft can sail one side of an edge and not the other. */
export const stops = ({ from, to }: Pick<Edge, "from" | "to">, draft: Depth): boolean =>
  bandsPast(from, draft) === 0 && bandsPast(to, draft) > 0;

/** Whether a place is this near to an edge, or nearer. */
export const isByEdge = ({ shelves, ocean, outer }: Bands, { x, y }: Vec, near: number): boolean =>
  [...shelves, ocean, outer].some(({ drawn }) => {
    const off = Math.hypot(x - drawn.x, y - drawn.y);
    if (off > drawn.reach + near) return false;
    return Math.abs(off - coastRadius(drawn, Math.atan2(y - drawn.y, x - drawn.x))) < near;
  });

// ---- Drawing them

type Ctx = CanvasRenderingContext2D;

/** How far off the screen an edge may be and still have something of it show, in pixels. */
const MARGIN = 40;

/** What the sea is to the ship. */
export interface Hull {
  fitness?: number;
  draft: Depth;
  /** What it is called in the words along an edge it can't cross. */
  name: string;
  /** The water it can get to, on the whole chart. Closer in, where null, all that it can sail is marked. */
  reached: ReadonlySet<Outline> | null;
}

function colourOf(ctx: Ctx, depth: keyof typeof WATER): CanvasGradient {
  const water = ctx.createRadialGradient(0, 0, 0, 0, 0, DISC.radius);
  for (const [at, colour] of WATER[depth]) water.addColorStop(at, colour);
  return water;
}

/**
 * Add all that is inside a line to a shape, no farther out than the rim, so that nobody has to clip it.
 * Or cut it out of the shape, less a strip along the edge, which another colour goes over.
 */
function shapeOf(
  path: Path2D,
  { drawn }: Line,
  zoom: number,
  cut: number | null = null,
  extend = 0,
): void {
  const count = drawn.coast.length;
  const inset = cut ?? -extend;
  // Far out, points this close together only take time. The line over them hides what is lost.
  const step = zoom < VIEW.zoom.regions ? EDGE_ART.points / 2 : 1;
  for (let i = 0; i <= count; i += step) {
    const p = pointOn(drawn, cut === null ? i : count - i);
    const share = inset === 0 ? 1 : 1 - inset / dist(p, drawn);
    const [x, y] = [drawn.x + (p.x - drawn.x) * share, drawn.y + (p.y - drawn.y) * share];
    const k = Math.min(1, DISC.radius / Math.hypot(x, y));
    if (i === 0) path.moveTo(x * k, y * k);
    else path.lineTo(x * k, y * k);
  }
}

/** How wide that strip is, in pixels. The line along the edge covers what little shows of where they meet. */
const LAP = 2;

/**
 * The colours of the sea, fainter on shelves that the ship can't get to. Filling the screen with one of
 * them takes longer than all of the lines on it, so nothing is filled that can't be seen, or that
 * another will cover, wherever that is easily told.
 */
export function drawBands(ctx: Ctx, bands: Bands, camera: Camera, { reached }: Hull): void {
  const { ocean, outer, edges } = bands;
  const cut = LAP / camera.zoom;
  const middle = Math.hypot(camera.x, camera.y);
  const reach = Math.hypot(camera.width, camera.height) / 2 / camera.zoom;
  const shelves = bands.shelves.filter(({ drawn }) => inView(camera, drawn, drawn.reach));
  /** Shelves that this is next to. What is cut out for them is all covered again, even where they overlap. */
  const by = (to: Depth) =>
    shelves.filter((s) => edges.some((e) => e.of === s.rule && e.to === to));
  const fill = (colour: keyof typeof WATER, shape: (path: Path2D) => void) => {
    const path = new Path2D();
    shape(path);
    ctx.fillStyle = colourOf(ctx, colour);
    ctx.fill(path);
  };
  if (middle + reach > Math.min(...ocean.drawn.coast) && middle - reach < outer.drawn.reach)
    fill("ocean", (path) => {
      // Paint the overlap under the deep water. Cutting into the outer
      // boundary would show the wrong depth on the ocean side of the line.
      shapeOf(path, outer, camera.zoom, null, cut);
      for (const line of [ocean, ...by("ocean")]) shapeOf(path, line, camera.zoom, cut);
    });
  if (middle - reach < ocean.drawn.reach || middle + reach > Math.min(...outer.drawn.coast))
    fill("deep", (path) => {
      path.arc(0, 0, DISC.radius, 0, TAU);
      shapeOf(path, outer, camera.zoom, 0);
      shapeOf(path, ocean, camera.zoom);
      for (const line of by("deep")) shapeOf(path, line, camera.zoom, cut);
    });
  for (const colour of ["beyond", "shallow"] as const) {
    const some = shelves.filter((s) => (reached?.has(s.rule) ?? true) === (colour === "shallow"));
    if (some.length > 0)
      fill(colour, (path) => {
        for (const line of some) shapeOf(path, line, camera.zoom);
      });
  }
}

/**
 * The lines between them, with strokes down their deep side. Those that the ship can't cross are
 * heavier, and close in there are words along them. On the whole chart only the one round the water it
 * can get to is, and the line round a shelf that it can't is broken.
 */
export function drawEdges(ctx: Ctx, bands: Bands, camera: Camera, hull: Hull): void {
  const { reached } = hull;
  ctx.strokeStyle = SEA_INK;
  ctx.fillStyle = SEA_INK;
  ctx.lineJoin = "round";
  for (const [i, edge] of bands.edges.entries()) {
    if (!inView(camera, edge.of, edge.of.reach + MARGIN / camera.zoom)) continue;
    const isNear = !reached || reached.has(edge.of);
    const blocked =
      edge.roughness !== undefined && hull.fitness !== undefined
        ? edge.roughness > hull.fitness
        : edge.of === bands.outer.rule && hull.fitness
          ? hull.draft !== "ocean"
          : stops(edge, hull.draft);
    if (isNear && blocked) drawEdge(ctx, edge, i, camera, hull, true);
    else if (isNear || edge.from !== "shallow") drawEdge(ctx, edge, i, camera, hull, false);
    else drawFaint(ctx, edge, camera);
  }
  ctx.globalAlpha = 1;
}

const stronger = () => (look.strong ? EDGE_ART.strong : 1);

function drawFaint(ctx: Ctx, { path }: Edge, { zoom }: Camera): void {
  const { ink, dash } = EDGE_ART.faint;
  ctx.globalAlpha = Math.min(1, ink * stronger());
  ctx.lineWidth = stronger() / zoom;
  ctx.setLineDash(dash.map((n) => n / zoom));
  ctx.stroke(path);
  ctx.setLineDash([]);
}

function drawEdge(
  ctx: Ctx,
  edge: Edge,
  id: number,
  camera: Camera,
  hull: Hull,
  isHeavy: boolean,
): void {
  const px = (hull.reached ? EDGE_ART.whole : 1) / camera.zoom;
  const pen = EDGE_ART[edge.to];
  const { long, ...line } = isHeavy ? EDGE_ART.heavy : { ...pen, long: 1 };
  const words = isHeavy && !hull.reached ? wordsAlong(ctx, edge, camera, hull) : [];

  // They are twice as far apart each time the view is twice as far out, so that they stay where they are.
  const gap = 2 ** Math.round(Math.log2(pen.apart * px));
  const [strokes, sand] = [new Path2D(), new Path2D()];
  const [least, most] = pen.long;
  const { sand: grain } = EDGE_ART;
  for (const { at, out, far } of placesAlong(edge, gap, camera)) {
    const n = Math.round(far);
    for (let k = 0; k < grain.each && edge.from === "shallow"; k++) {
      const into = (0.1 + 0.9 * scatter(n, id, 23 + k) ** 2) * grain.deep * px;
      const aside = scatter(n, id, 33 + k) * gap;
      const [x, y] = [at.x - out.x * into - out.y * aside, at.y - out.y * into + out.x * aside];
      sand.moveTo(x, y);
      // With round ends, a line that goes nowhere is a dot.
      sand.lineTo(x, y);
    }
    if (words.some(([from, to]) => far > from && far < to)) continue;
    const aside = (scatter(n, id, 22) - 0.5) * 2 * EDGE_ART.stray * gap;
    const to = (least + (most - least) * scatter(n, id, 21)) * long * px;
    const [x, y] = [at.x - out.y * aside, at.y + out.x * aside];
    strokes.moveTo(x, y);
    strokes.lineTo(x + out.x * to, y + out.y * to);
  }
  if (edge.from === "shallow") {
    ctx.lineCap = "round";
    ctx.globalAlpha = Math.min(1, grain.ink * stronger());
    ctx.lineWidth = grain.wide * px * stronger();
    ctx.stroke(sand);
  }
  ctx.lineCap = "butt";
  ctx.globalAlpha = Math.min(1, line.strokeInk * stronger());
  ctx.lineWidth = line.stroke * px * stronger();
  ctx.stroke(strokes);
  ctx.globalAlpha = Math.min(1, line.ink * stronger());
  ctx.lineWidth = line.wide * px * stronger();
  ctx.stroke(edge.path);
}

/** Every so far along an edge, wherever that is on the screen. `out` is toward the deep side. */
function* placesAlong({ points, along }: Edge, gap: number, camera: Camera) {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1] as Vec, points[i] as Vec];
    const [from, to] = [along[i - 1] as number, along[i] as number];
    const long = to - from;
    if (!inView(camera, a, long + MARGIN / camera.zoom)) continue;
    const out = { x: (b.y - a.y) / long, y: (a.x - b.x) / long };
    for (let far = Math.ceil(from / gap) * gap; far < to; far += gap) {
      const share = (far - from) / long;
      yield { at: { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share }, out, far };
    }
  }
}

/** The place this far along an edge. */
function placeOn({ points, along }: Edge, far: number): Vec {
  const i = Math.max(
    1,
    along.findIndex((a) => a >= far),
  );
  const [a, b] = [points[i - 1] as Vec, points[i] as Vec];
  const [from, to] = [along[i - 1] as number, along[i] as number];
  const share = (far - from) / (to - from);
  return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share };
}

/** Say what is past an edge, now and then along it. Returns from where to where along it that is. */
function wordsAlong(
  ctx: Ctx,
  edge: Edge,
  camera: Camera,
  { name, fitness }: Hull,
): [from: number, to: number][] {
  const { words } = EDGE_ART;
  const px = 1 / camera.zoom;
  const size = words.size * look.text * px;
  const all = edge.along.at(-1) as number;
  /** On the line the words stand on, beside this much of the edge, and which way it runs there. */
  const beside = (far: number) => {
    // By a letter to either side, or one at a bend would stand askew.
    const a = placeOn(edge, Math.max(0, far - size));
    const b = placeOn(edge, Math.min(all, far + size));
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const [off, at] = [(words.off + words.size * (look.text - 1)) * px, placeOn(edge, far)];
    return { x: at.x + Math.sin(angle) * off, y: at.y - Math.cos(angle) * off, angle };
  };
  ctx.save();
  ctx.font = lettering(words.size * px);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.globalAlpha = Math.min(1, words.ink * stronger());
  const texts =
    edge.roughness && fitness !== undefined
      ? CROSSINGS.edge(edge.roughness)
      : EDGE_WORDS(edge.to, name);
  const taken: [number, number][] = [];
  const gap = 2 ** Math.round(Math.log2(words.apart * px));
  for (let n = 0; (n + 0.5) * gap < all; n++) {
    const middle = (n + 0.5) * gap;
    if (!inView(camera, placeOn(edge, middle), gap / 2)) continue;
    const letters = [...(texts[n % texts.length] as string)].map((letter) => ({
      letter,
      wide: ctx.measureText(letter).width + words.spaced * size,
    }));
    const wide = letters.reduce((sum, l) => sum + l.wide, 0);
    const room = wide * 0.7 + words.clear * px;
    if (middle < room || middle + room > all) continue;
    // Written whichever way has it the right way up.
    const way = Math.cos(beside(middle).angle) < 0 ? -1 : 1;
    /** This far on from there on the words' own line, which is longer round the outside of a bend. */
    const onward = (from: number, by: number) => {
      const [a, b] = [beside(from), beside(from + by)];
      const got = Math.hypot(b.x - a.x, b.y - a.y);
      return from + by * Math.min(2, Math.max(0.5, Math.abs(by) / got));
    };
    let far = middle;
    for (let left = wide / 2; left > 0; left -= size)
      far = onward(far, -way * Math.min(left, size));
    const from = far;
    for (const { letter, wide } of letters) {
      far = onward(far, (way * wide) / 2);
      const { x, y, angle } = beside(far);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(way < 0 ? angle + Math.PI : angle);
      ctx.fillText(letter, 0, 0);
      ctx.restore();
      far = onward(far, (way * wide) / 2);
    }
    const clear = words.clear * px;
    taken.push([Math.min(from, far) - clear, Math.max(from, far) + clear]);
  }
  ctx.restore();
  return taken;
}
