import { breath, HILT, print as ink, offence, shop } from "../content/seas/up-to-the-hilt";
import { VIEW } from "../content/view";
import type { Game } from "../sim/state";
import { coastRadius, type Island } from "../sim/world";
import { type Camera, inView } from "./camera";

type Pen = CanvasRenderingContext2D;
function block(ctx: Pen, land: Island) {
  ctx.lineJoin = "round";
  ctx.strokeStyle = ink.ink;
  ctx.fillStyle = ink.land;
  ctx.lineWidth = 2;
  const cut = (path: string, solid = false) => {
    const p = new Path2D(path);
    ctx.fillStyle = solid ? ink.ink : ink.land;
    ctx.fill(p);
    ctx.stroke(p);
  };
  if (land.name === breath.island) {
    for (const x of [-32, -23, -13, 2, 18, 29]) {
      ctx.save();
      ctx.translate(x, 0);
      ctx.rotate(x / 210);
      cut("M-2 24V-30H2V24Z M-4 8H4M-4 -10H4");
      cut("M0 -10Q4 -25 14 -24Z M0 7Q-12 3 -14 -8Z", true);
      ctx.restore();
    }
  } else if (land.name === shop.island) {
    cut("M-36 20V-18H11V20Z M-29 20V-9H4V20Z M-13 20V-9");
    cut("M-42 -16L-30 -27H6L18 -16Z", true);
    cut("M6 21V2H36V21Z M11 21V8H17V21M21 8H31V14H21Z");
    cut("M0 3L9 -6H31L42 3Z", true);
  } else {
    for (const y of [20, 3, -14]) {
      const width = 25 + (y - 20) / 3;
      ctx.save();
      ctx.translate(0, y);
      ctx.scale(width / 25, 1);
      cut("M-25 0V-15H25V0Z M-15 -4V-9H-8V-4Z M8 -4V-9H15V-4Z");
      cut("M-34 -17Q-23 -12 -12 -22H12Q23 -12 34 -17L27 -12H-27Z", true);
      ctx.restore();
    }
    if (land.name === offence.island)
      cut("M-34 20V-26L-47 -20L-34 -14M34 20V-26L47 -20L34 -14", true);
    else cut("M-19 -11H19V-2H-19Z", true);
  }
}
export function drawHilt(ctx: Pen, g: Game, cam: Camera) {
  const sea = g.world.regions.find((r) => r.name === HILT);
  if (!sea || cam.zoom < VIEW.zoom.islands) return;
  const px = 1 / cam.zoom;
  for (const island of g.world.islands) {
    if (island.region !== sea.id || !island.seen || !inView(cam, island, island.reach)) continue;
    ctx.save();
    ctx.translate(island.x, island.y);
    const scale = Math.min(...island.coast) / 80;
    ctx.save();
    ctx.scale(scale, scale);
    block(ctx, island);
    ctx.restore();
    // A sentry on the jetty, one hand on his scabbard.
    ctx.save();
    ctx.translate(0, coastRadius(island, Math.PI / 2));
    ctx.scale(scale, scale);
    ctx.fillStyle = ink.ink;
    ctx.fill(
      new Path2D(
        "M-7 -13H7L1 -18Z M-3 -12H3V-8H-3Z M-3 -7H3L6 5H-6Z M-6 -3L12 0V2L-6 -1Z M-9 6H9V9H-9Z",
      ),
    );
    ctx.restore();
    if (g.holdings.some((h) => h.island === island.id)) {
      const unit = ink.stamp * px;
      ctx.translate(island.reach / 2, -island.reach / 2);
      ctx.scale(unit, unit);
      ctx.fillStyle = ink.seal;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.strokeStyle = ink.land;
      ctx.lineWidth = 0.14;
      ctx.stroke(new Path2D("M-.75 -.75H.75V.75H-.75Z M-.45 -.3H.45 M0 -.5V.5 M-.45 .13H.45"));
    }
    ctx.restore();
  }
  const f = g.seas[HILT]?.facts;
  if (!f?.blocked || g.region !== sea.id) return;
  ctx.save();
  ctx.translate(g.ship.x, g.ship.y);
  ctx.rotate(g.ship.heading);
  ctx.scale(px, px);
  ctx.strokeStyle = ink.ink;
  ctx.fillStyle = ink.land;
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(1, side);
    ctx.translate(65, 32);
    const boat = new Path2D("M0 -27Q-21 -4 -9 23H9Q21 -4 0 -27Z M-7 3H7 M-7 12H7 M0 -11V-3");
    ctx.fill(boat);
    ctx.stroke(boat);
    ctx.restore();
  }
  ctx.restore();
}
