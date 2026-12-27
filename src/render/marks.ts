import type { SiteKind } from "../content/sites";
import { TAU } from "../sim/geometry";

const INK = "#2b3a42";
const RED = "#b5482f";
const GLOW = "#1f9e96";
const PAPER = "#fbf4e0";

/** Chart symbols for places to work, drawn about the origin in a space 20 units across. */
const SYMBOLS: Record<SiteKind, (ctx: CanvasRenderingContext2D, time: number) => void> = {
  timber: (ctx) => {
    line(ctx, [0, 7], [0, 2]);
    shape(ctx, [-5, 3], [0, -4], [5, 3]);
    shape(ctx, [-4, -1], [0, -8], [4, -1]);
  },
  fibre: (ctx) => {
    for (const [x, lean] of [
      [-4, -2],
      [0, 1],
      [4, 3],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(x, 7);
      ctx.quadraticCurveTo(x, 0, x + lean, -7);
      ctx.stroke();
    }
  },
  ore: (ctx) => {
    shape(ctx, [-7, 0], [-3, -6], [3, -6], [7, 0], [0, 7]);
    line(ctx, [-7, 0], [7, 0]);
    line(ctx, [-2, 0], [0, 7], [2, 0]);
  },
  garden: (ctx) => {
    line(ctx, [0, 7], [0, -2]);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 4, -3, 4.4, 2.2, side * -0.6, 0, TAU);
      ctx.stroke();
    }
    line(ctx, [-5, 7], [5, 7]);
  },
  fish: (ctx) => {
    ctx.beginPath();
    ctx.ellipse(-1, 0, 5.5, 3, 0, 0, TAU);
    ctx.stroke();
    shape(ctx, [4, 0], [8, -3.5], [8, 3.5]);
    dot(ctx, -4, -0.6, 0.9);
  },
  wreck: (ctx) => {
    shape(ctx, [-8, 1], [7, 4], [4, 7], [-5, 6]);
    line(ctx, [-1, 2], [3, -8]);
    line(ctx, [0, -4], [5, -3]);
  },
  glow: (ctx, time) => {
    ctx.strokeStyle = GLOW;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, 2 + i * 2.6 + Math.sin(time * 1.6 + i) * 0.6, 0, TAU);
      ctx.stroke();
    }
  },
};

type Point = readonly [number, number];

function line(ctx: CanvasRenderingContext2D, ...points: Point[]): void {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.stroke();
}

function shape(ctx: CanvasRenderingContext2D, ...points: Point[]): void {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.stroke();
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

export interface MarkState {
  /** Shut after a strange trade. */
  shut: boolean;
  /** Worked out, or nearly. */
  bare: boolean;
  /** 0 quiet, 1 noticed, 2 uneasy. */
  mood: number;
  time: number;
}

/** A place to work, as a round chart symbol centred on a screen position. */
export function drawSite(
  ctx: CanvasRenderingContext2D,
  kind: SiteKind,
  x: number,
  y: number,
  size: number,
  { shut, bare, mood, time }: MarkState,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.lineWidth = 1.3;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (mood > 0 && !shut) {
    // It has noticed you: a slow ring of light, quicker and wider when it is uneasy.
    const beat = (time * (mood === 2 ? 0.9 : 0.4)) % 1;
    ctx.strokeStyle = mood === 2 ? RED : GLOW;
    ctx.globalAlpha = 1 - beat;
    ctx.beginPath();
    ctx.arc(0, 0, 12 + beat * (mood === 2 ? 16 : 9), 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = shut || bare ? 0.55 : 1;
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, TAU);
  ctx.fill();
  ctx.stroke();
  SYMBOLS[kind](ctx, time);
  if (shut) {
    ctx.strokeStyle = RED;
    line(ctx, [-8, 8], [8, -8]);
  }
  ctx.restore();
}

/** A small flag planted at a screen position. */
export function drawFlag(ctx: CanvasRenderingContext2D, x: number, y: number, colour = RED): void {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x, y - 20);
  ctx.lineTo(x + 13, y - 15);
  ctx.lineTo(x, y - 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillRect(x - 1, y - 21, 2, 21);
}
