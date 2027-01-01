import { shores } from "../content/seas/finders-keepers";
import { metal as M, PORT, SALE, SEA, W } from "../content/seas/finders-words";
import { VIEW } from "../content/view";
import { purchasePrice } from "../sim/claiming";
import { TAU, type Vec } from "../sim/geometry";
import { air, shelter } from "../sim/seas/finders-flight";
import { account } from "../sim/seas/finders-water";
import { graffiti } from "../sim/seas/free-frunkle";
import { type Game, secondsOf } from "../sim/state";
import type { Camera } from "./camera";
import { inView } from "./camera";
import type { ChartArt } from "./chart";
import { lettering, look } from "./ink";
import { scatter } from "./scatter";

type Pen = CanvasRenderingContext2D;

// Keep the coast itself off the static land layer. Its centre and the sites move together.
export function drawCompany(ctx: Pen, art: ChartArt, g: Game, cam: Camera) {
  const plate = art.plates.find((p) => p.sea.name === SEA);
  const flying = air(g);
  if (!plate || (!flying && !inView(cam, plate.sea, plate.radius))) return;
  const px = 1 / cam.zoom,
    unit = px * look.text;
  const m = g.seas[SEA],
    f = m?.facts;
  const time = look.still ? 0 : secondsOf(g);
  ctx.save();
  ctx.font = lettering(M.size * px, "bold", "monospace");
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  function ticket(at: Vec, text: string, offset: number) {
    const y = at.y + offset * unit,
      h = M.ticket * unit;
    const w = ctx.measureText(text).width + h;
    ctx.lineWidth = px;
    ctx.strokeStyle = M.iron;
    ctx.fillStyle = M.paper;
    ctx.beginPath();
    ctx.moveTo(at.x, at.y);
    ctx.lineTo(at.x - w / 2, y);
    ctx.stroke();
    ctx.fillRect(at.x - w / 2, y - h / 2, w, h);
    ctx.strokeRect(at.x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = M.iron;
    ctx.fillText(text, at.x, y);
  }
  if (flying) {
    const safe = shelter(g, flying);
    if (safe) ticket(safe, W.shelter, -M.lift);
    ticket(flying, `${W.gyro} · ${f?.fuel}`, M.lift);
  }
  if (g.claims.things.includes(M.shade)) {
    const { x, y } = g.ship;
    const r = M.size * unit;
    ctx.fillStyle = M.iron;
    ctx.globalAlpha = M.wave;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = M.paper;
    ctx.beginPath();
    ctx.arc(x, y - M.lift * unit, r, 0, TAU);
    ctx.fill();
    ticket(g.ship, M.shade, -M.lift);
  }
  ctx.clip(plate.path);
  const detail = cam.zoom >= VIEW.zoom.islands;
  if (detail && (f?.raid || f?.phase === "escort" || f?.tow)) {
    const ship = g.ship;
    const x = ship.x + unit * (M.approach + Math.sin(time) * M.rock),
      y = ship.y + unit * M.lift;
    ctx.fillStyle = M.hull;
    ctx.strokeStyle = M.iron;
    ctx.lineWidth = px;
    if (f.tow) {
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(unit, unit);
    ctx.lineWidth = M.weld / 2;
    ctx.beginPath();
    ctx.moveTo(-M.hullLength / 2, 0);
    for (let n = 0; n < M.spikes; n++) {
      const dx = M.hullLength / M.spikes;
      const edge = -M.hullLength / 2 + n * dx;
      ctx.lineTo(edge + dx / 2, f.tow ? 0 : -M.size);
      ctx.lineTo(edge + dx, 0);
    }
    ctx.lineTo(M.lift / 2, M.size);
    ctx.lineTo(-M.lift / 2, M.size);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    if (!f.tow) {
      const { name, value, cost } = account(g);
      ticket({ x, y }, name, -M.lift);
      ticket({ x, y }, W.balance(value - cost), M.lift);
    }
  }
  for (const i of g.world.islands) {
    if (i.region !== plate.sea.id || !inView(cam, i, i.reach)) continue;
    const port = i.name === PORT;
    if (port) {
      ctx.fillStyle = M.hull;
      ctx.strokeStyle = M.rust;
      ctx.lineWidth = M.weld * px;
      ctx.beginPath();
      for (const [n, r] of i.coast.entries()) {
        const angle = (n * TAU) / i.coast.length;
        ctx.lineTo(i.x + r * Math.cos(angle), i.y + r * Math.sin(angle));
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    if (!detail) continue;
    const lot = shores.findIndex(([place]) => place === i.name);
    const moved = m?.pressed ? (port ? M.cook : shores[lot]?.[4]) : undefined;
    const ticketed = !f?.[`visited:${i.id}`];
    if (port || ticketed || i.name === SALE) {
      const title = port ? PORT : i.name === SALE ? W.frunkle : M.lot(lot + 1);
      const lines = i.name === SALE ? graffiti(g, title) : [title];
      for (const [n, line] of lines.entries())
        ticket(i, line, -M.lift - (lines.length - 1 - n) * M.ticket);
    }
    if (moved) ticket(i, moved, M.lift);
    else if (ticketed && !port) ticket(i, M.price(purchasePrice(g, i.id)), M.lift);
  }
  if (detail) {
    const rain = f?.end === "found";
    ctx.globalAlpha = M.wave;
    ctx.strokeStyle = rain ? M.iron : M.paper;
    ctx.lineWidth = px;
    ctx.beginPath();
    for (let n = 0; n < M.flecks; n++) {
      const x = cam.x + (scatter(n, 1, 4) - 0.5) * cam.width * px;
      const y = cam.y + (((scatter(n, 2, 5) + time * M.drift) % 1) - 0.5) * cam.height * px;
      ctx.moveTo(x, y);
      if (rain) ctx.lineTo(x - M.shift * px, y + M.ticket * px);
      else
        ctx.quadraticCurveTo(
          x + M.ticket * px,
          y + Math.sin(time + n) * M.shift * px,
          x + M.lift * px,
          y,
        );
    }
    ctx.stroke();
  }
  ctx.restore();
}
export function receipts(ctx: Pen, front: Vec & { reach: number }, time: number, px: number) {
  ctx.save();
  ctx.fillStyle = M.paper;
  ctx.strokeStyle = M.rust;
  ctx.lineWidth = px;
  for (let n = 0; n < M.flecks; n++) {
    const a = n * TAU * Math.SQRT2 + (look.still ? 0 : time * M.drift);
    const r = front.reach * scatter(n, 1, 3);
    const x = front.x + Math.cos(a) * r,
      y = front.y + Math.sin(a) * r;
    ctx.fillRect(x, y, M.size * px, M.shift * px);
    ctx.strokeRect(x, y, M.size * px, M.shift * px);
  }
  ctx.restore();
}
