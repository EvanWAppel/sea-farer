import { CURFEW, rules as r, SEA } from "../content/seas/over-my-dead-body-words";
import { VIEW } from "../content/view";
import { dist, TAU } from "../sim/geometry";
import { hazards, weather } from "../sim/seas/join";
import type { Game } from "../sim/state";
import { type Camera, inView } from "./camera";
import type { ChartArt } from "./chart";
import { lamplight } from "./small-hours";

type Pen = CanvasRenderingContext2D;
// Set the washes over the vessels too, before names, gauges and flags.
export function drawJoin(ctx: Pen, art: ChartArt, g: Game, cam: Camera) {
  const plate = art.plates.find((p) => p.sea.name === SEA);
  const light = weather(g);
  const px = 1 / cam.zoom;
  if (plate && inView(cam, plate.sea, plate.radius)) {
    const x = plate.sea.x + r.offset,
      y = plate.sea.y,
      d = plate.radius + r.offset;
    ctx.save();
    ctx.clip(plate.path);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - d, y - d, d, d * 2);
    ctx.clip();
    ctx.globalCompositeOperation = "saturation";
    ctx.fillStyle = r.ink;
    ctx.fillRect(x - d, y - d, d, d * 2);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = r.dark;
    ctx.fillStyle = lamplight(ctx, g, r.ink, g.ship.gear.includes("bigLamp") ? r.lamp : r.vision);
    ctx.fillRect(x - d, y - d, d, d * 2);
    ctx.strokeStyle = r.paper;
    ctx.lineWidth = px;
    ctx.globalAlpha = 0.12;
    const width = cam.width * px,
      height = cam.height * px;
    const stride = r.hatch * px;
    ctx.beginPath();
    for (
      let i = Math.floor((cam.x - width - height) / stride) * stride;
      i < cam.x + width + height;
      i += stride
    ) {
      ctx.moveTo(i, cam.y - height);
      ctx.lineTo(i + height, cam.y + height);
      ctx.moveTo(i, cam.y - height);
      ctx.lineTo(i - height, cam.y + height);
    }
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = r.gold;
    ctx.globalAlpha = 0.32;
    ctx.fillRect(x, y - d, d, d * 2);
    ctx.globalAlpha = 1;
    ctx.fillStyle = r.blue;
    ctx.fillRect(x, y - d, 3 * px, d * 2);
    ctx.fillStyle = r.paper;
    ctx.fillRect(x - px, y - d, 2 * px, d * 2);
    ctx.strokeStyle = r.red;
    ctx.lineWidth = 2 * px;
    ctx.beginPath();
    ctx.moveTo(x + 4 * px, y - d);
    ctx.lineTo(x + 4 * px, y + d);
    ctx.stroke();
    if (cam.zoom >= VIEW.zoom.islands) {
      for (const i of g.world.islands) {
        if (i.region !== plate.sea.id || !i.seen || !inView(cam, i, i.reach)) continue;
        ctx.save();
        ctx.translate(i.x, i.y);
        ctx.scale(px, px);
        ctx.lineWidth = 2;
        if (i.name === CURFEW) {
          ctx.fillStyle = r.ink;
          ctx.strokeStyle = r.paper;
          const castle = new Path2D(
            "M-46 24L-25 2V-22L-18 -42L-11 -22V-10H8V-27L16 -52L24 -27V3L41 24Z",
          );
          ctx.fill(castle);
          ctx.stroke(castle);
          ctx.fillStyle = r.gold;
          ctx.fillRect(14, -24, 5, 10);
        } else {
          ctx.fillStyle = r.gold;
          ctx.strokeStyle = r.red;
          const tomb = new Path2D("M-52 20L-42 -25H42L52 20ZM-46 -25V-34H46V-25Z");
          ctx.fill(tomb);
          ctx.stroke(tomb);
          // A monster, a barrel and the door out.
          ctx.strokeStyle = r.blue;
          ctx.stroke(
            new Path2D(
              "M-37 10L-30 -4L-33 -15L-23 -9L-16 -15L-18 3L-29 10ZM-9 -12Q-14 1 -9 12H8Q13 1 8 -12ZM-10 -6H9M-10 5H9M18 13V-14H34V12M34 -14L43 -8V17L34 12",
            ),
          );
        }
        ctx.restore();
      }
      const danger = hazards(g);
      if (danger) {
        const { bats, bar } = danger;
        if (bats) {
          ctx.save();
          ctx.translate(bats.x, bats.y);
          ctx.fillStyle = r.ink;
          ctx.strokeStyle = r.paper;
          const bat = new Path2D(
            "M-52 -20Q-22 -25 0 0Q22 -25 52 -20L38 10Q26 0 0 25Q-26 0 -38 10Z",
          );
          ctx.fill(bat);
          ctx.stroke(bat);
          ctx.restore();
        }
        if (dist(bar, g.ship) <= r.watch) {
          ctx.fillStyle = r.gold;
          ctx.strokeStyle = r.red;
          ctx.beginPath();
          ctx.arc(bar.x, bar.y, r.sand, 0, TAU);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(bar.x, bar.y, r.sand * 0.65, 0, Math.PI);
          ctx.stroke();
        }
      }
    }
    if (Number(g.seas[SEA]?.facts.blind) > g.tick) {
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = r.paper;
      ctx.fill(plate.path);
    }
    ctx.restore();
  }
  if (light) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = light === "midnight" ? r.ink : r.gold;
    ctx.beginPath();
    ctx.arc(g.ship.x, g.ship.y, r.vision, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}
