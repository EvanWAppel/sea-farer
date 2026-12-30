import { ENGRAVING as ART, SERPENT } from "../content/seaOrnaments";
import { DISC, REGIONS } from "../content/tuning";
import { VIEW } from "../content/view";
import { moor } from "../sim/berth";
import { windAt } from "../sim/fields";
import { dist, polar, TAU, type Vec } from "../sim/geometry";
import type { World } from "../sim/world";
import { type Camera, inView } from "./camera";
import { GLOW, INK, look, PAPER, SEA_INK, SERIF } from "./ink";
import { scatter } from "./scatter";

type Kind = keyof typeof ART.radius;
interface Ornament extends Vec {
  kind: Kind;
  radius: number;
}
type Pen = CanvasRenderingContext2D;

/** Keep each plate entirely inside home's cell, including when a neighbouring cell is narrow. */
export function seaOrnaments(world: World): Ornament[] {
  const marks: Ornament[] = [];
  const home = world.islands.find((i) => i.id === world.home && i.seen);
  if (!home) return marks;
  const sea = world.regions.find((r) => r.id === home.region);
  if (!sea) return marks;
  const land = world.islands.filter((i) => i.seen);
  const sites = world.sites.filter((s) => s.known);
  const place = (kind: Kind, at: Vec) => {
    const radius = ART.radius[kind];
    if (
      Math.hypot(at.x, at.y) + radius >= DISC.radius ||
      land.some((i) => dist(i, at) < i.reach + radius + ART.channels) ||
      sites.some((s) => dist(s, at) < radius + ART.roomForSite) ||
      marks.some((m) => dist(m, at) < m.radius + radius + ART.channels)
    )
      return false;
    // A bisector lies halfway to the next centre, measured along that bearing.
    for (const r of world.regions) {
      if (r.id === sea.id) continue;
      const x = r.x - sea.x,
        y = r.y - sea.y;
      if ((at.x - sea.x) * x + (at.y - sea.y) * y + radius * Math.hypot(x, y) > (x * x + y * y) / 2)
        return false;
    }
    marks.push({ ...at, kind, radius });
    return true;
  };

  // Pick a gap near the prevailing wind, independently of where the ship sails afterwards.
  const lee = moor(home, windAt(world.wind, home, 0).to);
  for (const kind of ["serpent", "rose"] as const) {
    const desired = {
      x: lee.x + ART.across[kind],
      y: lee.y - ART.above,
    };
    const radius = home.reach + ART.radius[kind] + ART.channels + 2;
    const ring = Array.from({ length: 32 }, (_, i) => {
      const p = polar((i * TAU) / 32, radius);
      return { x: home.x + p.x, y: home.y + p.y };
    });
    ring.sort((a, b) => dist(a, desired) - dist(b, desired)).some((at) => place(kind, at));
  }
  const steps = Math.floor(REGIONS.waters / ART.gap);
  for (let i = -steps; i <= steps; i++) {
    for (let j = -steps; j <= steps; j++) {
      if (scatter(i, j, 34) < 0.42) continue;
      const shift = (n: number, salt: number) => (n + scatter(i, j, salt) * 0.7) * ART.gap;
      place("wave", { x: sea.x + shift(i, 35), y: sea.y + shift(j, 36) });
    }
  }
  return marks;
}

/** The surveyors' curl of water, and the echo of it behind. */
function wave(ctx: Pen) {
  ctx.stroke(
    new Path2D(
      "M-52 4 C-26 9 -24 -16 -7 -11 C4 -8 -1 5 -8 0 Q-12 -5 -6 -5 M-29 6 Q-7 0 9 5 Q25 6 37 -3 M-13 11 Q26 18 52 0",
    ),
  );
}

/** A divided compass card with a light and a dark half to each point. */
function rose(ctx: Pen) {
  for (const r of [18, 59, 63, 78, 81]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const length = i % 2 ? 54 : i % 4 ? 89 : 106;
    ctx.stroke(new Path2D("M0 -68 V-78 M-6 -72 L-7 -78 M6 -72 L7 -78"));
    ctx.fillStyle = i % 2 ? GLOW : SEA_INK;
    ctx.fill(new Path2D(`M0 -13 V-${length} L8 -22 Z`));
    ctx.stroke(new Path2D(`M0 -13 V-${length} L-8 -22 Z`));
    ctx.rotate(TAU / 16);
  }
  ctx.fillStyle = INK;
  ctx.font = `italic bold ${17 * look.text}px ${SERIF}`;
  ctx.textAlign = "center";
  ctx.fillText(ART.north, 0, -109);
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, TAU);
  ctx.fill();
}

function serpent(ctx: Pen, width: number) {
  const cut = (line: string, colour: string, pen: number, wash?: string) => {
    const path = new Path2D(line);
    if (wash) {
      ctx.fillStyle = wash;
      ctx.fill(path);
    }
    ctx.strokeStyle = colour;
    ctx.lineWidth = width * pen;
    ctx.stroke(path);
  };
  cut(SERPENT.fins, SEA_INK, 0.85, PAPER);
  cut(SERPENT.rays, GLOW, 0.58);
  cut(SERPENT.body, SEA_INK, 1, PAPER);
  cut(SERPENT.tail, SEA_INK, 1, PAPER);
  ctx.fillStyle = INK;
  ctx.fill(new Path2D(SERPENT.shadows));
  cut(SERPENT.ribs, INK, 0.56);
  cut(SERPENT.scales, SEA_INK, 0.6);
  cut(SERPENT.surf, GLOW, 0.72);
}

/** Painted on the cached water, beneath borders, depths, names, boats and weather. */
export function drawSeaOrnaments(ctx: Pen, world: World, camera: Camera): Ornament[] {
  if (camera.zoom < VIEW.zoom.regions) return [];
  const visible = seaOrnaments(world).filter((m) => inView(camera, m, m.radius));
  for (const mark of visible) {
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const width = Math.max(1.05 / camera.zoom, mark.kind === "serpent" ? 2.7 : 1.8);
    ctx.lineWidth = width;
    ctx.strokeStyle = SEA_INK;
    ctx.globalAlpha = ART.ink[mark.kind] * (look.strong ? 0.75 : 1);
    if (mark.kind === "serpent") serpent(ctx, width);
    else if (mark.kind === "rose") rose(ctx);
    else wave(ctx);
    ctx.restore();
  }
  return visible.filter((m) => m.kind !== "wave");
}
