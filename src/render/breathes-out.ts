import { OPPOSITE as SEA } from "../content/names";
import { labels as l, rules as r } from "../content/seas/breathes-out";
import { locals } from "../content/seas/breathes-out-words";
import { TICKS_PER_SECOND as hz } from "../content/tuning";
import { VIEW } from "../content/view";
import { dist, polar, TAU, wrap } from "../sim/geometry";
import { beacon, mouth, patrol, rocks } from "../sim/seas/breathes-out-water";
import { graffiti } from "../sim/seas/free-frunkle";
import type { Game } from "../sim/state";
import type { Camera } from "./camera";
import type { ChartArt } from "./chart";
import { lettering, look } from "./ink";

/** On top of the paper and the weather, under the signs, the ships and the type. */
export function drawBeam(
  ctx: CanvasRenderingContext2D,
  art: ChartArt,
  g: Game,
  cam: Camera,
  time: number,
) {
  const sea = g.world.regions.find((s) => s.name === SEA);
  const cell = sea && art.regions[sea.id];
  if (!sea || !cell?.length || !g.world.islands.some((i) => i.name === locals[0].island)) return;
  const px = 1 / cam.zoom;
  if (
    cell.every((p) => p.y > cam.y + (cam.height * px) / 2) ||
    cell.every((p) => p.x > cam.x + (cam.width * px) / 2) ||
    cell.every((p) => p.x < cam.x - (cam.width * px) / 2)
  )
    return;
  const source = beacon(g);
  if (!source) return;
  const m = g.seas[SEA],
    f = m?.facts;
  const word = f?.end === "word",
    cork = f?.end === "cork";
  const start = Number(f?.start ?? 0) / hz;
  const period = TAU / r.beam;
  const angle = look.still ? 0 : (time - start) * period;
  const centre = mouth(g);
  const radius = g.ship.gear.includes("bigLamp") ? r.lamp : r.near;
  const length = Math.max(...cell.map((p) => dist(p, source)));
  const jump =
    !look.still && cork && m?.pressed
      ? Math.max(0, 1 - ((time - Number(f?.boo) / hz) % r.hic)) * px * r.letter
      : 0;
  ctx.save();
  ctx.beginPath();
  for (const p of cell) ctx.lineTo(p.x, p.y);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = "#000000";
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = px;
  const close = cam.zoom >= VIEW.zoom.islands;
  if (word) {
    ctx.strokeStyle = "#eef5ff";
    for (let n = 1; n <= r.stars; n++) {
      const x = sea.x + Math.cos(n * n) * r.far * 2,
        y = sea.y + Math.sin(n * 7) * r.far * 2;
      ctx.beginPath();
      ctx.moveTo(x - 2 * px, y);
      ctx.lineTo(x + 2 * px, y);
      ctx.moveTo(x, y - 3 * px);
      ctx.lineTo(x, y + 3 * px);
      ctx.stroke();
    }
  }
  const cone = ctx.createRadialGradient(source.x, source.y, 0, source.x, source.y, length);
  cone.addColorStop(0, "#fffef195");
  cone.addColorStop(1, "#fffef111");
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(source.x, source.y);
  ctx.arc(source.x, source.y, length, angle - r.halfWidth, angle + r.halfWidth);
  ctx.fill();
  if (g.region === sea.id) {
    const glow = ctx.createRadialGradient(g.ship.x, g.ship.y, 0, g.ship.x, g.ship.y, radius);
    glow.addColorStop(0, "#fffefa66");
    glow.addColorStop(1, "#fffefa00");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(g.ship.x, g.ship.y, radius, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = "#ffffff";
  for (const { island: i, coast } of art.islands) {
    if (i.region !== sea.id) continue;
    const bearing = Math.atan2(i.y - source.y, i.x - source.x);
    const lit = Math.max(0, 1 - Math.abs(wrap(angle - bearing)) / r.halfWidth);
    const visited = i.seen || word || look.still || angle >= (bearing + TAU) % TAU;
    const nearby = g.region === sea.id && dist(g.ship, i) < radius + i.reach;
    ctx.globalAlpha = nearby ? 1 : Math.max(lit, visited ? 0.48 : 0);
    ctx.lineWidth = px * 1.6;
    ctx.stroke(coast);
    ctx.lineWidth = px;
    ctx.save();
    ctx.translate(px * 2, -px);
    ctx.stroke(coast);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (!close) {
    ctx.restore();
    return;
  }
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = lettering(r.letter * px, "normal");
  for (const p of rocks(sea)) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.beginPath();
    ctx.moveTo(-r.shoal, 0);
    ctx.lineTo(-r.shoal / 2, -r.shoal / 2);
    ctx.lineTo(0, 0);
    ctx.lineTo(r.shoal, -r.shoal);
    ctx.lineTo(r.shoal, r.shoal);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 3 * px, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  const watch = patrol(g, sea);
  if (watch) {
    ctx.save();
    ctx.translate(watch.x, watch.y);
    ctx.scale(px, px);
    ctx.stroke(new Path2D("M-16 0h32l-8 6h-18ZM0 0v-23l10 19H0"));
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, r.mouth, 0, TAU);
  ctx.stroke();
  ctx.fillText(l.mouth, centre.x, centre.y + (r.mouth + 2 * r.letter * px * look.text));
  if (!word && !cork && !f?.beaten) {
    for (let n = 1; n <= 5; n++) {
      const y = centre.y + r.mouth * n;
      ctx.beginPath();
      ctx.moveTo(centre.x - r.mouth / 2, y);
      ctx.lineTo(centre.x, y + r.mouth / 4);
      ctx.lineTo(centre.x + r.mouth / 2, y);
      ctx.stroke();
    }
  }
  ctx.save();
  ctx.translate(source.x, source.y - jump);
  ctx.scale(px, px);
  if (cork) ctx.globalAlpha = 0.55;
  if (f?.tow) ctx.translate(-26, 0);
  ctx.stroke(new Path2D("M-10 0l5-30H5l5 30ZM-7-30v-10H7v10ZM-10-40l10-6 10 6ZM-7-12l13-8"));
  ctx.fillRect(-3, -38, 6, 6);
  if (!m?.arrived && g.ship.anchored) {
    ctx.stroke(new Path2D("M9-26v-15l8-7M5-26l4-10 5 10ZM7-44a2 2 0 1 1 4 0a2 2 0 1 1-4 0"));
  }
  ctx.restore();
  if (m?.arrived) {
    const offset = polar(angle, Math.max(r.projection, r.letter * look.text * px * 5));
    for (const [n, line] of graffiti(g, l.beam).entries())
      ctx.fillText(line, source.x + offset.x, source.y + offset.y + n * r.letter * look.text * px);
  }
  ctx.restore();
}
