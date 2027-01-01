import type { DriveId } from "../content/drives";
import { HULLS } from "../content/hulls";
import { TITLES } from "../content/levels";
import { LABEL } from "../content/view";
import { cargoWeight, roomIn } from "../sim/cargo";
import { supplyOf } from "../sim/drives";
import { type Game, handlingOf, isNight, secondsOf } from "../sim/game";
import { handlingFor } from "../sim/handling";
import { windIn } from "../sim/relics";
import type { Ship } from "../sim/sailing";
import { painted } from "../sim/seas/blue-effects";
import { raised } from "../sim/seas/not-amused";
import type { Boat } from "../sim/state";
import { playerTitle } from "../sim/titles";
import { type Camera, inView, toScreen } from "./camera";
import { drawPennant as drawOurs } from "./holdings";
import { HULL_ART } from "./hulls";
import { FOAM, forShow, INK, lettering, PAPER, RED, SEA_INK, look as wanted } from "./ink";
import { type Box, leader, meets, placeLabel } from "./names";
import { drawVessel } from "./paint";
import { HULL_LENGTH, trimOf } from "./rigging";
import { drawStandards, type Marked } from "./signs";
import { type Livery, vesselOf } from "./vessels";

/** Above this zoom, other boats have their names beside them. */
const NAMES_ZOOM = 0.42;
/** Boats are drawn this much bigger than they are, */
const BOLD = 1.5;
/** and never smaller on screen than this share of the drawing. */
const SMALLEST = { player: 0.62, other: 0.45 };

const LIVERIES: Record<Boat["kind"], Livery> = {
  trader: "honest",
  pirate: "pirate",
  gatherer: "pirate",
  raider: "pirate",
  militia: "honest",
  patrol: "honest",
  // Never seen on the chart.
  warden: "honest",
};

const scaleOf = (ship: Ship, zoom: number, least: number) =>
  Math.max(BOLD, least / zoom) * (HULLS[ship.kind].radius / HULLS.skiff.radius);

/** The player's ship. The context is in world units. */
export function drawShip(
  ctx: CanvasRenderingContext2D,
  ship: Ship,
  game: Game,
  zoom: number,
  drive: DriveId = "sail",
): void {
  const time = forShow(secondsOf(game));
  const livery = raised(game)
    ? painted(game)
      ? "painted-mourning"
      : "mourning"
    : painted(game)
      ? "painted"
      : "player";
  drawBoat(ctx, ship, game, livery, {
    size: scaleOf(ship, zoom, SMALLEST.player),
    zoom,
    drive,
    noSail: handlingOf(game).noSail,
    spent: supplyOf(ship) === "out",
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
    drawBoat(ctx, ship, game, LIVERIES[kind], {
      size,
      zoom: camera.zoom,
      drive: ship.drive,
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
    ctx.fillStyle = kind === "pirate" || kind === "gatherer" ? RED : INK;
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
  const [[stern, half]] = HULL_ART[ship.kind].sides as [[number, number]];
  for (const [reach, alpha] of [
    [1, 0.35],
    [0.55, 0.75],
  ] as const) {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(stern + 2, side * half);
      ctx.lineTo(stern + 2 - length * reach, side * (half + length * reach * 0.24));
    }
    ctx.stroke();
  }
  ctx.restore();
}

interface Pose {
  size: number;
  zoom: number;
  noSail: number;
  time: number;
  drive: DriveId;
  /** Only ever known of the player's: nobody counts anybody else's fuel. */
  spent?: boolean;
}

function drawBoat(
  ctx: CanvasRenderingContext2D,
  ship: Ship,
  game: Game,
  livery: Livery,
  { size, zoom, noSail, time, drive, spent }: Pose,
): void {
  const wind = windIn(game.world, ship, secondsOf(game), ship.heading);
  const trim = trimOf(ship.heading, wind.to, noSail, time);
  const laden = cargoWeight(ship) / roomIn(ship);
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.heading);
  ctx.scale(size, size);
  drawVessel(ctx, vesselOf(ship, livery, laden, drive, spent), trim, time, size * zoom);
  ctx.restore();
}

/** If the ship crosses printed words, pin her true position and put her
 * drawing at the end of a fine line. The chart and the helm keep their coordinates. */
export function chartShip(
  ctx: CanvasRenderingContext2D,
  ship: Ship,
  camera: Camera,
  names: readonly Box[],
): Ship {
  if (!names.length || !inView(camera, ship, 0)) return ship;
  const at = toScreen(camera, ship);
  const span = Math.max(
    2 * LABEL.hull,
    HULL_LENGTH * scaleOf(ship, camera.zoom, SMALLEST.player) * camera.zoom,
  );
  const hull = { ...at, wide: span, tall: span };
  if (!names.some((n) => meets(n, hull))) return ship;
  const box = placeLabel(hull, span, span, names, camera);
  leader(ctx, at, box, true);
  return {
    ...ship,
    x: ship.x + (box.x - at.x) / camera.zoom,
    y: ship.y + (box.y - at.y) / camera.zoom,
  };
}

/** The flagship keeps her signature even at chart scale. Use her position between ticks. */
export function drawFlagshipName(
  ctx: CanvasRenderingContext2D,
  ship: Ship,
  game: Game,
  camera: Camera,
  labels: readonly Box[] = [],
) {
  if (!inView(camera, ship, 0)) return;
  const at = toScreen(camera, ship);
  const half = (HULL_LENGTH * scaleOf(ship, camera.zoom, SMALLEST.player) * camera.zoom) / 2;
  let x = at.x,
    top = at.y + half + 6 * wanted.text;
  ctx.save();
  const signature = game.player ? TITLES.signed(game.player, playerTitle(game)) : null;
  if (labels.length) {
    const text = wanted.text;
    const width = (s: string) => ctx.measureText(s).width ?? s.length * LABEL.letter * text;
    ctx.font = lettering(15, "bold");
    const shipWidth = width(game.called);
    ctx.font = lettering(14);
    const wide = Math.max(shipWidth, signature ? width(signature) : 0) + 4 * text;
    const tall = (signature ? 34 : 17) * text;
    const span = 2 * (half + 6 * text);
    const box = placeLabel({ ...at, wide: span, tall: span }, wide, tall, labels, camera);
    leader(ctx, at, box);
    x = box.x;
    top = box.y - box.tall / 2;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.lineJoin = "round";
  ctx.lineWidth = 4 * wanted.text;
  ctx.strokeStyle = PAPER;
  const line = (name: string, at: number) => {
    ctx.strokeText(name, x, at);
    ctx.fillText(name, x, at);
  };
  ctx.font = lettering(15, "bold");
  ctx.fillStyle = INK;
  line(game.called, top);
  if (signature) {
    ctx.font = lettering(14);
    ctx.fillStyle = SEA_INK;
    line(signature, top + 17 * wanted.text);
  }
  ctx.restore();
}
