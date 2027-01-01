import { felt, T, TENA, tena } from "../content/seas/tena";
import { TICKS_PER_SECOND } from "../content/tuning";
import { TAU } from "../sim/geometry";
import type { Ship } from "../sim/sailing";
import { type Game, ticksIn } from "../sim/state";
import { type Camera, inView } from "./camera";
import { look } from "./ink";

type Pen = CanvasRenderingContext2D;
export function drawTena(ctx: Pen, g: Game, camera: Camera, time: number) {
  const plate = tena.plate;
  if (!plate || plate === "clay") return;
  const m = g.seas[TENA];
  for (const i of g.world.islands) {
    if (!i.seen || (i.name !== "Dzuun" && i.name !== "Tolgai") || !inView(camera, i, i.reach))
      continue;
    ctx.save();
    ctx.translate(i.x, i.y);
    ctx.lineWidth = 2;
    ctx.strokeStyle = felt.red;
    ctx.fillStyle = felt.cream;
    if (i.name === "Dzuun") {
      const radius = i.reach * felt.track;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      if (!m?.facts.raced) {
        const race = g.claims.problems.find((p) => p.island === i.id && p.step === 1 && !p.claimed);
        const direction = race ? 1 : -1;
        ctx.rotate((direction * TAU * time) / T.lapSeconds);
        ctx.translate(radius, 0);
        ctx.rotate((direction * Math.PI) / 2);
        const horse = new Path2D(plate.motifs[0]);
        ctx.fill(horse);
        ctx.stroke(horse);
      }
    } else {
      ctx.scale(felt.scale, felt.scale);
      const knees = new Path2D(felt.knees);
      ctx.fill(knees);
      ctx.stroke(knees);
      if (m?.answers[i.id] !== undefined) {
        const face = new Path2D(felt.chin);
        ctx.fillStyle = felt.stone;
        ctx.fill(face, "evenodd");
        ctx.stroke(face);
      }
    }
    ctx.restore();
  }
}

// These boats cannot be hailed, attacked or sunk. Keep them out of traffic.
export function drawVisitors(ctx: Pen, g: Game, ship: Ship, camera: Camera) {
  if (g.battle || !inView(camera, ship, felt.approach)) return;
  const m = g.seas[TENA];
  const sons = m?.facts.alongside || m?.facts.sulk;
  const remaining = (ticksIn(T.raidDays) - (g.tick % ticksIn(T.raidDays))) / TICKS_PER_SECOND;
  const raid =
    !ship.anchored &&
    m?.settled == null &&
    g.world.regions[g.region]?.name === TENA &&
    remaining <= T.raidSeconds;
  if (!sons && !raid) return;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.heading);
  ctx.translate(raid && !look.still ? (-felt.approach * remaining) / T.raidSeconds : 0, felt.gap);
  const path = new Path2D(felt.skiff);
  ctx.fillStyle = sons ? felt.boat : felt.red;
  ctx.strokeStyle = felt.cream;
  ctx.lineWidth = 2;
  ctx.fill(path);
  ctx.stroke(path);
  ctx.restore();
}
