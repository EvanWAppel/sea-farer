import { WASH } from "../content/drawing";
import { INK, LAND, PAPER } from "./ink";

/** A stepped limestone plinth, fluted coat and folded arms, as in the Docent’s portrait. */
export function drawMonument(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  inscription?: readonly string[],
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.76;
  function shape(fill: string | null, ...points: number[]) {
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2)
      ctx.lineTo(points[i] as number, points[i + 1] as number);
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.stroke();
  }
  const stone = WASH.soil,
    shade = WASH.hulk;
  // A steep rocky summit with the stairs running out of sight.
  ctx.translate(0, -6);
  shape(WASH.sand, -42, 18, -28, 6, -16, 2, 17, 1, 29, 7, 42, 19, 24, 15, 10, 19, -9, 17, -26, 20);
  shape(WASH.rock, 4, 4, 16, 3, 24, 7, 36, 16, 26, 13, 29, 16, 19, 13, 10, 19);
  shape(null, -39, 17, -26, 10, -23, 12, -13, 6, -18, 14, -27, 17);
  for (let n = 0; n < 5; n++) shape(null, 13 + n * 3, 9, 17 + n * 3, 13 + n * 0.5);
  for (let n = 0; n < 5; n++) shape(null, -10 - n, 10 + n * 1.45, 8 - n, 10 + n * 1.45);
  // Broken ridgeline below the staircase.
  shape(
    WASH.sand,
    -35,
    9,
    -29,
    5,
    -20,
    3,
    -14,
    -5,
    12,
    -6,
    20,
    1,
    25,
    1,
    34,
    9,
    14,
    7,
    5,
    10,
    -16,
    8,
  );
  shape(shade, 7, 0, 14, -4, 20, 1, 25, 1, 34, 9, 14, 7);
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.scale(sign, 1);
    for (let i = 0; i < 5; i++) shape(null, 13 + i * 2, 2 + i * 0.6, 17 + i * 2, 7 + (i % 2));
    ctx.restore();
  }
  // The silhouette steps inward as the buttresses rise.
  shape(
    stone,
    -16,
    1,
    -16,
    -10,
    -13,
    -10,
    -13,
    -17,
    -10,
    -17,
    -10,
    -24,
    10,
    -24,
    10,
    -17,
    13,
    -17,
    13,
    -10,
    16,
    -10,
    16,
    1,
  );
  shape(shade, 10, -24, 10, -17, 13, -17, 13, -10, 16, -10, 16, 1, 7, 1);
  shape(PAPER, -9, -32, 9, -32, 8, -25, 8, -6, -9, -6, -7, -25);
  shape(stone, 2, -27, 9, -29, 8, -24, 8, -6, 3, -6);
  for (const i of [-6, -3, 0, 3, 6]) shape(null, i, -25, i * 1.2, -6);
  // Head turned toward the sea.
  shape(
    PAPER,
    -5,
    -41,
    -5,
    -46,
    -6,
    -50,
    -4,
    -55,
    2,
    -56,
    5,
    -53,
    5,
    -50,
    6,
    -48,
    5,
    -48,
    5,
    -45,
    2,
    -44,
    3,
    -41,
  );
  shape(shade, -5, -46, -6, -51, -4, -55, 2, -56, 5, -53, 0, -53, -2, -51, -2, -46, -4, -43);
  shape(null, 1, -50, 4, -50);
  shape(null, 2, -46, 4, -46);
  shape(
    stone,
    -5,
    -44,
    -1,
    -41,
    2,
    -44,
    4,
    -42,
    11,
    -39,
    12,
    -32,
    8,
    -28,
    -8,
    -28,
    -12,
    -33,
    -11,
    -40,
  );
  shape(PAPER, -11, -40, -5, -44, 0, -39, 1, -34);
  shape(null, -5, -43, -2, -37, 3, -35, 5, -40);
  // Forearms meet over the blank face of the pedestal.
  shape(PAPER, 11, -36, 12, -31, 8, -28, -7, -34, -5, -37, 3, -34);
  shape(WASH.sand, -12, -35, -8, -36, -3, -34, 7, -36, 9, -34, -5, -29, -10, -30);
  shape(null, -8, -30, -3, -33, 4, -34);
  for (let i = 0; i < 3; i++) {
    const w = 13 + i * 4,
      at = -6 + i * 3;
    shape(LAND, -w, at, w, at, w, at + 3, -w, at + 3);
    shape(stone, w - 5, at, w, at, w, at + 3, w - 5, at + 3);
  }
  shape(WASH.sand, -8, 3, -6, -4, 6, -4, 8, 3);
  for (let i = 0; i < 3; i++) shape(null, -9 - i, 4 + i * 1.6, 9 + i, 4 + i * 1.6);
  if (inscription) {
    ctx.font = "bold 2px serif";
    ctx.textAlign = "center";
    ctx.fillStyle = INK;
    for (const [n, text] of inscription.entries()) ctx.fillText(text, 0, -3.5 + n * 3, 24);
  }
  ctx.restore();
}
