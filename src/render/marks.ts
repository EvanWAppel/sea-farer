import type { SiteKind } from "../content/sites";
import { TAU } from "../sim/geometry";
import type { Quest } from "../sim/quests";
import { forShow, GLOW, INK, PAPER, RED } from "./ink";

/** Lighter than the sea around them, so symbols stand out. */
const LABEL = "#fbf4e0";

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
  // A heap of lumps.
  coal: (ctx) => {
    shape(ctx, [-8, 6], [-6, 1], [-2, 0], [0, 6]);
    shape(ctx, [0, 6], [2, 0], [6, 1], [8, 6]);
    shape(ctx, [-4, 0], [-3, -5], [2, -6], [4, 0]);
  },
  bitumen: (ctx) => {
    shape(ctx, [-8, 6], [-5, 1], [5, 1], [8, 6]);
    for (const [x, y] of [
      [-3, -3],
      [2, -6],
    ] as const) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, TAU);
      ctx.stroke();
    }
  },
  // A drop, and what it has dropped into.
  oil: (ctx) => {
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.quadraticCurveTo(5, -1, 0, 2);
    ctx.quadraticCurveTo(-5, -1, 0, -8);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 6, 7, 2, 0, 0, TAU);
    ctx.stroke();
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
  /** Worked out for now. */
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
    // It has noticed you: a slow ring of light, and when it is uneasy two, quicker and wider.
    ctx.strokeStyle = mood === 2 ? RED : GLOW;
    for (const lag of mood === 2 ? [0.2, 0.7] : [0.4]) {
      const beat = (forShow(time) * (mood === 2 ? 0.9 : 0.4) + lag) % 1;
      ctx.globalAlpha = 1 - beat;
      ctx.beginPath();
      ctx.arc(0, 0, 12 + beat * (mood === 2 ? 16 : 9), 0, TAU);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = shut || bare ? 0.55 : 1;
  ctx.fillStyle = LABEL;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, TAU);
  ctx.fill();
  ctx.stroke();
  SYMBOLS[kind](ctx, forShow(time));
  if (shut) {
    ctx.strokeStyle = RED;
    line(ctx, [-8, 8], [8, -8]);
  }
  ctx.restore();
}

/** A small flag planted at a screen position: the one at home, or with a hole in it, somewhere wanted. */
export function drawFlag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  what: "home" | "wanted",
): void {
  ctx.fillStyle = what === "home" ? RED : GLOW;
  ctx.beginPath();
  ctx.moveTo(x, y - 20);
  ctx.lineTo(x + 13, y - 15);
  ctx.lineTo(x, y - 10);
  ctx.closePath();
  ctx.fill();
  if (what === "wanted") {
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.arc(x + 4.2, y - 15, 2.1, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = INK;
  ctx.fillRect(x - 1, y - 21, 2, 21);
}

/** Whether somebody here wants something: a stroke over a dot, or a tick. About the origin, 12 across. */
export const QUEST_MARK: Record<Quest, { path: string; ink: string; disc: string; size: number }> =
  {
    open: { path: "M0 -3.8V1M0 3.8V3.9", ink: "#fffaf0", disc: "#a85b00", size: 1.15 },
    done: { path: "M-3 0.2L-0.8 2.5L3.2 -2.4", ink: "#116a65", disc: "#fbf4e0", size: 1 },
  };

/** Solid while there is something to do, and only an outline once it is done. */
export function drawQuest(ctx: CanvasRenderingContext2D, what: Quest, x: number, y: number): void {
  const { path, ink, disc, size } = QUEST_MARK[what];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.fillStyle = disc;
  ctx.strokeStyle = what === "done" ? ink : LABEL;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.9;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(path));
  ctx.restore();
}

/** An anchor: somewhere with a harbour that will have you. */
export function drawHarbour(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.lineCap = "round";
  // Once wide in the paper's colour, then in ink, so it reads over coast and contour alike.
  for (const [colour, width] of [
    [LABEL, 5],
    [INK, 1.6],
  ] as const) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, -6, 2.2, 0, TAU);
    ctx.stroke();
    line(ctx, [0, -3.8], [0, 7]);
    line(ctx, [-3.6, -1.4], [3.6, -1.4]);
    ctx.beginPath();
    ctx.arc(0, 1, 6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}
