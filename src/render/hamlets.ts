import { MONUMENT, OLD_MAN } from "../content/contacts";
import { VILLAGE, WASH } from "../content/drawing";
import { DAY_SECONDS, DAYLIGHT } from "../content/tuning";
import type { Game } from "../sim/game";
import { TAU } from "../sim/geometry";
import { treeStopped } from "../sim/seas/reasonable";
import { secondsOf } from "../sim/state";
import { type Island, islandById } from "../sim/world";
import { type Camera, inView } from "./camera";
import { fadeAt } from "./illustrations";
import { forShow, INK, PAPER } from "./ink";

type Pen = CanvasRenderingContext2D;

/** Only settled, charted islands have hearths. A grove stands on an empty slope. */
export function hamlet(game: Game, island: Island) {
  if (!island.seen || island.region !== islandById(game.world, game.home).region) return null;
  if (island.name === MONUMENT) return null;
  const solitary = island.name === OLD_MAN;
  const works = game.industry.find((w) => w.island === island.id);
  const held = game.holdings.find((h) => h.island === island.id);
  const home = island.id === game.home;
  const port = game.world.ports.some((p) => p.island === island.id);
  return {
    solitary,
    felled: solitary && !treeStopped(game) && (secondsOf(game) / DAY_SECONDS) % 1 >= DAYLIGHT,
    fire: home || port || !!held,
    warehouse: !!works?.warehouses || !!held?.buildings.includes("storehouse"),
    farm: !!works?.collectors.some((c) => "good" in c && c.good === "provisions"),
    grove: !!works?.collectors.some((c) => "good" in c && c.good === "timber"),
    roof: home || port || !!works?.collectors.length,
  };
}

function line(ctx: Pen, points: number[], wash?: string) {
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i] as number,
      y = points[i + 1] as number;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  if (wash) {
    ctx.closePath();
    ctx.fillStyle = wash;
    ctx.fill();
  }
  ctx.stroke();
}

/** A half-timbered gable, the shaded side and the slates catching the light. */
function cottage(ctx: Pen, x: number, y: number, s: number, roof: string, long = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const end = long ? 30 : 17;
  line(ctx, [-11, 1, -11, -14, -3, -24, 6, -14, 6, 1], PAPER);
  line(ctx, [6, 1, 6, -14, end, -17, end, -2], WASH.sand);
  line(ctx, [-4, -24, end - 8, -27, end + 2, -16, 5, -13], roof);
  for (let a = 1; a < end - 8; a += 4) line(ctx, [a, -24, a + 6, -16]);
  line(ctx, [-14, -12, -3, -25, 7, -13]);
  line(ctx, [-6, 0, -6, -8, 0, -8, 0, 0], INK);
  line(ctx, [-5, -14, -5, -17, -2, -17, -2, -14], INK);
  for (let a = 9; a <= end - 3; a += 6) line(ctx, [a, -7, a, -11, a + 2, -11, a + 2, -7], INK);
  line(ctx, [-16, 2, -4, 3, end + 5, -1]);
  ctx.restore();
}

function pine(ctx: Pen, x: number, y: number, h: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(h / 30, h / 30);
  line(ctx, [0, 0, 0, -14]);
  line(
    ctx,
    [
      0, -31, -6, -17, -3, -18, -9, -10, -5, -11, -11, -4, 0, -7, 9, -4, 5, -12, 8, -10, 3, -20, 5,
      -18,
    ],
    WASH.timber,
  );
  line(ctx, [0, -25, -1, -8, 5, -6], INK);
  ctx.restore();
}

/** Two broken burin lines form a moving S curl above the chimney. */
function smoke(ctx: Pen, t: number) {
  const drift = 4 * Math.sin(t * VILLAGE.drift);
  ctx.save();
  ctx.translate(-18, -32);
  ctx.lineCap = "round";
  for (const edge of [0, 1]) {
    ctx.beginPath();
    ctx.moveTo(edge, 0);
    ctx.bezierCurveTo(-7 + drift, -11, 15 + drift, -10, 12 + edge * 3, -21);
    ctx.bezierCurveTo(10 + edge * 3, -32, 1 + drift, -22, 9 + drift, -18);
    ctx.bezierCurveTo(20 + drift, -12, 18 + drift, -37, 35 + edge * 3, -34 + drift);
    ctx.bezierCurveTo(47, -33 + drift, 39, -23 + drift, 34, -29 + drift);
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = edge ? 2 : 5;
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.globalAlpha *= VILLAGE.smoke;
    ctx.lineWidth = edge ? 0.9 : 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function windmill(ctx: Pen, t: number) {
  ctx.save();
  ctx.translate(37, -1);
  line(ctx, [-12, 0, -6, -27, 5, -27, 11, 0], PAPER);
  line(ctx, [-9, -27, 0, -37, 9, -27], WASH.roof);
  line(ctx, [-2, -1, -2, -9, 2, -9, 2, -1], INK);
  ctx.translate(0, -24);
  ctx.rotate(0.6 + t * 0.28);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(TAU / 4);
    line(ctx, [0, 0, 0, -24, 5, -24, 4, -8, 0, -8], WASH.thatch);
    line(ctx, [0, -16, 4, -16]);
  }
  ctx.restore();
}

export type Hamlet = NonNullable<ReturnType<typeof hamlet>>;

/** A shore view of the same hamlet, leaving the centre for the harbour works. */
export function drawHillside(ctx: Pen, village: Hamlet, width: number, level: number) {
  const size = Math.min(level / 88, width / 660);
  ctx.save();
  ctx.translate(width * 0.18, level - 17 * size);
  ctx.scale(size, size);
  drawVillage(ctx, village, 0, 1.2);
  ctx.restore();

  ctx.save();
  ctx.translate(width * 0.82, level - 18 * size);
  ctx.scale(size, size);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  line(
    ctx,
    [
      -92, 1, -63, -9, -52, -21, -38, -23, -20, -41, -7, -47, 0, -55, 8, -51, 21, -32, 32, -35, 55,
      -11, 88, 0,
    ],
    WASH.sand,
  );
  line(ctx, [0, -55, -3, -38, -19, -27, -22, -16, -48, -3]);
  for (let j = 0; j < 6; j++) line(ctx, [j * 4, -48 + j * 5, 8 + j * 4, -31 + j * 4]);
  line(ctx, [32, -35, 26, -22, 13, -13, 6, -3]);
  for (let j = 0; j < 3; j++) {
    const x = j * 15 - 75,
      y = [-36, -47, -42][j] as number;
    ctx.beginPath();
    ctx.moveTo(x - 7, y - 3);
    ctx.quadraticCurveTo(x - 2, y - 4, x, y);
    ctx.quadraticCurveTo(x + 2, y - 5, x + 7, y - 5);
    ctx.stroke();
  }
  if (!village.solitary) {
    pine(ctx, 44, 2, 28);
    pine(ctx, 56, 5, 20);
    pine(ctx, -55, 4, 18);
  }
  ctx.restore();
}

export function drawHamlets(ctx: Pen, game: Game, camera: Camera, time: number) {
  const alpha = fadeAt(camera.zoom);
  if (alpha <= 0) return;
  const home = islandById(game.world, game.home);
  for (const island of game.world.islands) {
    if (island.region !== home.region || !island.seen || !inView(camera, island, island.reach))
      continue;
    const place = hamlet(game, island);
    if (!place) continue;
    const radius = Math.min(...island.coast);
    const s = Math.min(
      VILLAGE.maxScale,
      radius / (place.solitary ? VILLAGE.oakWidth : VILLAGE.width),
    );
    const t = forShow(time) + island.id;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(island.x, island.y - radius * (place.solitary ? 0 : VILLAGE.uphill));
    ctx.scale(s, s);
    drawVillage(ctx, place, t, Math.min(2.1, Math.max(1.1, 1 / (camera.zoom * s))));
    ctx.restore();
  }
}

function drawVillage(ctx: Pen, place: Hamlet, t: number, pen: number) {
  ctx.lineJoin = "round";
  ctx.lineWidth = pen;
  ctx.strokeStyle = INK;
  // A sliver of sunlit hillside, then parallel cuts following its slope.
  line(
    ctx,
    [-63, 4, -39, -6, -12, -4, 24, -11, 57, -5, 67, 3, 24, 11, -25, 12],
    place.farm ? WASH.thatch : WASH.sand,
  );
  for (let a = -50; a <= 48; a += 7) line(ctx, [a, 3, a + 9, 7 - 0.001 * a * a]);
  if (place.solitary) {
    oldMan(ctx, place.felled);
    if (place.fire) cottage(ctx, -56, -3, 0.72, WASH.roof);
    if (place.warehouse) cottage(ctx, 16, 7, 0.68, WASH.hulk, true);
    if (place.farm) windmill(ctx, t);
    return;
  }
  pine(ctx, -43, -4, 31);
  pine(ctx, -55, 0, 21);
  if (!place.fire || place.grove) {
    pine(ctx, -29, 0, 38);
    pine(ctx, -11, 0, 25);
    pine(ctx, 3, -4, 33);
  }
  if (place.fire) {
    if (place.roof) cottage(ctx, 9, -4, 0.8, WASH.thatch);
    cottage(ctx, -17, 0, 1, WASH.roof);
    line(ctx, [-21, -22, -21, -33, -16, -33, -16, -23], WASH.rock);
    line(ctx, [-23, -33, -14, -33]);
    smoke(ctx, t);
  }
  if (place.farm) windmill(ctx, t);
  else {
    pine(ctx, 35, -4, 37);
    pine(ctx, 51, -1, 24);
  }
  if (place.warehouse) cottage(ctx, 12, 8, 0.82, WASH.hulk, true);
}

/** One spreading oak by day. By dusk the sawyers have finished. */
function oldMan(ctx: Pen, felled: boolean) {
  ctx.save();
  ctx.translate(-5, 0);
  if (!felled) {
    // A broken crown, lit at the top and shaded underneath.
    for (const [x, y, r] of [
      [-30, -42, 16],
      [-9, -48, 23],
      [23, -48, 18],
      [41, -40, 13],
      [7, -57, 21],
    ] as const) {
      ctx.beginPath();
      for (let i = 0; i < 36; i++) {
        const a = (i * TAU) / 36;
        const b = r * (1 + 0.09 * Math.cos(a * 9) + 0.08 * Math.sin(a * 5 + x));
        ctx.lineTo(x + Math.cos(a) * b * 1.17, y + Math.sin(a) * b * 0.84);
      }
      ctx.closePath();
      ctx.fillStyle = y < -50 ? WASH.crop : WASH.timber;
      ctx.fill();
      ctx.stroke();
      for (let j = 0; j < 4; j++)
        line(ctx, [x - r / 2 + 4 * j, y + 4, x - r / 2 + 4 * j + 4, y + 8]);
    }
    line(
      ctx,
      [
        -17, 0, -8, -7, -5, -22, -15, -31, -35, -38, -12, -34, -17, -45, 0, -32, 7, -53, 6, -33, 30,
        -46, 26, -38, 43, -40, 22, -33, 7, -23, 7, -8, 20, 1, 5, -2, 0, 3, -6, -2,
      ],
      WASH.wood,
    );
    line(ctx, [-9, -2, 0, -10, 2, -23, 12, -31]);
    line(ctx, [2, -3, 5, -9, 3, -15]);
    line(ctx, [-5, -25, -11, -31, -24, -35]);
  } else {
    line(ctx, [-17, 0, -8, -7, -7, -14, 9, -14, 9, -6, 20, 1, 4, -2, 0, 3, -5, -3], WASH.wood);
    ctx.fillStyle = WASH.thatch;
    ctx.beginPath();
    ctx.ellipse(1, -14, 8, 3, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  for (let i = 0; i < (felled ? 6 : 2); i++) {
    const y = -i * 4;
    line(ctx, [24, y, 54, y - 4, 54, y - 8, 24, y - 4, 18, y - 6, 18, y - 2], WASH.thatch);
    line(ctx, [24, y, 24, y - 4]);
  }
  ctx.restore();
}
