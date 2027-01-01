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
}
/** Through the yarn and the photo, with its own shadow and a glint. */
function pin(ctx: Pen) {
  for (const [x, y, r, colour] of [
    [1.5, B.pinned + 3, 4.5, B.yarn.shade],
    [0, B.pinned, 4.5, B.pin],
    [-1.4, B.pinned - 1.4, 1.3, B.yarn.light],
  ] as const) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
}

/** Yarn from pin to pin, slack enough to hang, and clear of the board but at the pins. */
function drawYarn(ctx: Pen, islands: readonly Vec[], cam: Camera) {
  const px = 1 / cam.zoom;
  const Y = B.yarn;
  const width = Math.min(Y.most, Math.max(Y.least, Y.wide * cam.zoom)) * px;
  const [halfWide, halfTall] = [(cam.width / 2) * px, (cam.height / 2) * px];
  const sees = (x: number, y: number, room: number) =>
    Math.abs(x - cam.x) < halfWide + room && Math.abs(y - cam.y) < halfTall + room;
  const top = B.pinned * px;
  const lines = islands.flatMap((from, i) => {
    const to = islands[(i + 1) % islands.length];
    if (!to || to === from) return [];
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const long = Math.hypot(dx, dy);
    // It hangs by how far it goes across. One straight down the board only bows a little.
    const sag = Y.sag * Math.abs(dx);
    const bow = Y.bow * long * (i % 2 ? 1 : -1);
    const mid = {
      x: (from.x + to.x) / 2 - (dy / long) * bow,
      y: (from.y + to.y) / 2 + sag + (dx / long) * bow * 0.3,
    };
    const room = { x: Math.abs(dx) / 2, y: Math.abs(dy) / 2 + sag };
    if (Math.abs((from.x + to.x) / 2 - cam.x) > halfWide + room.x + long * Y.bow) return [];
    if (Math.abs((from.y + to.y) / 2 - cam.y) > halfTall + room.y + long * Y.bow + Math.abs(top))
      return [];
    // The curve passes half as far from the straight line as this point is.
    const pull = {
      x: 2 * mid.x - (from.x + to.x) / 2,
      y: 2 * mid.y - (from.y + to.y) / 2 + top,
    };
    return [{ from: { x: from.x, y: from.y + top }, to: { x: to.x, y: to.y + top }, pull, long }];
  });
  if (!lines.length) return;
  const trace = (off: number, lift: number) => {
    ctx.beginPath();
    for (const { from, to, pull } of lines) {
      ctx.moveTo(from.x + off, from.y + off);
      ctx.quadraticCurveTo(pull.x + lift * 0.5, pull.y + lift, to.x + off, to.y + off);
    }
    ctx.stroke();
  };
  ctx.save();
  ctx.lineCap = "round";
  // Two soft widths of shadow, furthest from the yarn in the middle, where it is furthest off the board.
  ctx.strokeStyle = Y.shade;
  for (const wide of [2.1, 1.1]) {
    ctx.lineWidth = width * wide;
    trace(1.5 * px, 2 * Y.lift * px);
  }
  ctx.strokeStyle = Y.dark;
  ctx.lineWidth = width;
  trace(0, 0);
  ctx.strokeStyle = B.string;
  ctx.lineWidth = width * 0.72;
  trace(0, 0);
  // The twist: short strands across it, only where they can be seen.
  const step = Y.strand * width;
  ctx.beginPath();
  for (const { from, to, pull, long } of lines) {
    const strands = Math.ceil(long / step);
    for (let n = 1; n < strands; n++) {
      const t = n / strands;
      const u = 1 - t;
      const x = u * u * from.x + 2 * u * t * pull.x + t * t * to.x;
      const y = u * u * from.y + 2 * u * t * pull.y + t * t * to.y;
      if (!sees(x, y, width)) continue;
      const [tx, ty] = [
        u * (pull.x - from.x) + t * (to.x - pull.x),
        u * (pull.y - from.y) + t * (to.y - pull.y),
      ];
      const size = (width * 0.42) / (Math.hypot(tx, ty) || 1);
      // Along the yarn and across it at once, which is the slant of a twist.
      const [ax, ay] = [(tx - ty) * size, (ty + tx) * size];
      ctx.moveTo(x - ax, y - ay);
      ctx.lineTo(x + ax, y + ay);
    }
  }
  ctx.lineWidth = width * 0.2;
  ctx.strokeStyle = Y.light;
  ctx.stroke();
  ctx.restore();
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
function drawFog(ctx: Pen, g: Game, cam: Camera) {
  const px = 1 / cam.zoom;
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
  const here = g.region === sea.id && inView(cam, g.ship, 0);
  if (here) drawFog(ctx, g, cam);
  // Over the fog, which is on the map. The board and its yarn are nearer than that.
  const islands = g.world.islands.filter((i) => i.region === sea.id);
  const visible = islands.filter((i) => inView(cam, i, i.reach + 100 * px));
  for (const land of visible)
    mark(land, () => {
      photo(ctx, !g.seas[SEA]?.facts[`visit:${land.name}`], land.id % 2 ? 0.09 : -0.09);
    });
  drawYarn(ctx, islands, cam);
  for (const land of visible)
    mark(land, () => {
      pin(ctx);
      if (land.name === INN && land.seen && cam.zoom >= B.signZoom)
        for (const [n, line] of graffiti(g, GREEN.badge).entries())
          label(ctx, line, 28 + (10 + n * B.labelHeight) * look.text);
    });
  if (!here) return;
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
