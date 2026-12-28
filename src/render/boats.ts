import { HULLS } from "../content/hulls";
import { RIG } from "../content/tuning";
import { type Game, handlingOf, isNight, secondsOf } from "../sim/game";
import { TAU } from "../sim/geometry";
import { handlingFor } from "../sim/handling";
import { windIn } from "../sim/relics";
import type { Ship } from "../sim/sailing";
import type { Boat } from "../sim/state";
import { type Camera, inView, toScreen } from "./camera";
import { drawPennant as drawOurs } from "./holdings";
import {
  CLOTH,
  DECK,
  FOAM,
  forShow,
  INK,
  lettering,
  PAPER,
  RED,
  RED_CLOTH,
  look as wanted,
} from "./ink";
import { boomEnd, HULL_ART, HULL_LENGTH, STAFF, sailPath, trimOf } from "./rigging";
import { drawStandards, type Marked } from "./signs";

/** Above this zoom, other boats have their names beside them. */
const NAMES_ZOOM = 0.42;
/** Boats are drawn this much bigger than they are, */
const BOLD = 1.5;
/** and never smaller on screen than this share of the drawing. */
const SMALLEST = { player: 0.62, other: 0.45 };

interface Look {
  hull: string;
  sail: string;
  pennant: boolean;
}

const player = (): Look => ({ hull: RED, sail: CLOTH, pennant: false });
const honest = (): Look => ({ hull: INK, sail: CLOTH, pennant: false });
const pirate = (): Look => ({ hull: RED, sail: RED_CLOTH, pennant: true });
const OTHERS: Record<Boat["kind"], () => Look> = {
  trader: honest,
  pirate: pirate,
  raider: pirate,
  militia: honest,
  patrol: honest,
  // Never seen on the chart.
  warden: honest,
};

const scaleOf = (ship: Ship, zoom: number, least: number) =>
  Math.max(BOLD, least / zoom) * (HULLS[ship.kind].radius / HULLS.skiff.radius);

/** The player's ship. The context is in world units. */
export function drawShip(
  ctx: CanvasRenderingContext2D,
  ship: Ship,
  game: Game,
  zoom: number,
): void {
  const time = forShow(secondsOf(game));
  drawBoat(ctx, ship, game, player(), {
    size: scaleOf(ship, zoom, SMALLEST.player),
    noSail: handlingOf(game).noSail,
    time,
  });
}

/** Everybody else who is on the screen. The context is in world units. */
export function drawBoats(
  ctx: CanvasRenderingContext2D,
  boats: readonly Boat[],
  game: Game,
  camera: Camera,
): void {
  const night = isNight(game);
  for (const { ship, kind, id } of boats) {
    const size = scaleOf(ship, camera.zoom, SMALLEST.other);
    if (!inView(camera, ship, HULL_LENGTH * size)) continue;
    drawTrail(ctx, ship, size);
    // Each keeps its own time, or every slack sail on the sea would flap in step.
    const time = forShow(secondsOf(game) + id);
    drawBoat(ctx, ship, game, OTHERS[kind](), {
      size,
      noSail: handlingFor(ship, night).noSail,
      time,
    });
  }
}

/** The flag of whoever they sail for, the player included, upright beside them at any distance. The context is in screen pixels. */
export function drawBoatFlags(
  ctx: CanvasRenderingContext2D,
  boats: readonly Boat[],
  camera: Camera,
): void {
  const flags: Marked[] = [];
  for (const { ship, flag, captain } of boats) {
    const isOurs = captain !== undefined;
    if (!(flag || isOurs) || !inView(camera, ship, 60 / camera.zoom)) continue;
    const { x, y } = toScreen(camera, ship);
    const up = (HULL_LENGTH * scaleOf(ship, camera.zoom, SMALLEST.other) * camera.zoom) / 2;
    if (flag) flags.push({ by: flag, x, y: y - up });
    if (!isOurs) continue;
    ctx.save();
    ctx.translate(x, y - up);
    ctx.scale(0.8, 0.8);
    drawOurs(ctx);
    ctx.restore();
  }
  drawStandards(ctx, flags, 0.8);
}

/** Their names, or their captain's if that is somebody of the player's, once close enough in to read. The context is in screen pixels. */
export function drawBoatNames(
  ctx: CanvasRenderingContext2D,
  boats: readonly Boat[],
  camera: Camera,
  { captains }: Pick<Game, "captains">,
): void {
  if (camera.zoom < NAMES_ZOOM) return;
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.strokeStyle = PAPER;
  ctx.font = lettering(13);
  for (const { ship, name: called, kind, captain } of boats) {
    if (!inView(camera, ship, 120)) continue;
    const name = captains.find((c) => c.id === captain)?.name ?? called;
    const at = toScreen(camera, ship);
    const y =
      at.y +
      HULL_LENGTH * scaleOf(ship, camera.zoom, SMALLEST.other) * camera.zoom +
      8 * wanted.text;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 3.5;
    ctx.strokeText(name, at.x, y);
    ctx.globalAlpha = 1;
    ctx.fillStyle = kind === "pirate" ? RED : INK;
    ctx.fillText(name, at.x, y);
  }
}

/** The water a boat has just pushed aside. */
function drawTrail(ctx: CanvasRenderingContext2D, ship: Ship, size: number): void {
  const share = ship.speed / HULLS[ship.kind].speed;
  if (share < 0.06) return;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.heading);
  ctx.scale(size, size);
  ctx.strokeStyle = FOAM;
  ctx.lineCap = "round";
  const length = 14 + share * 34;
  for (const [reach, alpha] of [
    [1, 0.35],
    [0.55, 0.75],
  ] as const) {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(-12, side * 5);
      ctx.lineTo(-12 - length * reach, side * (5 + length * reach * 0.24));
    }
    ctx.stroke();
  }
  ctx.restore();
}

interface Pose {
  size: number;
  noSail: number;
  time: number;
}

function drawBoat(
  ctx: CanvasRenderingContext2D,
  ship: Ship,
  game: Game,
  look: Look,
  { size, noSail, time }: Pose,
): void {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.heading);
  ctx.scale(size, size);
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;

  const { path, deck, lines, masts } = HULL_ART[ship.kind];
  const hull = new Path2D(path);
  ctx.fillStyle = look.hull;
  ctx.fill(hull);
  ctx.stroke(hull);
  ctx.fillStyle = DECK;
  ctx.beginPath();
  ctx.ellipse(deck.x, deck.y, deck.rx, deck.ry, 0, 0, TAU);
  ctx.fill();
  if (lines) ctx.stroke(new Path2D(lines));

  const wind = windIn(game.world, ship, secondsOf(game));
  const trim = trimOf(ship.heading, wind.to, noSail, time);
  for (const mast of masts) {
    if (ship.sail > 0) {
      const sail = new Path2D(sailPath(trim, ship.sail, ship.rig / RIG.max, time, mast));
      ctx.fillStyle = look.sail;
      ctx.fill(sail);
      ctx.stroke(sail);
    }
    const end = boomEnd(trim, ship.sail, mast);
    ctx.beginPath();
    ctx.moveTo(mast.x, mast.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
  }
  if (look.pennant) drawPennant(ctx, trim.toWind, time);
  ctx.fillStyle = INK;
  for (const { x, y } of masts) {
    ctx.beginPath();
    ctx.arc(x, y, 1.8, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** A very long flag at the stern, which is how you know. */
function drawPennant(ctx: CanvasRenderingContext2D, toWind: number, time: number): void {
  ctx.save();
  ctx.translate(STAFF.x, STAFF.y);
  ctx.rotate(toWind + Math.sin(time * 5) * 0.14);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(0, -2.2);
  ctx.quadraticCurveTo(8, Math.sin(time * 7) * 3, 20, Math.sin(time * 7 + 1) * 2);
  ctx.quadraticCurveTo(8, 2 + Math.sin(time * 7) * 3, 0, 2.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
