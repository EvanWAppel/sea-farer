import { rules as r, SEA, words as w } from "../content/seas/not-amused-words";
import { LABEL, VIEW } from "../content/view";
import { shorePoint, watersOf } from "../sim/depths";
import { TAU, type Vec } from "../sim/geometry";
import { hearses } from "../sim/seas/not-amused";
import type { Game } from "../sim/state";
import { inView } from "./camera";
import type { ChartArt, Scene } from "./chart";
import { lettering, look } from "./ink";

type Pen = CanvasRenderingContext2D;

export function mourningName(
  ctx: Pen,
  g: Game,
  text: string,
  x: number,
  y: number,
  region: number,
) {
  if (g.world.regions[region]?.name !== SEA) return false;
  ctx.save();
  ctx.font = lettering(text === SEA ? LABEL.size : LABEL.island, "bold", r.copperplate);
  ctx.lineWidth = 4;
  ctx.strokeStyle = r.paper;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = r.ink;
  ctx.fillText(text, x, y);
  ctx.restore();
  return true;
}

function envelope(ctx: Pen, i: Vec, unit: number) {
  ctx.save();
  ctx.translate(i.x, i.y);
  ctx.scale(unit, unit);
  const half = r.envelope / 2;
  ctx.fillStyle = r.paper;
  ctx.fillRect(-half, -half / 2, r.envelope, half);
  ctx.strokeStyle = r.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(-half, -half / 2, r.envelope, half);
  ctx.beginPath();
  ctx.moveTo(-half, -half / 2);
  ctx.lineTo(0, half / 6);
  ctx.lineTo(half, -half / 2);
  ctx.stroke();
  ctx.fillStyle = r.wax;
  ctx.beginPath();
  ctx.arc(0, half / 6, r.seal, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function drawMourning(ctx: Pen, art: ChartArt, { game: g, camera }: Scene) {
  const plate = art.plates.find((p) => p.sea.name === SEA);
  if (!plate || !inView(camera, plate.sea, plate.radius)) return;
  const { sea, path } = plate;
  const px = 1 / camera.zoom,
    unit = px * look.text;
  ctx.save();
  ctx.clip(path);
  ctx.strokeStyle = r.ink;
  ctx.lineWidth = r.edge * px;
  ctx.stroke(path);
  if (camera.zoom >= VIEW.zoom.islands) {
    ctx.textAlign = "center";
    ctx.font = lettering(LABEL.island * px, "bold", r.copperplate);
    function label(p: Vec, text: string) {
      ctx.lineWidth = 4 * unit;
      ctx.strokeStyle = r.paper;
      ctx.strokeText(text, p.x, p.y);
      ctx.fillStyle = r.ink;
      ctx.fillText(text, p.x, p.y);
    }
    for (const i of g.world.islands) {
      if (i.region !== sea.id || !inView(camera, i, r.fog)) continue;
      if (i.name === "Crape") {
        const mist = ctx.createRadialGradient(i.x, i.y, i.reach, i.x, i.y, r.fog);
        mist.addColorStop(0, "#090808b0");
        mist.addColorStop(1, "#09080800");
        ctx.fillStyle = mist;
        ctx.beginPath();
        ctx.arc(i.x, i.y, r.fog, 0, TAU);
        ctx.fill();
        if (i.seen && camera.zoom >= VIEW.zoom.regions) label({ x: i.x, y: i.y + i.reach }, w.fog);
      }
      if (!i.seen) envelope(ctx, i, unit);
    }
    for (const [n, p] of hearses(g, sea).entries()) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.y - sea.y, p.x - sea.x) + Math.PI / 2);
      ctx.scale(Math.max(1, px), Math.max(1, px));
      ctx.fillStyle = r.ink;
      ctx.strokeStyle = r.paper;
      ctx.lineWidth = 2;
      const hull = new Path2D("M-25-10H10Q20-9 28 0Q20 9 10 10H-25Z");
      ctx.fill(hull);
      ctx.stroke(hull);
      ctx.strokeRect(-15, -5, 26, 10);
      ctx.restore();
      if (n === 0 && camera.zoom >= VIEW.zoom.regions)
        label({ x: p.x, y: p.y + 28 * unit }, w.hearse);
    }
    const shelf = watersOf(g.world).shelves[sea.id];
    if (shelf && g.claims.things.includes(w.pip)) {
      const marker = shorePoint(shelf, Math.atan2(g.ship.y - sea.y, g.ship.x - sea.x));
      ctx.fillStyle = r.ink;
      ctx.beginPath();
      ctx.arc(marker.x, marker.y, r.seal * px, 0, TAU);
      ctx.fill();
      label({ x: marker.x, y: marker.y - 12 * unit }, w.buoy);
    }
  }
  ctx.restore();
}
