import { DISC, ISLANDS, REGIONS } from "../content/tuning";
import { LABEL, VIEW } from "../content/view";
import { watersOf } from "../sim/depths";
import type { Vec } from "../sim/geometry";
import type { Island, World } from "../sim/world";
import { type Camera, discZoom, toScreen } from "./camera";
import { INK, lettering, look } from "./ink";

/** Break a long name near its middle. */
export function twoLines(name: string): string[] {
  if (name.length < 14) return [name];
  const words = name.split(" ");
  let best = [name];
  let bestLength = name.length;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const longest = Math.max(...lines.map((l) => l.length));
    if (longest < bestLength) {
      best = lines;
      bestLength = longest;
    }
  }
  return best;
}

export interface Box extends Vec {
  wide: number;
  tall: number;
}

export interface SeaName extends Box {
  id: number;
  size: number;
  lines: string[];
}
type Pen = Pick<CanvasRenderingContext2D, "font" | "measureText">;

export const meets = (a: Box, b: Box, gap: number = LABEL.gap) =>
  Math.abs(a.x - b.x) < (a.wide + b.wide) / 2 + gap - 1e-6 &&
  Math.abs(a.y - b.y) < (a.tall + b.tall) / 2 + gap - 1e-6;

export const firstLine = (b: SeaName) => b.y - b.tall / 2 + LABEL.line * b.size;

/** Search above and below first, sliding sideways past obstructions. */
function beside(mark: Box, wide: number, tall: number, free: (box: Box) => boolean): Box | null {
  const dx = (mark.wide + wide) / 2 + LABEL.gap;
  const dy = (mark.tall + tall) / 2 + LABEL.gap;
  const tryAt = (x: number, y: number) => {
    const box = { x: mark.x + x, y: mark.y + y, wide, tall };
    return free(box) ? box : null;
  };
  for (let off = 0; off <= dx; off += LABEL.slide) {
    for (const side of off ? [1, -1] : [1]) {
      const box = tryAt(off * side, dy) ?? tryAt(off * side, -dy);
      if (box) return box;
    }
    if (off <= dy) {
      const box = tryAt(dx, off) ?? tryAt(-dx, off) ?? tryAt(dx, -off) ?? tryAt(-dx, -off);
      if (box) return box;
    }
  }
  return null;
}

/** Work at disc scale even when zoomed in. Reserve the whole patch of possible
 * land, so a hidden island never gives itself away by moving the lettering. */
export function nameBoxes(ctx: Pen, world: World, camera: Camera): SeaName[] {
  const { width, height } = camera;
  const ref = { width, height, x: 0, y: 0, zoom: discZoom(width, height) };
  const middle = world.regions.map((r) => toScreen(ref, r));
  const reserve = ({ x, y }: Vec, radius: number) => {
    const extra = LABEL.pole - LABEL.mark;
    return { x, y: y - extra / 2, wide: radius * 2, tall: radius * 2 + extra };
  };
  const marks: Box[] = world.regions.map((r, i) => {
    const spread = r.ring === "rim" ? REGIONS.waters : ISLANDS.spread;
    const radius = r.ring === "hub" ? LABEL.mark : spread * ref.zoom + LABEL.mark;
    return reserve(middle[i] as Vec, radius);
  });
  // A written shore can lie beyond the usual spread. Reserve it even when unseen.
  for (const island of world.islands) {
    const region = marks[island.region] as Box;
    const mark = reserve(toScreen(ref, island), LABEL.mark);
    const offset = Math.max(Math.abs(mark.x - region.x), Math.abs(mark.y - region.y));
    if (offset + LABEL.mark > region.wide / 2) marks.push(mark);
  }
  for (const { start, end } of watersOf(world).legs) {
    marks.push({
      ...toScreen(ref, { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }),
      wide: LABEL.crossing * look.text,
      tall: LABEL.crossing * look.text,
    });
  }
  ctx.font = lettering(LABEL.size, "italic", undefined, 1);
  const names = world.regions.map((r) => {
    const lines = twoLines(r.name);
    const wide = Math.max(
      ...lines.map((line) => ctx.measureText(line).width ?? line.length * LABEL.letter),
    );
    return { id: r.id, lines, wide, tall: lines.length * LABEL.line };
  });
  const placed: SeaName[] = [];
  const limit = DISC.radius * ref.zoom;
  // Home and the hub have little room. Place them before the outer and inner rings.
  const priority = (id: number) => {
    const r = world.regions[id];
    if (!r || r.difficulty === 0) return 0;
    return { hub: 1, rim: 2, inner: 3, deep: 4, stopover: 5 }[r.ring];
  };
  const order = names.toSorted((a, b) => priority(a.id) - priority(b.id));
  // Secure every name at ordinary size before letting any one grow.
  for (const max of look.text > 1 ? [1, look.text] : [1])
    for (const name of order) {
      const others = placed.filter((n) => n.id !== name.id);
      const mark = marks[name.id] as Box;
      const fits = (box: Box) =>
        Math.abs(box.x - width / 2) + box.wide / 2 <= limit + LABEL.mark &&
        Math.abs(box.y - height / 2) + box.tall / 2 <= height / 2 - LABEL.margin &&
        !marks.some((m) => meets(box, m));
      let found: SeaName | undefined;
      for (let size = max; size >= 1; size = Math.max(1, size - LABEL.step)) {
        const wide = name.wide * size,
          tall = name.tall * size;
        const put = beside(
          mark,
          wide,
          tall,
          (b) => fits(b) && !others.some((other) => meets(b, other, LABEL.gap)),
        );
        if (put) {
          found = { ...name, ...put, size };
          break;
        }
        if (size === 1) break;
      }
      // There may be no room immediately beside it on a small screen.
      found ??= placed[name.id];
      for (let extra = LABEL.slide; !found && extra < height; extra += LABEL.slide) {
        const put = beside(
          { ...mark, tall: mark.tall + extra * 2 },
          name.wide,
          name.tall,
          (b) => fits(b) && !others.some((other) => meets(b, other)),
        );
        if (put) found = { ...name, ...put, size: 1 };
      }
      placed[name.id] = found ?? {
        ...name,
        x: mark.x,
        y: mark.y + mark.tall / 2 + name.tall / 2 + LABEL.gap,
        size: 1,
      };
    }
  return placed.map((box, i) => {
    const r = world.regions[i] as World["regions"][number];
    const p = toScreen(camera, r),
      at = middle[i] as Vec;
    const scale =
      1 +
      ((camera.zoom - ref.zoom) * (r.ring === "rim" ? REGIONS.waters : ISLANDS.spread)) /
        ((marks[i] as Box).wide / 2 + LABEL.gap);
    return { ...box, x: p.x + (box.x - at.x) * scale, y: p.y + (box.y - at.y) * scale };
  });
}

interface MeasuredName {
  island: Island;
  anchor: number;
  wide: number;
  tall: number;
}

export interface IslandName extends Box, MeasuredName {
  distant: boolean;
}

export interface IslandLayout extends MeasuredName {
  boxes: Box[];
  reach: number;
}

const zooms: readonly number[] = LABEL.islandZooms;
const priority = zooms.indexOf(LABEL.clear);
const sides = [
  { x: 0, y: 1 },
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: -1, y: 0 },
];

const radius = (island: Island, zoom: number) => Math.max(LABEL.mark, island.reach * zoom);
function gapTo(island: Island, zoom: number, box: Box) {
  return (
    Math.hypot(
      Math.max(0, Math.abs(box.x - island.x * zoom) - box.wide / 2),
      Math.max(0, Math.abs(box.y - island.y * zoom) - box.tall / 2),
    ) - radius(island, zoom)
  );
}

// Measure the gap out from the coast and the slide along the chosen side.
// Keep a separating edge in common with the preceding zoom. Both edges
// move linearly, so they cannot cross between the two scales.
function fitAtZoom(
  name: MeasuredName,
  side: Vec,
  taken: Box[][],
  index: number,
  previous?: { index: number; box: Box },
) {
  const { island, wide, tall } = name;
  const zoom = zooms[index] as number;
  const r = radius(island, zoom);
  const sign = side.x || side.y;

  const normal = (b: Vec) => sign * (side.y ? b.y : b.x);
  const along = (b: Vec) => (side.y ? b.x : b.y);
  const depth = (b: Pick<Box, "wide" | "tall">) => (side.y ? b.tall : b.wide) / 2;
  const length = (b: Pick<Box, "wide" | "tall">) => (side.y ? b.wide : b.tall) / 2;
  const half = length(name);
  const origin = normal(island) * zoom + r + depth(name);
  const middle = along(island) * zoom;
  const limit = half + r;
  const stops: number[] = [LABEL.gap, LABEL.clearance];
  const blockers = [];
  for (const row of taken) {
    const b = row[index] as Box;
    const t = along(b) - middle,
      span = half + length(b) + LABEL.clearance;
    const n = normal(b) - origin,
      size = depth(name) + depth(b) + LABEL.clearance;

    let left = t - span,
      right = t + span,
      low = n - size,
      high = n + size;
    if (previous) {
      // Close off each exit from the blocked rectangle that was not
      // already clear at the other end of this zoom interval.
      const old = row[previous.index] as Box;
      const delta = normal(previous.box) - normal(old);
      const shift = along(previous.box) - along(old);
      if (delta > -depth(old) - depth(previous.box)) low = -Infinity;
      if (delta < depth(old) + depth(previous.box)) high = Infinity;
      if (shift > -length(old) - half) left = -Infinity;
      if (shift < length(old) + half) right = Infinity;
    }
    if (left >= limit || right <= -limit || high <= LABEL.clearance) continue;
    if (low > LABEL.clearance && low < LABEL.gap) stops.push(low);
    if (high > LABEL.gap && high < Infinity) stops.push(high);
    blockers.push({ left, right, low, high });
  }

  // The nearest opening starts either at the preferred gap or at an
  // edge of an obstruction. Slide only as far as that opening.
  let best: Box | undefined;
  let cost = Infinity;
  for (const gap of stops) {
    if (gap - LABEL.gap >= cost) continue;
    let left = 0,
      right = 0;
    let changed = true;
    while (changed && (left >= -limit || right <= limit)) {
      changed = false;
      for (const b of blockers) {
        if (gap <= b.low || gap >= b.high) continue;
        if (left > b.left && left < b.right) {
          left = b.left;
          changed = true;
        }
        if (right > b.left && right < b.right) {
          right = b.right;
          changed = true;
        }
      }
    }
    const off = -left < right ? left : right;
    if (Math.abs(off) > limit) continue;
    const score = Math.abs(Math.hypot(r + gap, Math.max(0, Math.abs(off) - half)) - r - LABEL.gap);
    if (score >= cost - 1e-6) continue;
    cost = score;
    best = {
      x: side.y ? middle + off : sign * (origin + gap),
      y: side.y ? sign * (origin + gap) : middle + off,
      wide,
      tall,
    };
  }
  return best;
}

function fitSide(name: MeasuredName, side: Vec, taken: Box[][], start: number) {
  const boxes: Box[] = [];
  let far = 0,
    near = 0,
    conflicts = 0,
    priorityConflicts = 0;
  function place(index: number, from: number) {
    const previous = boxes[from];
    let box = fitAtZoom(name, side, taken, index, previous && { index: from, box: previous });
    if (!box) {
      // Even a long line can be boxed in. Try the open space on this
      // same side and rank the interrupted run behind every clear one.
      conflicts++;
      if (Math.min(index, from) >= priority) priorityConflicts++;
      box = fitAtZoom(name, side, taken, index) as Box;
    }
    boxes[index] = box;
    const gap = gapTo(name.island, zooms[index] as number, box);
    if (index >= priority) near = Math.max(near, gap);
    else far = Math.max(far, gap);
  }
  for (let i = start; i < zooms.length; i++) place(i, i - 1);
  for (let i = start - 1; i >= 0; i--) place(i, i + 1);
  return { boxes, near, far, conflicts, priorityConflicts };
}

function choose(name: MeasuredName, taken: Box[][]) {
  const choices = [];
  for (const side of sides) {
    const path = fitSide(name, side, taken, 0);
    if (!path.conflicts && Math.max(path.far, path.near) <= LABEL.close) return path;
    choices.push(path);
    if (path.conflicts || path.near > LABEL.close)
      choices.push(fitSide(name, side, taken, priority));
  }
  const cost = (gap: number) => Math.max(0, gap - LABEL.close);
  choices.sort(
    (a, b) =>
      a.priorityConflicts - b.priorityConflicts ||
      a.conflicts - b.conflicts ||
      cost(a.near) - cost(b.near) ||
      cost(a.far) - cost(b.far),
  );
  return choices[0] as ReturnType<typeof fitSide>;
}

// Two linearly interpolated boxes stay clear if they have a separating
// edge in common at both ends of every interval.
function crossesName(boxes: Box[], coast: Box[]) {
  let previous = 15;
  return boxes.some((box, i) => {
    const mark = coast[i] as Box;
    const dx = box.x - mark.x,
      dy = box.y - mark.y;
    const x = (box.wide + mark.wide) / 2,
      y = (box.tall + mark.tall) / 2;
    const clear = (dx >= x ? 1 : 0) | (dx <= -x ? 2 : 0) | (dy >= y ? 4 : 0) | (dy <= -y ? 8 : 0);
    const crosses = !(previous & clear);
    previous = clear;
    return crosses;
  });
}

/** Fit the seen islands once, keeping a side as the coast grows under the type. */
export function islandNames(
  ctx: Pen,
  seen: Island[],
  harbours: Set<number>,
  previous: IslandLayout[] = [],
): IslandLayout[] {
  const prior = new Map(previous.map((layout) => [layout.island, layout]));
  const min = VIEW.zoom.islands;
  const taken = seen.map((island) => ({
    island,
    reach: radius(island, min) / min,
    boxes: zooms.map((zoom) => {
      const span = 2 * radius(island, zoom);
      return { x: island.x * zoom, y: island.y * zoom, wide: span, tall: span };
    }),
  }));
  // Bound a whole run of boxes in world units. Only neighbours inside
  // this square can ever obstruct the name as the view opens up.
  const extent = ({ island, wide, tall }: MeasuredName, gap: number) =>
    (radius(island, min) + Math.max(wide, tall) + gap + LABEL.clearance) / min;
  function neighbours(name: MeasuredName, gap: number) {
    const { island } = name;
    const reach = extent(name, gap);
    return taken
      .filter(
        (other) =>
          Math.max(Math.abs(island.x - other.island.x), Math.abs(island.y - other.island.y)) <=
          reach + other.reach,
      )
      .map((other) => other.boxes);
  }

  ctx.font = lettering(LABEL.island);
  const fresh = taken.filter((t) => !prior.has(t.island));
  const order = seen
    .map((island) => {
      const anchor = harbours.has(island.id) ? LABEL.anchor : 0;
      const width =
        ctx.measureText(island.name).width ?? island.name.length * LABEL.letter * look.text;
      const name = {
        island,
        anchor,
        wide: width + anchor,
        tall: LABEL.island * look.text + LABEL.gap,
      };
      const old = prior.get(island);
      // Reserve old lettering first unless the new coast crosses it at some zoom.
      if (
        old &&
        old.wide === name.wide &&
        old.tall === name.tall &&
        old.anchor === anchor &&
        !fresh.some((mark) => crossesName(old.boxes, mark.boxes))
      )
        return { name, room: -1, old };
      const marks = neighbours(name, LABEL.close);
      // Count openings before placing any names. Break ties by giving
      // the larger island first choice.
      const room = sides.filter((side) => {
        const box = fitAtZoom(name, side, marks, 0);
        return box && gapTo(island, min, box) <= LABEL.close;
      }).length;
      return { name, room, old: undefined };
    })
    .sort((a, b) => a.room - b.room || b.name.island.reach - a.name.island.reach);
  return order.map(({ name, old }) => {
    if (old) {
      taken.push(old);
      return old;
    }
    // If a line takes the box past the search area, check the whole chart.
    let path = choose(name, neighbours(name, LABEL.leader));
    if (Math.max(path.near, path.far) > LABEL.leader)
      path = choose(
        name,
        taken.map((row) => row.boxes),
      );
    const { boxes } = path;
    const reach = extent(name, Math.max(path.near, path.far));
    taken.push({ island: name.island, boxes, reach });
    return { ...name, boxes, reach };
  });
}

/** Interpolate in pixels, then pan. Only the island grows with the zoom. */
export function islandLabel(
  { boxes, island, wide, tall, anchor }: IslandLayout,
  camera: Camera,
): IslandName {
  const { zoom } = camera;
  const end = zooms.findIndex((z) => z > zoom);
  const start = end - 1;
  const a = boxes[start] as Box,
    b = boxes[end] as Box;
  const t = (zoom - (zooms[start] as number)) / ((zooms[end] as number) - (zooms[start] as number));
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const distant = gapTo(island, zoom, { x, y, wide, tall }) > LABEL.close;
  return {
    island,
    wide,
    tall,
    anchor,
    x: x - camera.x * zoom + camera.width / 2,
    y: y - camera.y * zoom + camera.height / 2,
    distant,
  };
}

/** Ink on paper between a distant label and the place it names. */
export function leader(ctx: CanvasRenderingContext2D, at: Vec, box: Box, always = false) {
  const dx = box.x - at.x,
    dy = box.y - at.y;
  const gap = Math.hypot(
    Math.max(0, Math.abs(dx) - box.wide / 2),
    Math.max(0, Math.abs(dy) - box.tall / 2),
  );
  if (!always && gap < LABEL.leader) return;
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  ctx.moveTo(at.x, at.y);
  ctx.lineTo(
    box.x - Math.sign(dx) * Math.min(Math.abs(dx), box.wide / 2),
    box.y - Math.sign(dy) * Math.min(Math.abs(dy), box.tall / 2),
  );
  ctx.stroke();
  ctx.restore();
}

/** The nearest free place beside a mark, widening the search for a long name. */
export function placeLabel(
  mark: Box,
  wide: number,
  tall: number,
  taken: readonly Box[],
  camera?: Camera,
): Box {
  const free = (box: Box) => !taken.some((b) => meets(b, box));
  const inside = (b: Box) =>
    !camera ||
    (b.x >= b.wide / 2 &&
      b.x <= camera.width - b.wide / 2 &&
      b.y >= b.tall / 2 &&
      b.y <= camera.height - b.tall / 2);
  for (let extra = 0; !camera || extra < camera.height; extra += LABEL.slide) {
    const found = beside(
      { ...mark, tall: mark.tall + 2 * extra },
      wide,
      tall,
      (b) => free(b) && inside(b),
    );
    if (found) return found;
  }
  return { x: mark.x, y: mark.y + (mark.tall + tall) / 2, wide, tall };
}
