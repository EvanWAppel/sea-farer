import { CASTLE, ink, labels, rules, SEA } from "../content/seas/much-obliged-words";
import { VIEW } from "../content/view";
import { TAU, type Vec } from "../sim/geometry";
import { graffiti } from "../sim/seas/free-frunkle";
import { nobleShore, openChains, patrols } from "../sim/seas/much-obliged-water";
import type { Game } from "../sim/state";
import { type Camera, inView } from "./camera";
import { SERIF } from "./ink";

type Pen = CanvasRenderingContext2D;
const shell =
  "M-19 9Q-15 6 -13 6C-22 -15 10 -19 6 2Q5 7 -5 6Q-15 4 -10 -5Q-4 -10 0 -4Q1 2 -5 1L-5 -2M-14 6Q6 10 10 -3Q17 -8 16 -2Q13 8 20 10Z M11 -4L8 -11M15 -4L18 -11";
const crown = "M-11 -12L-14 -21L-8 -17L-5 -23L-1 -17L3 -21L0 -12Z";
const monk = "M-9 12L-6 -6Q0 -20 6 -6L10 12ZM-4 -4Q0 -11 4 -4Q4 4 -4 -4";
const marks = [
  `${shell}M-14 2L26 -11M-9 -4L-6 6M20 4L23 13L12 11`,
  `${shell}${crown}M21 2Q13 -6 21 -5Q30 -8 24 1Z M25 -3L29 -13L34 5L27 4M26 -13L25 -18L29 -15L32 -18L32 -13Z`,
  `${shell}M15 1L23 -6L26 6M23 -6V-13M18 -9H28M18 -16H28V-10H18ZM18 -13H28M23 -19V-10M20 -12L14 -4`,
  "M-16 8Q-22 -2 -12 -6Q-22 -23 -13 -18L-8 -9Q-6 -23 -3 -18L-5 -7L0 -4L-5 1L-3 9ZM-7 2L9 -1M6 -9Q18 -2 6 6ZM1 -2H18M22 -6L18 2L24 6M18 2L14 10M20 -2L28 -3M20 -9Q25 -14 25 -8Z",
  "M-16 10L-11 0L-15 -9L-8 -5L0 -9L-3 0L1 10ZM-12 -7L-14 -14L-7 -21L-1 -14L-4 -7ZM-7 -17V-9M-11 -13H-4M-12 8Q-22 11 -22 0M4 10Q11 0 15 10Q21 12 23 7M5 7Q2 0 10 5",
  `${monk}M9 1Q20 -1 14 9L23 13L20 5M23 -10V1Q17 5 18 -1L23 -2M23 -10L29 -8`,
  "M-5 13L-3 -1Q-22 3 -16 -8Q-13 -18 -7 -12Q1 -24 7 -12Q20 -15 16 -4Q14 3 4 -1L6 13ZM-3 -1L-9 -7M4 -1L8 -7M-16 14Q0 10 19 14Z",
  "M-21 11Q-24 0 -15 3L-10 9L-7 2V9L-4 11ZM-10 7L-12 2M1 -18V-8Q-6 -3 2 -2Q12 -3 22 5Q29 18 0 16",
  `${monk}M5 3Q15 5 15 -9M11 -10L15 -8L14 -15M15 -8L19 -14M-6 3L-14 8`,
];
function gild(ctx: Pen, path: string) {
  const mark = new Path2D(path);
  ctx.strokeStyle = ink.gold;
  ctx.lineWidth = 3.5;
  ctx.stroke(mark);
  ctx.strokeStyle = ink.dark;
  ctx.lineWidth = 1.4;
  ctx.stroke(mark);
}
const scenes: Record<string, string> = {
  "Forty Kings":
    "M-25 9C-26 0 23 0 24 8C23 16 -24 17 -25 9ZM-13 9Q-10 6 -5 9T5 9M-19 1L-21 -8L-16 -4L-14 -10L-11 -4L-7 -8L-9 1ZM-4 0L-6 -9L0 -5L3 -12L6 -5L10 -9L8 0ZM12 2L10 -7L16 -4L19 -10L22 -4L26 -7L24 2Z",
  Swoon:
    "M-8 9V-9L-11 -12V-16H-6V-13H-2V-16H2V-13H6V-16H11V-12L8 -9V9ZM0 -8V-4M-3 9V4Q0 -1 3 4V9M-20 9Q-20 -2 -10 4L-9 11ZM-19 5L-11 7M10 11V4Q20 -3 22 10ZM12 6H20",
  Margin:
    "M-25 9H25M-18 5V13M18 5V13M-16 -8L-7 -4L-9 3L-16 8L-23 3L-25 -4ZM-16 -7V4M-23 -2H-9M5 5Q-2 -6 7 -6Q13 -5 10 1Q5 4 5 -2H8M4 5H20L17 -2L14 3Z",
  Lists:
    "M-22 12V-17L-9 -13L-22 -9M22 12V-17L9 -13L22 -9M-22 5H22M-22 10H22M-14 -4L14 3M14 -4L-14 3",
  Favour:
    "M-22 12V-16M22 12V-16M-22 -13Q0 -6 22 -13M-15 5Q-14 -7 5 0L10 -4L11 2L16 4V9H8L6 13H3V10H-8L-10 13H-13ZM-14 4Q-21 1 -17 -1Q-12 -2 -17 2",
  Arrears:
    "M-23 -2L-11 -14L1 -2ZM-20 -2V11H-2V-2M-13 11V3H-9V11M10 12V-9Q10 -16 23 -11V-5H11M18 -5V12Q12 8 2 12V6Q3 1 10 4M13 -2H16M13 1H16M13 4H16",
};

function giants(ctx: Pen, time: number, resting: boolean) {
  gild(ctx, "M-33 14Q0 -3 33 14");
  for (const x of [-20, 0, 20]) {
    ctx.save();
    ctx.translate(x, x ? -4 : -10);
    gild(ctx, "M-4 0V-6Q0 -13 4 -6V0ZM-3 0L-5 13H5L3 0Z");
    if (resting) gild(ctx, "M-3 1L-8 11M3 1L8 11");
    else {
      ctx.rotate(time / 3 + x);
      gild(ctx, "M-10 -4L-8 0H8L10 4");
    }
    ctx.restore();
  }
}
export function border(ctx: Pen, path: Path2D, px: number, cell: Vec[]) {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = ink.gold;
  ctx.lineWidth = px * 20;
  ctx.stroke(path);
  ctx.strokeStyle = ink.vine;
  ctx.lineWidth = px * 12;
  ctx.stroke(path);
  const vine = new Path2D("M0 5Q10 -2 19 5T38 5M8 2Q13 10 18 6Q14 1 8 2M21 7Q28 1 32 5Q25 11 21 7");
  const inside = cell.reduce(
    (a, b) => ({ x: a.x + b.x / cell.length, y: a.y + b.y / cell.length }),
    { x: 0, y: 0 },
  );
  for (const [i, p] of cell.entries()) {
    const q = cell[(i + 1) % cell.length];
    if (!q) continue;
    const dx = q.x - p.x,
      dy = q.y - p.y;
    const length = Math.hypot(dx, dy) / px;
    const side = dx * (inside.y - p.y) - dy * (inside.x - p.x) > 0 ? 1 : -1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.scale(px, side * px);
    for (let x = 0; x < length; x += 38) {
      ctx.strokeStyle = ink.gold;
      ctx.lineWidth = 1;
      ctx.stroke(vine);
      if (x % 304 === 152 && x + 38 < length) {
        ctx.save();
        ctx.translate(18, 26);
        gild(ctx, (i % 2 ? marks[5] : marks[3]) as string);
        ctx.restore();
      }
      ctx.translate(38, 0);
    }
    ctx.restore();
  }
  ctx.restore();
}
export function manuscript(ctx: Pen, g: Game, camera: Camera, time: number) {
  const sea = g.world.regions.find((s) => s.name === SEA);
  if (!sea) return;
  const m = g.seas[SEA],
    f = m?.facts;
  const px = 1 / camera.zoom;
  ctx.save();
  if (inView(camera, sea, rules.chainRadius[1] + rules.reach)) {
    for (const radius of rules.chainRadius) {
      ctx.save();
      ctx.globalAlpha = openChains(g) || f?.[`broken${radius}`] ? 0.28 : 0.85;
      ctx.strokeStyle = ink.dark;
      ctx.lineWidth = 5 * px;
      ctx.setLineDash([px * 9, px * 3]);
      ctx.beginPath();
      ctx.arc(sea.x, sea.y, radius, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = ink.gold;
      ctx.lineWidth = 2 * px;
      ctx.stroke();
      ctx.restore();
    }
    if (camera.zoom >= VIEW.zoom.islands)
      for (const p of patrols(g, sea, time)) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(px, px);
        gild(ctx, "M-8 0H9L4 5H-4ZM0 0V-12L7 -10L0 -7M-5 -4L-3 -8L-1 -4Z");
        ctx.restore();
      }
  }
  if (camera.zoom >= VIEW.zoom.islands)
    for (const i of g.world.islands) {
      const art = f?.[`art:${i.id}`];
      const inherited = f?.[`inherited:${i.id}`];
      if (
        (i.region !== sea.id && !inherited && typeof art !== "number") ||
        !inView(camera, i, i.reach + px * 36)
      )
        continue;
      ctx.save();
      ctx.translate(i.x, i.y);
      ctx.scale(px, px);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (i.seen && nobleShore(g, i.id)) {
        ctx.save();
        ctx.translate(0, 39);
        gild(ctx, crown);
        ctx.restore();
      }
      if (i.region === sea.id) {
        if (!f?.[`visited${i.id}`]) {
          ctx.fillStyle = ink.paper;
          ctx.fillRect(-15, -19, 30, 38);
          ctx.strokeStyle = ink.gold;
          ctx.lineWidth = 2;
          ctx.strokeRect(-15, -19, 30, 38);
          ctx.fillStyle = ink.dark;
          ctx.font = `bold 26px ${SERIF}`;
          ctx.fillText(i.name.charAt(0), 0, 2);
        } else if (i.name === "Tilt") {
          giants(
            ctx,
            time,
            g.claims.problems.some((p) => p.island === i.id && p.step === null),
          );
        } else if (i.name === CASTLE) {
          ctx.save();
          ctx.scale(m?.pressed ? -1 : 1, 1);
          ctx.translate((-i.reach * camera.zoom) / 2, 0);
          gild(
            ctx,
            "M-15 11V-13H-11V-9H-6V-13H-3V-4H6V-13H9V-9H12V-13H15V11ZM4 11V4Q8 -3 11 4V11M-10 -13V-22L2 -19L-10 -16",
          );
          ctx.restore();
        } else if (i.name === "Blot") {
          ctx.font = `bold italic 13px ${SERIF}`;
          ctx.lineWidth = 3;
          ctx.strokeStyle = ink.dark;
          ctx.fillStyle = ink.gold;
          for (const [n, line] of graffiti(g, labels.page).entries()) {
            ctx.strokeText(line, 0, n * ink.lineHeight);
            ctx.fillText(line, 0, n * ink.lineHeight);
          }
          ctx.save();
          ctx.translate(-ctx.measureText(labels.page).width / 2, 0);
          ctx.fillStyle = ink.paper;
          ctx.fillRect(-10, -13, 19, 26);
          gild(ctx, "M-11 -13H10V13H-11ZM-11 -6C-26 -16 -7 -24 -4 -13M10 5Q23 15 1 18Q-8 19 -4 11");
          ctx.fillStyle = ink.gold;
          ctx.font = `bold italic 24px ${SERIF}`;
          ctx.strokeText(labels.page.charAt(0), 0, 0);
          ctx.fillText(labels.page.charAt(0), 0, 0);
          ctx.restore();
        } else {
          const path = scenes[i.name];
          if (path) gild(ctx, path);
        }
      }
      if (typeof art === "number" && i.seen) {
        ctx.translate(0, -27);
        gild(ctx, marks[art] as string);
        if (f?.[`brush:${i.id}`]) gild(ctx, "M22 8L32 -9L25 11L20 14Z");
        const angle = f?.[`wet:${i.id}`];
        if (typeof angle === "number") {
          ctx.rotate(angle);
          ctx.strokeStyle = ink.wet;
          ctx.lineWidth = 3;
          ctx.stroke(new Path2D("M20 0H35L29 -5M35 0L29 5"));
        }
      }
      ctx.restore();
    }
  ctx.restore();
}
