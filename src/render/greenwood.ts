import { BOARD as B, GREEN, INN, SEA, WATER } from "../content/seas/greenwood";
import { TAU, type Vec } from "../sim/geometry";
import { graffiti } from "../sim/seas/free-frunkle";
import { fog } from "../sim/seas/greenwood";
import { perils, rumours } from "../sim/seas/greenwood-water";
import { type Game, secondsOf } from "../sim/state";
import { type Camera, inView } from "./camera";
import { forShow, lettering, look } from "./ink";

type Pen = CanvasRenderingContext2D;
function photo(ctx: Pen, blur: boolean, tilt: number) {
  ctx.save();
  ctx.rotate(tilt);
  ctx.fillStyle = B.paper;
  ctx.fillRect(-28, -21, 56, 47);
  ctx.fillStyle = B.picture;
  ctx.fillRect(-24, -17, 48, 34);
  ctx.fillStyle = B.trees;
  // Out of focus is the same trees, faint, a little apart. A blur filter took a third of a second a frame.
  if (blur) ctx.globalAlpha = 1 / B.blur.length;
  for (const [dx, dy] of blur ? B.blur : [[0, 0] as const])
    for (const [x, y] of [
      [-15, -6],
      [10, -9],
      [-5, -14],
      [2, -3],
      [17, 0],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(x + dx, y + dy);
      ctx.lineTo(x + dx - 7, 13 + dy);
      ctx.lineTo(x + dx + 7, 13 + dy);
      ctx.fill();
      ctx.fillRect(x + dx - 1, 12 + dy, 2, 5);
    }
  ctx.restore();
  ctx.fillStyle = B.pin;
  ctx.beginPath();
  ctx.arc(0, -18, 4, 0, TAU);
  ctx.fill();
}
function label(ctx: Pen, text: string, y: number) {
  ctx.font = lettering(B.text, "bold");
  const w = ctx.measureText(text).width;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = B.trees;
  const height = B.labelHeight * look.text;
  ctx.fillRect(-w / 2 - 4, y - height / 2, w + 8, height);
  ctx.fillStyle = B.paper;
  ctx.fillText(text, 0, y);
}
export function drawGreenwood(ctx: Pen, g: Game, cam: Camera) {
  const sea = g.world.regions.find((r) => r.name === SEA);
  const px = 1 / cam.zoom;
  function mark(p: Vec, paint: () => void) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(px, px);
    paint();
    ctx.restore();
  }
  if (!sea || cam.zoom < B.detail) return;
  for (const hint of rumours(g))
    if (inView(cam, hint, 0)) mark(hint, () => label(ctx, WATER.rumour, 0));
  const islands = g.world.islands.filter((i) => i.region === sea.id);
  const visible = islands.filter((i) => inView(cam, i, i.reach + 100 * px));
  if (visible.length) {
    ctx.save();
    ctx.strokeStyle = B.string;
    ctx.lineWidth = 1.5 * px;
    ctx.beginPath();
    for (const [i, land] of islands.entries()) {
      const target = islands[(i + 1) % islands.length];
      if (!target) continue;
      ctx.moveTo(land.x, land.y - 18 * px);
      ctx.lineTo(target.x, target.y - 18 * px);
    }
    ctx.stroke();
    ctx.restore();
    for (const land of visible)
      mark(land, () => {
        photo(ctx, !g.seas[SEA]?.facts[`visit:${land.name}`], land.id % 2 ? 0.09 : -0.09);
        if (land.name === INN && land.seen && cam.zoom >= B.signZoom)
          for (const [n, line] of graffiti(g, GREEN.badge).entries())
            label(ctx, line, 28 + (10 + n * B.labelHeight) * look.text);
      });
  }
  if (g.region !== sea.id || !inView(cam, g.ship, 0)) return;
  const t = forShow(secondsOf(g));
  ctx.save();
  const width = cam.width * px,
    height = cam.height * px;
  ctx.translate(cam.x - width / 2, cam.y - height / 2);
  if (fog(g) < 1) {
    ctx.fillStyle = B.fog;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.strokeStyle = B.rain;
  ctx.lineWidth = px;
  ctx.beginPath();
  for (let i = 0; i < 110; i++) {
    const x = ((i * 173) % cam.width) * px,
      y = ((i * 71 + t * 125) % cam.height) * px;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3 * px, y + 9 * px);
  }
  ctx.stroke();
  ctx.restore();
  const { bed, log } = perils(g);
  if (log)
    mark(log, () => {
      ctx.rotate(-0.4);
      ctx.fillStyle = B.log;
      ctx.fillRect(-25, -6, 50, 12);
      ctx.fillStyle = B.paper;
      ctx.fillRect(19, -4, 4, 8);
    });
  if (bed)
    mark(bed, () => {
      ctx.strokeStyle = B.trees;
      ctx.lineWidth = 2;
      for (const r of [18, 27, 36]) {
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r / 3, 0, 0, TAU);
        ctx.stroke();
      }
      if (!bed.risen) return;
      ctx.rotate(-0.45);
      ctx.fillStyle = B.log;
      ctx.fillRect(-26, -9, 52, 9);
      ctx.fillRect(-26, -30, 5, 30);
      ctx.fillRect(21, -17, 5, 17);
      ctx.fillStyle = B.paper;
      ctx.fillRect(-21, -16, 42, 8);
      ctx.fillRect(-20, -22, 16, 6);
    });
}
