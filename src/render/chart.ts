import { DISC, ISLANDS } from "../content/tuning";
import { currentAt, windAt } from "../sim/fields";
import { TAU, type Vec, wrap } from "../sim/geometry";
import type { Ship } from "../sim/sailing";
import { coastRadius, type Island, type World } from "../sim/world";
import { type Camera, inView, toScreen } from "./camera";
import { borders, regionCells } from "./cells";

const INK = "#2b3a42";
const PAPER = "#efe4c9";
const LAND = "#f6ebcf";
const RED = "#b5482f";
const GLOW = "#1f9e96";
const FOAM = "#f4fbf6";
const SPACE = "#10181d";
const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';

/** Below this zoom the chart names regions; above it, islands. */
const NAMES_ZOOM = 0.16;

interface IslandArt {
  island: Island;
  coast: Path2D;
  depths: Path2D[];
  hills: Path2D[];
}

/** Shapes that don't change, worked out once per planet. */
export interface ChartArt {
  world: World;
  borders: Path2D;
  islands: IslandArt[];
}

export interface Scene {
  camera: Camera;
  ship: Ship;
  wake: readonly Vec[];
  home: number;
  /** Game seconds, so everything that moves stops when the game is paused. */
  time: number;
  /** Device pixels per CSS pixel. */
  dpr: number;
}

/** A closed curve around an island, its coast distances changed by `shape`. */
function outline(island: Island, shape: (r: number) => number): Path2D {
  const n = island.coast.length;
  const at = (i: number): Vec => {
    const angle = ((i % n) / n) * TAU;
    const r = shape(island.coast[i % n] as number);
    return { x: island.x + Math.cos(angle) * r, y: island.y + Math.sin(angle) * r };
  };
  const middle = (a: Vec, b: Vec): Vec => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const path = new Path2D();
  const start = middle(at(n - 1), at(0));
  path.moveTo(start.x, start.y);
  for (let i = 0; i < n; i++) {
    const p = at(i);
    const m = middle(p, at(i + 1));
    path.quadraticCurveTo(p.x, p.y, m.x, m.y);
  }
  path.closePath();
  return path;
}

export function prepareChart(world: World): ChartArt {
  const borderLines = new Path2D();
  for (const [a, b] of borders(regionCells(world.regions))) {
    borderLines.moveTo(a.x, a.y);
    borderLines.lineTo(b.x, b.y);
  }
  const islands = world.islands.map((island) => ({
    island,
    coast: outline(island, (r) => r),
    depths: [22, 52, 94].map((d) => outline(island, (r) => r * 0.96 + island.reach * 0.04 + d)),
    hills: [0.74, 0.5, 0.27].map((k) => outline(island, (r) => r * k)),
  }));
  return { world, borders: borderLines, islands };
}

/** A steady pseudo-random number in [0, 1) for a grid square, for scattering marks. */
function scatter(i: number, j: number, salt: number): number {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(salt, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function drawChart(ctx: CanvasRenderingContext2D, art: ChartArt, scene: Scene): void {
  const { camera, dpr } = scene;
  const px = 1 / camera.zoom; // one screen pixel, in world units

  const useScreen = () => ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const useWorld = () => {
    const k = dpr * camera.zoom;
    ctx.setTransform(
      k,
      0,
      0,
      k,
      dpr * (camera.width / 2) - camera.x * k,
      dpr * (camera.height / 2) - camera.y * k,
    );
  };

  ctx.globalAlpha = 1;
  useScreen();
  drawSpace(ctx, camera);

  useWorld();
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, DISC.radius, 0, TAU);
  ctx.fillStyle = seaColour(ctx);
  ctx.fill();
  ctx.clip();
  drawGrid(ctx, px);
  drawBorders(ctx, art, px);
  drawMachine(ctx, scene.time, px);
  const near = art.islands.filter((a) => inView(camera, a.island, a.island.reach + 120));
  drawDepths(ctx, near, px);
  drawFlow(ctx, art.world, scene, px);
  drawWake(ctx, scene.wake, px);
  drawLand(ctx, near, px);
  ctx.restore();

  useWorld();
  drawRim(ctx, scene, px);
  drawShip(ctx, art.world, scene);

  useScreen();
  drawNames(ctx, art, scene, near);
}

function drawSpace(ctx: CanvasRenderingContext2D, camera: Camera): void {
  ctx.fillStyle = SPACE;
  ctx.fillRect(0, 0, camera.width, camera.height);
  ctx.fillStyle = PAPER;
  for (let i = 0; i < 160; i++) {
    ctx.globalAlpha = 0.15 + scatter(i, 3, 9) * 0.5;
    const size = scatter(i, 4, 9) > 0.85 ? 2 : 1;
    ctx.fillRect(scatter(i, 1, 9) * camera.width, scatter(i, 2, 9) * camera.height, size, size);
  }
  ctx.globalAlpha = 1;
}

function seaColour(ctx: CanvasRenderingContext2D): CanvasGradient {
  const sea = ctx.createRadialGradient(0, 0, 0, 0, 0, DISC.radius);
  sea.addColorStop(0, "#ece2c6");
  sea.addColorStop(0.55, "#dcdfc8");
  sea.addColorStop(0.86, "#b5cec4");
  sea.addColorStop(1, "#74aeac");
  return sea;
}

function drawGrid(ctx: CanvasRenderingContext2D, px: number): void {
  ctx.strokeStyle = INK;
  ctx.globalAlpha = 0.11;
  ctx.lineWidth = px;
  ctx.beginPath();
  for (let r = 2000; r < DISC.radius; r += 2000) {
    ctx.moveTo(r, 0);
    ctx.arc(0, 0, r, 0, TAU);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    ctx.moveTo(Math.cos(a) * 2000, Math.sin(a) * 2000);
    ctx.lineTo(Math.cos(a) * DISC.radius, Math.sin(a) * DISC.radius);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawBorders(ctx: CanvasRenderingContext2D, art: ChartArt, px: number): void {
  ctx.strokeStyle = RED;
  ctx.globalAlpha = 0.3;
  ctx.lineWidth = 1.1 * px;
  ctx.setLineDash([9 * px, 7 * px]);
  ctx.stroke(art.borders);
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

/** Whatever is under the hub, showing through the chart as light. */
function drawMachine(ctx: CanvasRenderingContext2D, time: number, px: number): void {
  ctx.strokeStyle = GLOW;
  for (let i = 0; i < 4; i++) {
    const r = ISLANDS.hubSize * (1.4 + i * 0.27);
    const spin = time * (i % 2 ? -0.012 : 0.018);
    ctx.globalAlpha = 0.3 + 0.2 * Math.sin(time * 0.5 + i * 1.3);
    ctx.lineWidth = Math.max(1.4 * px, i === 2 ? 14 : 5);
    ctx.beginPath();
    const teeth = 5 + i * 3;
    for (let t = 0; t < teeth; t++) {
      const a = spin + (t / teeth) * TAU;
      ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.arc(0, 0, r, a, a + (TAU / teeth) * 0.66);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawDepths(ctx: CanvasRenderingContext2D, near: IslandArt[], px: number): void {
  if (px > 1 / 0.09) return;
  ctx.strokeStyle = INK;
  ctx.lineWidth = px;
  for (const { depths } of near)
    depths.forEach((path, i) => {
      ctx.globalAlpha = 0.3 - i * 0.09;
      ctx.stroke(path);
    });
  ctx.globalAlpha = 1;
}

/** Short moving strokes: ink for wind everywhere, light for current where it is strong. */
function drawFlow(
  ctx: CanvasRenderingContext2D,
  world: World,
  { camera, time }: Scene,
  px: number,
): void {
  // Spacing doubles as you zoom out, so marks stay put instead of sliding with the zoom.
  const gap = 2 ** Math.round(Math.log2(120 * px));
  const halfW = (camera.width / 2) * px + gap;
  const halfH = (camera.height / 2) * px + gap;
  ctx.lineCap = "round";
  for (let i = Math.floor((camera.x - halfW) / gap); i * gap < camera.x + halfW; i++)
    for (let j = Math.floor((camera.y - halfH) / gap); j * gap < camera.y + halfH; j++) {
      const spot = { x: (i + scatter(i, j, 1)) * gap, y: (j + scatter(i, j, 2)) * gap };
      if (Math.hypot(spot.x, spot.y) > DISC.radius) continue;

      const wind = windAt(world.wind, spot, time);
      const w = (time * 0.24 + scatter(i, j, 3)) % 1;
      ctx.strokeStyle = INK;
      ctx.globalAlpha = Math.sin(w * Math.PI) * 0.34;
      ctx.lineWidth = 1.2 * px;
      stroke(ctx, spot, wind.to, (w - 0.5) * 90 * px, 30 * wind.strength * px);

      const current = currentAt(spot);
      const speed = Math.hypot(current.x, current.y);
      if (speed < 7) continue;
      const c = (time * 0.4 + scatter(i, j, 4)) % 1;
      const from = { x: spot.x + gap / 2, y: spot.y + gap / 2 };
      ctx.strokeStyle = FOAM;
      ctx.globalAlpha = Math.sin(c * Math.PI) * Math.min(0.85, speed / 45);
      ctx.lineWidth = 2 * px;
      const length = Math.min(70, 12 + speed * 0.6) * px;
      stroke(ctx, from, Math.atan2(current.y, current.x), (c - 0.5) * 110 * px, length);
    }
  ctx.globalAlpha = 1;
}

function stroke(
  ctx: CanvasRenderingContext2D,
  at: Vec,
  angle: number,
  along: number,
  length: number,
): void {
  const x = Math.cos(angle);
  const y = Math.sin(angle);
  ctx.beginPath();
  ctx.moveTo(at.x + x * along, at.y + y * along);
  ctx.lineTo(at.x + x * (along + length), at.y + y * (along + length));
  ctx.stroke();
}

function drawWake(ctx: CanvasRenderingContext2D, wake: readonly Vec[], px: number): void {
  ctx.strokeStyle = FOAM;
  for (let i = 1; i < wake.length; i++) {
    const a = wake[i - 1] as Vec;
    const b = wake[i] as Vec;
    const age = i / wake.length;
    ctx.globalAlpha = age * 0.7;
    ctx.lineWidth = Math.max(1.5 * px, 4 + (1 - age) * 14);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawLand(ctx: CanvasRenderingContext2D, near: IslandArt[], px: number): void {
  for (const { coast, hills } of near) {
    ctx.fillStyle = LAND;
    ctx.fill(coast);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2 * px;
    ctx.stroke(coast);
    if (px > 1 / 0.09) continue;
    ctx.lineWidth = px;
    ctx.globalAlpha = 0.32;
    for (const hill of hills) ctx.stroke(hill);
    ctx.globalAlpha = 1;
  }
}

/** The edge, and the sea going over it. */
function drawRim(ctx: CanvasRenderingContext2D, { camera, time }: Scene, px: number): void {
  const reach = Math.hypot(camera.width, camera.height) * 0.5 * px;
  const middle = Math.hypot(camera.x, camera.y);
  if (middle + reach < DISC.radius - 100) return;

  const gap = Math.max(26, 4 * px) / DISC.radius;
  const slots = Math.floor(TAU / gap);
  const spread = middle < 1 ? Math.PI : Math.min(Math.PI, (reach * 1.3) / DISC.radius);
  const facing = Math.atan2(camera.y, camera.x);
  ctx.strokeStyle = "#8cc4c0";
  ctx.lineWidth = Math.max(1.4 * px, 6);
  for (let s = 0; s < slots; s++) {
    const angle = (s / slots) * TAU;
    if (middle > 1 && reach < DISC.radius && Math.abs(wrap(angle - facing)) > spread) continue;
    const fall = (time * 0.35 + scatter(s, 0, 5)) % 1;
    const from = DISC.radius + fall * 420;
    ctx.globalAlpha = (1 - fall) * 0.7;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * from, Math.sin(angle) * from);
    const to = from + 60 + 130 * scatter(s, 1, 5);
    ctx.lineTo(Math.cos(angle) * to, Math.sin(angle) * to);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = FOAM;
  ctx.lineWidth = Math.max(2.5 * px, 22);
  ctx.beginPath();
  ctx.arc(0, 0, DISC.radius, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawShip(
  ctx: CanvasRenderingContext2D,
  world: World,
  { ship, camera, time }: Scene,
): void {
  const size = Math.max(1.5, 0.62 / camera.zoom);
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.heading);
  ctx.scale(size, size);
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;

  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.moveTo(19, 0);
  ctx.quadraticCurveTo(8, -8.5, -14, -6.5);
  ctx.lineTo(-14, 6.5);
  ctx.quadraticCurveTo(8, 8.5, 19, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#d9b98a";
  ctx.beginPath();
  ctx.ellipse(-3, 0, 8.5, 3.6, 0, 0, TAU);
  ctx.fill();

  // The boom swings away from the wind: nearly fore-and-aft going upwind, square running before it.
  const wind = windAt(world.wind, ship, time);
  const toWind = wrap(wind.to - ship.heading);
  const offWind = Math.PI - Math.abs(toWind);
  const boom = Math.PI - Math.sign(Math.sin(toWind) || 1) * (0.15 + (offWind / Math.PI) * 1.25);
  const length = [9, 15, 22][ship.sail] as number;
  const mast = { x: 4, y: 0 };
  const end = { x: mast.x + Math.cos(boom) * length, y: mast.y + Math.sin(boom) * length };
  if (ship.sail > 0) {
    const belly = 3 + ship.sail * 3;
    ctx.fillStyle = "#fffaf0";
    ctx.beginPath();
    ctx.moveTo(mast.x, mast.y);
    ctx.quadraticCurveTo(
      (mast.x + end.x) / 2 + Math.cos(toWind) * belly,
      (mast.y + end.y) / 2 + Math.sin(toWind) * belly,
      end.x,
      end.y,
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(mast.x, mast.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(mast.x, mast.y, 1.8, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawNames(
  ctx: CanvasRenderingContext2D,
  art: ChartArt,
  scene: Scene,
  near: IslandArt[],
): void {
  const { camera } = scene;
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.strokeStyle = PAPER;
  const write = (text: string, x: number, y: number) => {
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 4;
    ctx.strokeText(text, x, y);
    ctx.globalAlpha = 1;
    ctx.fillText(text, x, y);
  };

  const home = art.world.islands.find((i) => i.id === scene.home);
  if (home && inView(camera, home, home.reach)) drawFlag(ctx, toScreen(camera, home));

  ctx.fillStyle = INK;
  if (camera.zoom >= NAMES_ZOOM) {
    ctx.font = `italic 16px ${SERIF}`;
    for (const { island } of near) {
      const s = toScreen(camera, island);
      write(island.name, s.x, s.y + coastRadius(island, Math.PI / 2) * camera.zoom + 24);
    }
    return;
  }
  ctx.font = `italic 13px ${SERIF}`;
  for (const region of art.world.regions) {
    const s = toScreen(camera, region);
    const lines = twoLines(region.name);
    const top = s.y + 4 - (lines.length - 1) * 7 + (region.ring === "hub" ? 34 : 0);
    lines.forEach((line, i) => {
      write(line, s.x, top + i * 14);
    });
  }
}

/** Break a long name near its middle. */
function twoLines(name: string): string[] {
  if (name.length < 14) return [name];
  const words = name.split(" ");
  let best = [name];
  let bestLength = name.length;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const longest = Math.max(...lines.map((l) => l.length));
    if (longest < bestLength) {
      best = lines;
      bestLength = longest;
    }
  }
  return best;
}

function drawFlag(ctx: CanvasRenderingContext2D, at: Vec): void {
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.moveTo(at.x, at.y - 20);
  ctx.lineTo(at.x + 13, at.y - 15);
  ctx.lineTo(at.x, at.y - 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillRect(at.x - 1, at.y - 21, 2, 21);
}
