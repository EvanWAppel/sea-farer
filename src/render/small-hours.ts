import { chart as C, sea } from "../content/seas/small-hours-words";
import { DISC } from "../content/tuning";
import { VIEW } from "../content/view";
import { dist, TAU } from "../sim/geometry";
import { dark, rocks } from "../sim/seas/small-hours";
import { type Game, secondsOf } from "../sim/state";
import { type Camera, inView } from "./camera";
import type { ChartArt } from "./chart";
import { look, SERIF } from "./ink";
import { scatter } from "./scatter";

type Pen = CanvasRenderingContext2D;
export function lamplight(ctx: Pen, game: Game, ink: string, range: number) {
  const { x, y } = game.ship;
  const gradient = ctx.createRadialGradient(x, y, range / 2, x, y, range);
  gradient.addColorStop(0, "transparent");
  gradient.addColorStop(1, ink);
  return gradient;
}

export function calendar(ctx: Pen, art: ChartArt, game: Game, cam: Camera) {
  const plate = art.plates.find((p) => p.sea.name === sea);
  if (!plate || !inView(cam, plate.sea, plate.radius)) return;
  const night = dark(game),
    px = 1 / cam.zoom;
  const range = game.ship.gear.includes("bigLamp") ? C.lamp : C.light;
  const f = game.seas[sea]?.facts;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, DISC.radius, 0, TAU);
  ctx.clip();
  ctx.clip(plate.path);
  ctx.globalAlpha = night ? C.shade : C.dawn;
  ctx.fillStyle = night ? lamplight(ctx, game, C.shadow, range) : C.paper;
  ctx.fill(plate.path);
  ctx.globalAlpha = 1;
  if (cam.zoom >= VIEW.zoom.islands) {
    const time = look.still ? 0 : secondsOf(game);
    ctx.fillStyle = C.paper;
    for (let i = 0; i < C.snow; i++) {
      const x = cam.x + (scatter(i, 0, 1) - 0.5) * cam.width * px;
      const y =
        cam.y +
        (((scatter(i, 1, 1) * cam.height + time * C.drift) % cam.height) - cam.height / 2) * px;
      ctx.beginPath();
      ctx.arc(x, y, (scatter(i, 2, 1) + 0.5) * C.flake * px, 0, TAU);
      ctx.fill();
    }
    for (const rock of rocks(game, look.still)) {
      const swing = look.still ? C.swing : 0;
      if (dist(rock, game.ship) > range + swing) continue;
      ctx.lineWidth = 2 * px;
      ctx.strokeStyle = C.gold;
      ctx.fillStyle = C.shadow;
      if (swing) {
        ctx.strokeRect(
          rock.x - swing - C.radius,
          rock.y - C.radius,
          2 * (swing + C.radius),
          2 * C.radius,
        );
      }
      ctx.beginPath();
      ctx.moveTo(rock.x - C.radius, rock.y + C.radius / 2);
      ctx.lineTo(rock.x - C.radius / 3, rock.y - C.radius);
      ctx.lineTo(rock.x + C.radius, rock.y + C.radius / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    const islands = game.world.islands.filter((i) => i.region === plate.sea.id);
    for (const [i, land] of islands.entries()) {
      if (!inView(cam, land, land.reach)) continue;
      const open = !night || !!f?.[`door${land.id}`];
      ctx.save();
      ctx.translate(land.x, land.y);
      ctx.scale(px * look.text, px * look.text);
      const w = C.door;
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 2;
      ctx.fillStyle = open ? C.paper : C.blue;
      ctx.fillRect(-w / 2, -w / 2, w, w);
      ctx.strokeRect(-w / 2, -w / 2, w, w);
      ctx.setLineDash([2, 3]);
      ctx.strokeRect(-w / 2 + 3, -w / 2 + 3, w - 6, w - 6);
      ctx.setLineDash([]);
      if (open) {
        ctx.fillStyle = C.blue;
        ctx.beginPath();
        ctx.moveTo(-w / 2, -w / 2);
        ctx.lineTo(-w, -w * 0.65);
        ctx.lineTo(-w, w * 0.65);
        ctx.lineTo(-w / 2, w / 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.font = `bold ${C.font}px ${SERIF}`;
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillStyle = open ? C.blue : C.gold;
      ctx.fillText(String(i + 1), 0, 0);
      if (land.name === "Tinder" && (f?.ending !== "goat" || f.bigger || game.seas[sea]?.left)) {
        ctx.translate(0, -w);
        if (f?.ending === "goat") ctx.scale(C.bigger, C.bigger);
        ctx.strokeStyle = C.gold;
        ctx.lineWidth = 3;
        ctx.stroke(
          new Path2D(
            "M-12 10L-8 -3L6 -3L9 10M-8 -3L-5 10M3 -3L2 10M-8 -3L-13 -8M5 -3L10 -13L17 -10M10 -13Q3 -23 2 -13M7 -10Q-3 -19 -4 -9M-8 0L6 0",
          ),
        );
      }
      ctx.restore();
    }
  }
  ctx.restore();
}
