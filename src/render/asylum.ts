import { A, paint as P } from "../content/seas/asylum";
import { SEA, W } from "../content/seas/asylum-words";
import { TAU, type Vec } from "../sim/geometry";
import { facts, wreck } from "../sim/seas/asylum";
import { fog, launchAt } from "../sim/seas/asylum-water";
import { inView } from "./camera";
import type { Scene } from "./chart";
import { lettering, look } from "./ink";
import { scatter } from "./scatter";

export function drawAsylum(ctx: CanvasRenderingContext2D, { game: g, camera }: Scene) {
  const sea = g.world.regions.find((r) => r.name === SEA);
  if (!sea) return;
  const f = facts(g),
    px = 1 / camera.zoom,
    unit = px * look.text;
  const detail = camera.zoom >= 0.22;
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = lettering(14 * px, "bold", "sans-serif");
  function caption(at: Vec, label: string, y: number) {
    ctx.strokeStyle = P.paper;
    ctx.lineWidth = 4 * unit;
    ctx.strokeText(label, at.x, at.y + y);
    ctx.fillStyle = P.ink;
    ctx.fillText(label, at.x, at.y + y);
  }
  const mist = fog(g);
  if (mist && inView(camera, mist, A.fogRadius)) {
    const gradient = ctx.createRadialGradient(mist.x, mist.y, 0, mist.x, mist.y, A.fogRadius);
    gradient.addColorStop(0, P.fog);
    gradient.addColorStop(0.8, `${P.fog}b0`);
    gradient.addColorStop(1, `${P.fog}00`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(mist.x, mist.y, A.fogRadius, 0, TAU);
    ctx.fill();
    if (detail) caption(mist, W.fog, -A.fogRadius / 2);
  }
  if (detail) {
    for (const i of g.world.islands) {
      if (i.region !== sea.id || !inView(camera, i, i.reach)) continue;
      ctx.save();
      ctx.translate(i.x, i.y);
      if (g.holdings.some((h) => h.island === i.id)) {
        const radius = i.reach * 0.78;
        ctx.lineCap = "round";
        ctx.lineWidth = radius * 0.11;
        ctx.rotate(scatter(i.id, 1, 7) * TAU);
        ctx.globalAlpha = 0.76;
        for (let n = -10; n <= 10; n++) {
          const y = (n * radius) / 11;
          const x = Math.sqrt(radius * radius - y * y);
          ctx.beginPath();
          ctx.strokeStyle = P.crayons[Math.abs(i.id + n) % P.crayons.length] ?? P.ink;
          ctx.moveTo(-x, y);
          ctx.lineTo(x, y + radius * (scatter(i.id, n, 5) - 0.5) * 0.3);
          ctx.stroke();
        }
      } else if (!f?.[`visit:${i.id}`]) {
        ctx.fillStyle = P.paper;
        ctx.strokeStyle = P.seam;
        ctx.lineWidth = 3 * px;
        ctx.fillRect(-35 * unit, -28 * unit, 70 * unit, 56 * unit);
        ctx.strokeRect(-35 * unit, -28 * unit, 70 * unit, 56 * unit);
        ctx.fillStyle = P.ink;
        ctx.fillRect(-18 * unit, -13 * unit, 36 * unit, 6 * unit);
        for (const x of [-28, 28])
          for (const y of [-21, 21]) {
            ctx.beginPath();
            ctx.arc(x * unit, y * unit, 2 * unit, 0, TAU);
            ctx.fill();
          }
      }
      ctx.restore();
    }
    const at = wreck(g);
    if (at && inView(camera, at, A.reach)) {
      ctx.strokeStyle = P.ink;
      ctx.lineWidth = 3 * px;
      ctx.beginPath();
      for (const sign of [-1, 1]) {
        ctx.moveTo(at.x - 10 * unit, at.y - sign * 10 * unit);
        ctx.lineTo(at.x + 10 * unit, at.y + sign * 10 * unit);
      }
      ctx.stroke();
      caption(at, W.wreck, -20 * unit);
    }
    const launch = launchAt(g);
    if (launch && !f?.away) {
      ctx.fillStyle = P.ink;
      ctx.fillRect(launch.x - 12 * px, launch.y, 24 * px, 8 * px);
      ctx.fillStyle = P.light;
      ctx.beginPath();
      ctx.arc(launch.x, launch.y, 5 * px, 0, TAU);
      ctx.fill();
      caption(launch, W.round, -14 * unit);
    }
    if (f?.running) {
      const count = Number(f.ships);
      ctx.fillStyle = P.paper;
      ctx.strokeStyle = P.seam;
      ctx.lineWidth = px;
      for (let n = 0; n < count; n++) {
        const angle = (n * TAU) / count,
          r = px * (155 + 22 * (n % 2));
        const x = g.ship.x + r * Math.cos(angle),
          y = g.ship.y + r * Math.sin(angle);
        ctx.beginPath();
        ctx.ellipse(x, y, 10 * px, 5 * px, angle, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      caption(g.ship, W.fleet(count, Number(f.blankets ?? 0)), -90 * unit);
    }
  }
  ctx.restore();
}
