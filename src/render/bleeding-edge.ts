import { EDGE, MARKET } from "../content/seas/bleeding-edge";
import { DISC } from "../content/tuning";
import { VIEW } from "../content/view";
import { TAU } from "../sim/geometry";
import { passing } from "../sim/seas/edge-water";
import { inView } from "./camera";
import type { ChartArt, Scene } from "./chart";
import { scatter } from "./scatter";

/** A dark plate under the chart, lit tubes above the night, all below the lettering. */
export function drawMarket(
  ctx: CanvasRenderingContext2D,
  art: ChartArt,
  { game, camera }: Scene,
  time: number,
) {
  const plate = art.plates.find((p) => p.sea.name === MARKET);
  if (!plate || !inView(camera, plate.sea, plate.radius)) return;
  const a = EDGE.art,
    px = 1 / camera.zoom;
  ctx.save();
  ctx.clip(plate.path);
  ctx.beginPath();
  ctx.arc(0, 0, DISC.radius, 0, TAU);
  ctx.clip();
  if (game.seas[MARKET]?.facts.rail) {
    ctx.beginPath();
    ctx.arc(0, 0, DISC.radius - EDGE.railInset, 0, TAU);
    ctx.strokeStyle = a.metal;
    ctx.lineWidth = a.tubeWidth * px;
    ctx.stroke();
  }
  if (camera.zoom >= VIEW.zoom.islands) {
    ctx.save();
    ctx.translate(camera.x - (camera.width * px) / 2, camera.y - (camera.height * px) / 2);
    ctx.scale(px, px);
    ctx.strokeStyle = a.rain;
    ctx.globalAlpha = 0.32;
    ctx.beginPath();
    for (let i = 0; i < (camera.width * camera.height) / (a.shower * a.shower); i++) {
      const x = scatter(i, 1, 17) * camera.width;
      const y =
        ((scatter(i, 2, 17) * camera.height + time * a.fall) % (camera.height + a.drop)) - a.drop;
      ctx.moveTo(x, y);
      ctx.lineTo(x - a.angle, y + a.drop);
    }
    ctx.stroke();
    ctx.restore();
    for (const { island, coast } of art.islands) {
      if (
        !island.seen ||
        island.region !== plate.sea.id ||
        !inView(camera, island, island.reach + a.reflection)
      )
        continue;
      ctx.save();
      ctx.shadowBlur = a.glow;
      ctx.shadowColor = a.pink;
      ctx.strokeStyle = a.pink;
      ctx.lineWidth = a.tubeWidth * px * 2;
      ctx.stroke(coast);
      ctx.shadowColor = a.tube;
      ctx.strokeStyle = a.tube;
      ctx.lineWidth = a.tubeWidth * px;
      ctx.stroke(coast);
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      for (const [n, r] of island.coast.entries()) {
        const angle = (n * TAU) / island.coast.length;
        if (Math.sin(angle) <= 0) continue;
        const x = island.x + r * Math.cos(angle),
          y = island.y + r * Math.sin(angle);
        const offset = (time * a.drop + scatter(n, 3, island.id) * a.reflection) % a.reflection;
        ctx.moveTo(x, y + offset);
        ctx.lineTo(x, y + offset + a.angle);
      }
      ctx.stroke();
      ctx.restore();
    }
    const boat = passing(game);
    if (boat) {
      ctx.translate(boat.x, boat.y);
      ctx.rotate(boat.heading);
      const w = a.hull;
      ctx.fillStyle = boat.kind === "joy" ? a.pink : a.tube;
      ctx.strokeStyle = a.metal;
      ctx.lineWidth = px;
      ctx.beginPath();
      ctx.moveTo(-w / 2, -w);
      ctx.lineTo(w / 2, -w);
      ctx.lineTo(w / 2, w / 2);
      ctx.lineTo(0, w);
      ctx.lineTo(-w / 2, w / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}
