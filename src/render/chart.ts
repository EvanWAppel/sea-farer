import { BIRCH, OLD_MAN } from "../content/contacts";
import { EDGE_ART, NO_BOTTOM, SOUNDINGS } from "../content/depth-art";
import { LOG_DRIFT, RUNOFF } from "../content/drawing";
import { HULLS } from "../content/hulls";
import type { PowerId } from "../content/powers";
import { PORT } from "../content/seas/finders-words";
import { chart as HOURS } from "../content/seas/small-hours-words";
import { print as block, HILT } from "../content/seas/up-to-the-hilt";
import { CONTINENT } from "../content/tales";
import { SURVEY } from "../content/text";
import { DAY_SECONDS, DAYLIGHT, type Depth, DISC, ISLANDS, SITES } from "../content/tuning";
import { CLAY } from "../content/ur-gamesh";
import { LABEL, VIEW } from "../content/view";
import { MAPPED } from "../content/weather-art";
import { selectedVessel } from "../sim/convoy";
import { forecast, reachableWaters } from "../sim/deeps";
import { depthAt, draftOf, watersOf } from "../sim/depths";
import { currentAt } from "../sim/fields";
import { type Game, secondsOf } from "../sim/game";
import { dist, TAU, type Vec, wrap } from "../sim/geometry";
import { windOver } from "../sim/handling";
import { depotOn } from "../sim/holdings";
import { fullness } from "../sim/industry";
import { questOn } from "../sim/quests";
import { bandOf, controlled } from "../sim/regions";
import { currentShare } from "../sim/relics";
import type { Ship } from "../sim/sailing";
import { moodOf } from "../sim/sites";
import type { Boat } from "../sim/state";
import { ending, isBurned } from "../sim/temples";
import { fitness } from "../sim/waterway";
import { coastRadius, type Island, islandById, regionAt, type World } from "../sim/world";
import { drawAfterglow, drawBlast } from "./afterglow";
import { drawAsylum } from "./asylum";
import { type Bands, bandsOf, drawBands, drawEdges, type Hull, isByEdge } from "./bands";
import { drawDrift, drawRivers } from "./birch";
import { drawMarket } from "./bleeding-edge";
import { drawBlockades, linesOfGuard } from "./blockade";
import { drawBlueMurder } from "./blue-murder";
import {
  chartShip,
  drawBoatFlags,
  drawBoatNames,
  drawBoats,
  drawFlagshipName,
  drawShip,
} from "./boats";
import { drawBeam } from "./breathes-out";
import { type Camera, inView, toScreen } from "./camera";
import { drawCaptainNames, drawCaptains, drawRoutes } from "./captains";
import { borders, cutToDisc, onDisc, regionCells } from "./cells";
import {
  carving,
  clayName,
  clayOf,
  drawCarving,
  drawClay,
  drawPlates,
  drawTemple,
  platesOf,
} from "./clay";
import { drawEdgeMarks, drawEdgeWaters, drawPassing } from "./edge";
import { drawCompany } from "./finders-keepers";
import { quilt } from "./fixing-to";
import { drawBrick } from "./free-frunkle";
import { drawGreenwood } from "./greenwood";
import { drawHamlets } from "./hamlets";
import { groundOf } from "./height";
import {
  drawContours,
  drawHachures,
  drawSpot,
  type Hills,
  hillsOf,
  keepClear,
  needsRoom,
  showsHills,
} from "./hills";
import { drawHoldings, drawPennant, drawRealm } from "./holdings";
import { drawHome } from "./home";
import { drawHubMark } from "./hub";
import { drawSitePictures } from "./illustrations";
import { drawVice } from "./inherent-vice";
import { FOAM, forShow, GLOW, INK, lettering, look, NIGHT, PAPER, RED, SERIF, SPACE } from "./ink";
import { drawForm, formName } from "./kopekiya";
import { drawLandmarks, hearsayOf, writeHearsay } from "./landmarks";
import { Layer, Sliding, Steady } from "./layer";
import { drawFlag, drawHarbour, drawQuest, drawSite } from "./marks";
import { manuscript } from "./much-obliged";
import {
  type Box,
  firstLine,
  type IslandLayout,
  type IslandName,
  islandLabel,
  islandNames,
  leader,
  nameBoxes,
  type SeaName,
} from "./names";
import { drawQuays, quarterKey } from "./neighbours";
import { drawNeon } from "./neon";
import { drawNetwork } from "./network";
import { drawMourning, mourningName } from "./not-amused";
import { drawJoin } from "./over-my-dead-body";
import { forgetVessels } from "./paint";
import { drawTender } from "./pleasure";
import { drawFleets, drawOwners, type Realms, realmsSeen } from "./powers";
import { drawRunoff, runoffAt } from "./runoff";
import { scatter } from "./scatter";
import { drawSeaOrnaments } from "./seaOrnaments";
import { drawSettlements } from "./settlements";
import { drawSeals, type Marked } from "./signs";
import { calendar, lamplight } from "./small-hours";
import { drawTena, drawVisitors } from "./tena";
import { chartDepth, poster, soundings, surveyKey } from "./the-united";
import { clearingsOn, drawThemePictures, landOf, themeOf, washesIn } from "./themes";
import { drawHilt } from "./up-to-the-hilt";
import { drawWeather, forgetWeather } from "./weather";

interface IslandArt {
  island: Island;
  carving: ReturnType<typeof carving>;
  /** The colour of its ground: the paper, under the wash of its region's theme. */
  land: string;
  coast: Path2D;
  /** The same with fewer corners, for when it is a few pixels wide. */
  speck: Path2D;
  depths: Path2D[];
  /** Worked out when it is first near enough to show. */
  hills: Hills | null;
}

/** A border between two regions, and a circle around it. */
interface BorderArt {
  path: Path2D;
  middle: Vec;
  reach: number;
}

/** Shapes that don't change, worked out once per planet. */
export interface ChartArt {
  world: World;
  plates: ReturnType<typeof platesOf>;
  clay: ReturnType<typeof clayOf>;
  borders: BorderArt[];
  blockades: ReturnType<typeof linesOfGuard>;
  /** Where it is how deep. */
  bands: Bands;
  /** The corners of as much of each region as is on the disc, in the order of the planet's regions. */
  regions: Vec[][];
  islands: IslandArt[];
  steady: Steady;
  /** What stands still: the water with every line on it, the land, and on the whole chart the names. */
  sea: Sliding;
  /** Where the moving storm marks separate the borders from the water. */
  lines: WeakMap<CanvasRenderingContext2D, Sliding>;
  land: Sliding;
  names: Layer;
  /** Whose land is whose, over it. */
  flags: Layer;
  labels?: { key: string; names: SeaName[] };
  islandLabels?: { key: string; names: IslandLayout[] };
}

export interface Scene {
  camera: Camera;
  /** The ship as drawn this frame, between two ticks. */
  ship: Ship;
  plotting?: number | null | undefined;
  wake: readonly Vec[];
  /** Other boats in sight, also between two ticks. */
  boats: readonly Boat[];
  game: Game;
  /** Islands to point out, and how much longer for, in seconds. */
  point?: { islands: readonly number[]; left: number } | null;
  /** Device pixels per CSS pixel. */
  dpr: number;
  /** How many times faster than usual the game goes. */
  speed?: number;
}

/** A closed curve around an island, its coast distances changed by `shape`, by way of `every` so many. */
function outline(island: Island, shape: (r: number) => number, every = 1): Path2D {
  const n = Math.floor(island.coast.length / every);
  const at = (i: number): Vec => {
    const angle = ((i % n) / n) * TAU;
    const r = shape(island.coast[(i % n) * every] as number);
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
  const cells = regionCells(world.regions);
  const lines = borders(cells).flatMap((line) => {
    const kept = onDisc(line);
    if (!kept) return [];
    const [a, b] = kept;
    const path = new Path2D();
    path.moveTo(a.x, a.y);
    path.lineTo(b.x, b.y);
    return [{ path, middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, reach: dist(a, b) / 2 }];
  });
  const islands = world.islands.map(
    (island): IslandArt => ({
      island,
      carving: carving(world, island),
      land: landOf(world, island),
      coast: outline(island, (r) => r),
      // A continent is never that small.
      speck: outline(island, (r) => r, island.reach < CONTINENT.size[0] ? 4 : 1),
      depths: [22, 52, 94].map((d) => outline(island, (r) => r * 0.96 + island.reach * 0.04 + d)),
      hills: null,
    }),
  );
  return {
    world,
    plates: platesOf(world, cells),
    clay: clayOf(world, cells),
    borders: lines,
    blockades: linesOfGuard(world, cells),
    bands: bandsOf(world),
    regions: cells.map(cutToDisc),
    islands,
    steady: new Steady(),
    sea: new Sliding(),
    lines: new WeakMap(),
    land: new Sliding(),
    names: new Layer(),
    flags: new Layer(),
  };
}

/**
 * Forget every picture that was kept, and have the next frame paint all of it. When a computer resets
 * its graphics, whatever was on a canvas is gone, and nothing about the game has changed to say so.
 */
export function forgetPictures(ctx: CanvasRenderingContext2D, art: ChartArt): void {
  for (const layer of [art.sea, art.land, art.names, art.flags]) layer.forget();
  art.lines.delete(ctx);
  forgetWeather(ctx);
  forgetVessels(ctx);
}

/** Return the CSS offset and the exact view and flagship used for the overlay and picking. */
export function drawChart(ctx: CanvasRenderingContext2D, art: ChartArt, given: Scene) {
  const { dpr, game } = given;
  const { camera, off } = art.steady.aim(given.camera, dpr);
  const scene = { ...given, camera };
  // Game time, so everything that moves stops when the game is paused.
  const time = secondsOf(game);
  const show = forShow(time);
  const px = 1 / camera.zoom; // one screen pixel, in world units

  const useScreen = (to = ctx) => to.setTransform(dpr, 0, 0, dpr, 0, 0);
  const useWorld = (to = ctx, cam = camera) => {
    const k = dpr * cam.zoom;
    const middle = { x: (dpr * cam.width) / 2, y: (dpr * cam.height) / 2 };
    to.setTransform(k, 0, 0, k, middle.x - cam.x * k, middle.y - cam.y * k);
  };
  const inside = (cam: Camera) =>
    art.islands.filter(({ island }) => island.seen && inView(cam, island, island.reach + 120));

  ctx.globalAlpha = 1;
  useScreen();
  if (showsRim(camera)) drawSpace(ctx, camera, off);

  const realms = realmsSeen(game);
  const ours = controlled(game);
  const seen = game.world.islands.reduce((n, i) => n + Number(i.seen), 0);
  const key = [
    ...Object.values(look),
    seen,
    ours,
    ...realms.regions.map((by) => by.join("+")),
  ].join();
  const whole = camera.zoom < VIEW.zoom.regions;
  const captain = game.captains.find((c) => c.id === given.plotting);
  const vessel = selectedVessel(game, captain);
  const hull = hullOf(game.world, vessel, whole);
  const reach = art.bands.shelves.map(({ rule }) => Number(hull.reached?.has(rule) ?? true));
  const known = game.world.sites.reduce((n, s) => n + Number(s.known), 0);
  const seaKey = [
    key,
    known,
    hull.name,
    hull.fitness,
    ...reach,
    quarterKey(game),
    surveyKey(game),
  ].join();
  const marks = camera.zoom < MAPPED.full;
  const lines = (to: CanvasRenderingContext2D, cam: Camera) =>
    drawWaterLines(to, art, cam, inside(cam), game, hull, vessel, () =>
      drawRealm(to, art.regions, ours, realms.regions, px),
    );
  art.sea.draw(ctx, seaKey, camera, dpr, (to, cam) => {
    useWorld(to, cam);
    drawWater(to, art, cam, game, hull);
    if (!marks) lines(to, cam);
  });
  useWorld();
  if (marks) {
    drawWeather(ctx, scene, [], time, px, "marks", art.clay?.path);
    // Like the sky, keep its overlay for this canvas while the chart stands still.
    let overlay = art.lines.get(ctx);
    if (!overlay) {
      overlay = new Sliding();
      art.lines.set(ctx, overlay);
    }
    overlay.draw(ctx, seaKey, camera, dpr, (to, cam) => {
      useWorld(to, cam);
      lines(to, cam);
    });
  }
  ctx.save();
  if (showsRim(camera)) {
    ctx.beginPath();
    ctx.arc(0, 0, DISC.radius, 0, TAU);
    ctx.clip();
  }
  drawMachine(ctx, show, px);
  drawLitWater(ctx, scene, show);
  drawFlow(ctx, scene, show, px);
  drawEdgeWaters(ctx, scene, time, px);
  if (camera.zoom >= VIEW.zoom.regions) {
    const birch = game.world.islands.find((i) => i.name === BIRCH);
    if (birch && inView(camera, birch, birch.reach + LOG_DRIFT.reach)) drawDrift(ctx, birch, show);
  }
  poster(ctx, game, camera);
  drawWake(ctx, scene.wake, px);
  ctx.restore();
  // Near enough, some of a hill gives way to whatever else is drawn there.
  const drawn = needsRoom(camera.zoom) ? [known, ...game.holdings.map((h) => h.island)] : [];
  art.land.draw(ctx, [key, ...game.claims.burned, ...drawn].join(), camera, dpr, (to, cam) => {
    useWorld(to, cam);
    drawLand(
      to,
      inside(cam).filter((a) => a.island.name !== PORT),
      game,
      cam.zoom,
    );
  });
  useWorld();
  // Under the night, like the land they stand on, and under every mark and flag.
  drawThemePictures(ctx, game, camera, px);
  drawHilt(ctx, game, camera);
  drawSitePictures(ctx, game.world, camera, px, (site) => washesIn(game.world, site));
  drawSettlements(ctx, game, camera, px);
  drawHome(ctx, game, camera, px);
  drawHamlets(ctx, game, camera, time);
  drawQuays(ctx, game, camera);
  drawBlueMurder(ctx, game, camera, show);
  manuscript(ctx, game, camera, show);
  if (art.clay && game.claims.burned.length && camera.zoom >= VIEW.zoom.islands) {
    const result = ending(game);
    for (const { carving, island } of inside(camera))
      if (carving) drawTemple(ctx, island, carving, isBurned(game, island.id), result, show, px);
  }
  if (camera.zoom >= VIEW.zoom.islands) drawTena(ctx, game, camera, show);
  drawSpots(ctx, inside(camera), game, px);
  if (camera.zoom >= VIEW.zoom.islands)
    for (const { island } of inside(camera)) drawBrick(ctx, game, island, px);
  drawPassing(ctx, scene, time, px);
  if (camera.zoom > VIEW.zoom.islands)
    drawWeather(ctx, scene, inside(camera), time, px, "detail", art.clay?.path);
  drawGreenwood(ctx, game, camera);
  drawTender(ctx, game, camera);
  drawNight(ctx, time, game);
  quilt(ctx, art.plates, scene);
  drawMarket(ctx, art, scene, show);
  drawVice(ctx, art, scene, show);
  calendar(ctx, art, game, camera);
  drawCompany(ctx, art, game, camera);
  drawForm(ctx, game, art, camera, show);
  drawBeam(ctx, art, game, camera, show);

  // Lit after dark, beneath every mark, label and ship the player can act on.
  useScreen();
  const neon = drawNeon(ctx, game, camera);
  useWorld();
  drawAfterglow(ctx, scene);
  drawAsylum(ctx, scene);
  drawMourning(ctx, art, scene);
  drawRim(ctx, scene, show, px);
  drawBlockades(ctx, game, camera, art.blockades);
  soundings(ctx, game, camera);
  drawReach(ctx, scene, px);
  useScreen();
  drawNetwork(ctx, game, camera);
  const regions = camera.zoom < VIEW.zoom.islands;
  const labelKey = [camera.width, camera.height, camera.x, camera.y, camera.zoom, look.text].join();
  if (regions && art.labels?.key !== labelKey)
    art.labels = { key: labelKey, names: nameBoxes(ctx, art.world, camera) };
  const names = regions ? (art.labels?.names ?? []) : [];
  const islands = whole && !regions ? islandLabels(ctx, art, camera) : [];
  const labels = regions ? names : islands;
  drawSites(ctx, scene, time, labels);
  const shown = chartShip(ctx, scene.ship, camera, labels);
  useWorld();
  drawVisitors(ctx, game, scene.ship, camera);
  drawBoats(ctx, scene.boats, game, camera);
  drawShip(ctx, shown, game, camera.zoom, scene.ship.drive);
  drawJoin(ctx, art, game, camera);

  useScreen();
  if (whole) drawRoutes(ctx, game, camera);
  drawFleets(ctx, game, camera, scene.boats);
  const size = { ...camera, dpr };
  const all = `${Object.values(size)} ${key} ${[...realms.owners].join()}`;
  art.flags.draw(ctx, all, size, (to) => {
    useScreen(to);
    drawOwners(to, game, realms, camera, whole);
    if (regions) drawHolders(to, names, realms.regions, ours);
  });
  drawEdgeMarks(ctx, scene, time, whole, labels);
  if (whole) drawHubMark(ctx, game, camera, time);
  if (regions) {
    const flagged = [
      game.region,
      ...game.trades.map(({ to }) => to),
      ...game.holdings.map((h) => h.island),
      ...game.world.landmarks.map((l) => l.island),
    ];
    art.names.draw(ctx, `${all} ${flagged}`, size, (to) => {
      useScreen(to);
      drawNames(to, art, scene, inside(camera), realms, names, islands);
    });
  } else drawNames(ctx, art, scene, inside(camera), realms, names, islands);
  drawLandmarks(ctx, game, camera, whole, names);
  drawHoldings(ctx, scene, whole);
  drawStores(ctx, scene);
  drawCaptains(ctx, game, camera, scene.boats, whole);
  drawBoatFlags(ctx, scene.boats, camera);
  drawBoatNames(ctx, scene.boats, camera, game);
  if (!whole) drawCaptainNames(ctx, game, camera, scene.boats);
  drawFlagshipName(ctx, shown, game, camera, labels);
  if (shown !== scene.ship) {
    const at = toScreen(camera, scene.ship);
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.arc(at.x, at.y, LABEL.pin, 0, TAU);
    ctx.fill();
  }
  drawBlast(ctx, scene);
  return { ...off, camera, shown, neon };
}

/** What the sea is to the ship: on the whole chart, how far it can get as well. */
function hullOf(world: Game["world"], ship: Ship, whole: boolean): Hull {
  const draft = draftOf(ship);
  const reached = whole ? reachableWaters(world, ship) : null;
  return { fitness: fitness(ship), draft, name: HULLS[ship.kind].name, reached };
}

/** Shelf to shelf, with a break in the line for the rating. */
function drawCrossings(
  ctx: CanvasRenderingContext2D,
  game: Game,
  vessel: Ship,
  reached: NonNullable<Hull["reached"]>,
  px: number,
) {
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = INK;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.font = lettering(EDGE_ART.words.size * px);
  for (const c of watersOf(game.world).legs) {
    const { start, end, from, to, roughness, length } = c;
    const open = reached.has(from) && reached.has(to) && forecast(game.world, vessel, c) !== "back";
    ctx.lineWidth = px * EDGE_ART.deep.wide;
    ctx.globalAlpha = open ? 1 : EDGE_ART.faint.ink;
    ctx.setLineDash(open ? [] : EDGE_ART.faint.dash.map((n) => n * px));
    const x = (start.x + end.x) / 2,
      y = (start.y + end.y) / 2;
    const gap = Math.min(0.5, (EDGE_ART.words.size * px) / length);
    const dx = (end.x - start.x) * gap,
      dy = (end.y - start.y) * gap;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(x - dx, y - dy);
    ctx.moveTo(x + dx, y + dy);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    // Some fall on a sea's painted border.
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
    ctx.lineJoin = "round";
    ctx.lineWidth = 5 * px;
    ctx.strokeStyle = PAPER;
    ctx.strokeText(String(roughness), x, y);
    ctx.restore();
    ctx.fillText(String(roughness), x, y);
  }
  ctx.restore();
}

/** The water, and everything on it that never moves. */
function drawWater(
  ctx: CanvasRenderingContext2D,
  art: ChartArt,
  camera: Camera,
  game: Game,
  hull: Hull,
): void {
  const px = 1 / camera.zoom;
  ctx.save();
  drawBands(ctx, art.bands, camera, hull);
  drawClay(ctx, art.clay, camera);
  drawPlates(ctx, art.plates, camera, game);
  for (const island of game.world.islands) {
    if (runoffAt(island) && inView(camera, island, island.reach + RUNOFF.reach))
      drawRunoff(ctx, island);
  }
  // These stop at the rim by themselves. Clipped, they take longer than anything else on the chart.
  drawGrid(ctx, px);
  ctx.restore();
}

function drawWaterLines(
  ctx: CanvasRenderingContext2D,
  art: ChartArt,
  camera: Camera,
  near: IslandArt[],
  game: Game,
  hull: Hull,
  vessel: Ship,
  realm: () => void,
): void {
  const px = 1 / camera.zoom;
  ctx.save();
  realm();
  const ornaments = drawSeaOrnaments(ctx, game.world, camera);
  drawBorders(ctx, art, camera, px);
  drawEdges(ctx, art.bands, camera, hull);
  if (hull.reached) drawCrossings(ctx, game, vessel, hull.reached, px);
  if (showsRim(camera)) {
    ctx.beginPath();
    ctx.arc(0, 0, DISC.radius, 0, TAU);
    ctx.clip();
  }
  drawDepths(
    ctx,
    near.filter((a) => a.island.name !== PORT),
    px,
  );
  drawSoundings(ctx, { camera, game }, art.bands, px, ornaments);
  ctx.restore();
}

function drawSpace(ctx: CanvasRenderingContext2D, camera: Camera, off: Vec): void {
  ctx.fillStyle = SPACE;
  ctx.fillRect(0, 0, camera.width, camera.height);
  // The stars don't go by with the sea, so they are moved back by what everything is moved.
  ctx.translate(-off.x, -off.y);
  ctx.fillStyle = PAPER;
  for (let i = 0; i < 160; i++) {
    ctx.globalAlpha = 0.15 + scatter(i, 3, 9) * 0.5;
    const size = scatter(i, 4, 9) > 0.85 ? 2 : 1;
    ctx.fillRect(scatter(i, 1, 9) * camera.width, scatter(i, 2, 9) * camera.height, size, size);
  }
  ctx.translate(off.x, off.y);
  ctx.globalAlpha = 1;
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

function drawBorders(
  ctx: CanvasRenderingContext2D,
  art: ChartArt,
  camera: Camera,
  px: number,
): void {
  ctx.strokeStyle = RED;
  ctx.globalAlpha = 0.3;
  ctx.lineWidth = 1.1 * px;
  ctx.setLineDash([9 * px, 7 * px]);
  // Every dash of one costs time, on the screen or off it.
  for (const { path, middle, reach } of art.borders)
    if (inView(camera, middle, reach)) ctx.stroke(path);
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
  { camera, game }: Scene,
  time: number,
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

      const wind = windOver(game, spot);
      const w = (time * 0.24 + scatter(i, j, 3)) % 1;
      ctx.strokeStyle = INK;
      ctx.globalAlpha = Math.sin(w * Math.PI) * 0.34;
      ctx.lineWidth = 1.2 * px;
      stroke(ctx, spot, wind.to, (w - 0.5) * 90 * px, 30 * wind.strength * px);

      const current = currentAt(game.world, spot);
      const speed = Math.hypot(current.x, current.y) * currentShare(game, spot);
      if (speed < 7) continue;
      const c = (time * 0.4 * game.world.slack + scatter(i, j, 4)) % 1;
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
  const tip = { x: at.x + x * (along + length), y: at.y + y * (along + length) };
  ctx.lineTo(tip.x, tip.y);
  if (look.still) {
    // It doesn't go anywhere, so it has to point.
    const barb = length * 0.3;
    for (const side of [-1, 1]) {
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(tip.x - (x - y * side * 0.7) * barb, tip.y - (y + x * side * 0.7) * barb);
    }
  }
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

function drawLand(
  ctx: CanvasRenderingContext2D,
  near: IslandArt[],
  game: Game,
  zoom: number,
): void {
  const px = 1 / zoom;
  const isFar = px > 1 / 0.09;
  for (const art of near) {
    const { island, land, coast, speck } = art;
    const shore = isFar ? speck : coast;
    if (game.world.regions[island.region]?.name === HILT) {
      ctx.fillStyle = block.land;
      ctx.fill(shore);
      ctx.strokeStyle = block.ink;
      ctx.lineWidth = block.outline * px;
      ctx.stroke(shore);
      continue;
    }
    ctx.fillStyle = art.carving ? CLAY.land : land;
    ctx.fill(shore);
    if (art.carving) {
      const replaces = art.carving.view === "ziggurat" || art.carving.view === "shrine";
      if (zoom >= VIEW.zoom.regions && !(replaces && isBurned(game, island.id)))
        drawCarving(ctx, art.carving, px);
    } else if (!isFar && showsHills(island, zoom)) {
      art.hills ??= hillsOf(groundOf(island, themeOf(game.world, island)));
      if (needsRoom(zoom)) keepClear(art.hills, clearingsOn(game, island));
      ctx.translate(island.x, island.y);
      drawContours(ctx, art.hills, px);
      drawHachures(ctx, art.hills, px);
      ctx.translate(-island.x, -island.y);
    }
    ctx.strokeStyle = art.carving ? CLAY.lapis : INK;
    ctx.lineWidth = 2.2 * px;
    ctx.stroke(shore);
    if (zoom >= VIEW.zoom.regions) drawRivers(ctx, island);
  }
}

/** How high the summits are, over whatever grows on them. */
function drawSpots(ctx: CanvasRenderingContext2D, near: IslandArt[], game: Game, px: number): void {
  const named = new Set(game.world.landmarks.map((l) => l.island));
  for (const { island, land, hills } of near) {
    if (!hills || named.has(island.id) || island.name === OLD_MAN) continue;
    ctx.translate(island.x, island.y);
    drawSpot(ctx, hills, land, px);
    ctx.translate(-island.x, -island.y);
  }
}

/** From the middle of the screen to a corner of it, in world units. */
const reachOf = ({ width, height, zoom }: Camera): number => Math.hypot(width, height) / 2 / zoom;

/** Whether the edge could be on the screen, foam and all. */
const showsRim = (camera: Camera): boolean =>
  Math.hypot(camera.x, camera.y) + reachOf(camera) >= DISC.radius - 100;

/** How many steps the foam fades in as it falls. */
const SHADES = 12;

/** The edge, and the sea going over it. */
function drawRim(
  ctx: CanvasRenderingContext2D,
  { camera, game }: Scene,
  time: number,
  px: number,
): void {
  if (!showsRim(camera)) return;
  const reach = reachOf(camera);
  const middle = Math.hypot(camera.x, camera.y);
  const gap = Math.max(26, 4 * px) / DISC.radius;
  const slots = Math.floor(TAU / gap);
  const spread = middle < 1 ? Math.PI : Math.min(Math.PI, (reach * 1.3) / DISC.radius);
  const facing = Math.atan2(camera.y, camera.x);
  // By how faint they are, as a stroke of many lines takes hardly longer than of one.
  const shades = Array.from({ length: SHADES }, () => new Path2D());
  for (let s = 0; s < slots; s++) {
    const angle = (s / slots) * TAU;
    if (middle > 1 && reach < DISC.radius && Math.abs(wrap(angle - facing)) > spread) continue;
    // It goes over no faster than it gets there.
    const fall = (time * 0.35 * game.world.slack + scatter(s, 0, 5)) % 1;
    const from = DISC.radius + fall * 420;
    const to = from + 60 + 130 * scatter(s, 1, 5);
    const path = shades[Math.floor(fall * SHADES)] as Path2D;
    path.moveTo(Math.cos(angle) * from, Math.sin(angle) * from);
    path.lineTo(Math.cos(angle) * to, Math.sin(angle) * to);
  }
  ctx.strokeStyle = "#8cc4c0";
  ctx.lineWidth = Math.max(1.4 * px, 6);
  shades.forEach((path, i) => {
    ctx.globalAlpha = (1 - (i + 0.5) / SHADES) * 0.7;
    ctx.stroke(path);
  });
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = FOAM;
  ctx.lineWidth = Math.max(2.5 * px, 22);
  ctx.beginPath();
  ctx.arc(0, 0, DISC.radius, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** What is written for a depth: a number that goes with it, or that the line ran out. `luck` is from 0 to 1. */
export function soundingAt(depth: Depth, luck: number): string {
  if (depth === "ocean" && luck > 1 - NO_BOTTOM.share) return NO_BOTTOM.text;
  const { from, to } = SOUNDINGS[depth];
  return String(Math.round(from + (to - from) * luck ** 2));
}

/** Depths in fathoms scattered over the sea, as on any chart, and what the surveyors made of it. */
function drawSoundings(
  ctx: CanvasRenderingContext2D,
  { camera, game }: Pick<Scene, "camera" | "game">,
  bands: Bands,
  px: number,
  ornaments: readonly (Vec & { radius: number })[],
): void {
  if (camera.zoom < 0.34) return;
  const GAP = 330;
  const halfW = (camera.width / 2) * px + GAP;
  const halfH = (camera.height / 2) * px + GAP;
  const { islands } = game.world;
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  for (let i = Math.floor((camera.x - halfW) / GAP); i * GAP < camera.x + halfW; i++)
    for (let j = Math.floor((camera.y - halfH) / GAP); j * GAP < camera.y + halfH; j++) {
      if (scatter(i, j, 11) < 0.25) continue;
      const at = {
        x: (i + 0.15 + scatter(i, j, 12) * 0.7) * GAP,
        y: (j + 0.15 + scatter(i, j, 13) * 0.7) * GAP,
      };
      const out = Math.hypot(at.x, at.y) / DISC.radius;
      if (out > 0.97 || out < ISLANDS.hubSize / DISC.radius) continue;
      // Not on land. An island nobody has seen yet mustn't show up as a gap in the numbers either.
      const land = (o: Island) => o.seen && dist(o, at) < o.reach + 60;
      if (islands.some(land)) continue;
      if (ornaments.some((o) => dist(o, at) < o.radius + 30 * px)) continue;
      if (isByEdge(bands, at, EDGE_ART.clear * px)) continue;
      const measured = chartDepth(game, at);
      if (measured === "") continue;
      const noted = !measured && scatter(i, j, 14) < 0.09;
      const depth = depthAt(game.world, at);
      let text = measured ?? soundingAt(depth, scatter(i, j, 15));
      if (noted) {
        const notes = SURVEY[bandOf(regionAt(game.world, at))];
        text = notes[Math.floor(scatter(i, j, 16) * notes.length)] as string;
      }
      ctx.globalAlpha = noted ? 0.62 : SOUNDINGS[depth].ink;
      ctx.font = lettering((noted ? 14 : 12) * px);
      ctx.fillText(text, at.x, at.y);
    }
  ctx.globalAlpha = 1;
}

/** Light under the water, where something is switched on. */
function drawLitWater(ctx: CanvasRenderingContext2D, { camera, game }: Scene, time: number): void {
  for (const site of game.world.sites) {
    if (site.kind !== "glow" || !site.known || site.shutUntil !== null) continue;
    if (!inView(camera, site, SITES.reach)) continue;
    const size = SITES.reach * (0.85 + 0.1 * Math.sin(time * 0.7 + site.id));
    const light = ctx.createRadialGradient(site.x, site.y, 0, site.x, site.y, size);
    light.addColorStop(0, "rgb(31 158 150 / 55%)");
    light.addColorStop(1, "rgb(31 158 150 / 0%)");
    ctx.fillStyle = light;
    ctx.fillRect(site.x - size, site.y - size, size * 2, size * 2);
  }
}

/** Dusk, night and dawn, as a wash over the sea. */
function drawNight(ctx: CanvasRenderingContext2D, time: number, game: Game): void {
  const FADE = 0.06;
  const share = (time / DAY_SECONDS) % 1;
  // Count a night's small hours as the end of the day before, so it runs from dusk to dawn in one go.
  const hour = share < 0.5 ? share + 1 : share;
  const dark = Math.min(1, (hour - DAYLIGHT) / FADE + 0.5, (1 - hour) / FADE + 0.5);
  // The game starts in daylight, not at the end of a night that never was.
  if (dark <= 0 || time < DAY_SECONDS / 2) return;
  ctx.globalAlpha = dark * 0.34;
  ctx.fillStyle = game.ship.gear.includes("bigLamp")
    ? lamplight(ctx, game, NIGHT, HOURS.lamp)
    : NIGHT;
  ctx.beginPath();
  ctx.arc(0, 0, DISC.radius, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** How near to anchor, around the sites close by. */
function drawReach(ctx: CanvasRenderingContext2D, { ship, game }: Scene, px: number): void {
  ctx.lineWidth = 1.5 * px;
  for (const site of game.world.sites) {
    const away = dist(site, ship);
    if (!site.known || site.shutUntil !== null || away > SITES.reach * 4) continue;
    // Unbroken once the ship is near enough.
    ctx.setLineDash(away <= SITES.reach ? [] : [7 * px, 7 * px]);
    ctx.strokeStyle = away <= SITES.reach ? GLOW : INK;
    ctx.globalAlpha = away <= SITES.reach ? 0.9 : 0.3;
    ctx.beginPath();
    ctx.arc(site.x, site.y, SITES.reach, 0, TAU);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

/** Marks for places to work. On the whole chart those that would be behind a name are left out. */
function drawSites(
  ctx: CanvasRenderingContext2D,
  { camera, game }: Scene,
  time: number,
  names: readonly Box[],
): void {
  const size = Math.min(1.5, Math.max(0.42, camera.zoom * 2));
  for (const site of game.world.sites) {
    if (!site.known || !inView(camera, site, 40 / camera.zoom)) continue;
    const at = toScreen(camera, site);
    if (names.some((n) => Math.abs(at.x - n.x) < n.wide / 2 && Math.abs(at.y - n.y) < n.tall / 2))
      continue;
    drawSite(ctx, site.kind, at.x, at.y, size, {
      shut: site.shutUntil !== null,
      bare: site.stock < 1,
      mood: moodOf(site, game),
      time,
    });
  }
}

/** Only clip to the window after every charted island has its place. */
function islandLabels(ctx: CanvasRenderingContext2D, art: ChartArt, camera: Camera) {
  const seen = art.world.islands.filter((i) => i.seen);
  const harbours = new Set(art.world.ports.map((p) => p.island));
  const key = [look.text, ...seen.map((i) => [i.id, harbours.has(i.id)])].join();
  if (art.islandLabels?.key !== key)
    art.islandLabels = { key, names: islandNames(ctx, seen, harbours, art.islandLabels?.names) };
  const labels: IslandName[] = [];
  for (const layout of art.islandLabels.names) {
    const name = islandLabel(layout, camera);
    const { x, y } = name;
    if (
      x + name.wide / 2 < 0 ||
      x - name.wide / 2 > camera.width ||
      y + name.tall / 2 < 0 ||
      y - name.tall / 2 > camera.height
    )
      continue;
    labels.push(name);
  }
  return labels;
}

function drawNames(
  ctx: CanvasRenderingContext2D,
  art: ChartArt,
  scene: Scene,
  near: IslandArt[],
  { owners }: Realms,
  names: readonly SeaName[],
  islands: readonly IslandName[],
): void {
  const { camera, game } = scene;
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.strokeStyle = PAPER;
  const write = (text: string, x: number, y: number, region: number) => {
    if (mourningName(ctx, game, text, x, y, region)) return;
    if (formName(ctx, game, text, x, y, region)) return;
    if (region === art.clay?.sea.id) return clayName(ctx, text, x, y);
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 4;
    ctx.strokeText(text, x, y);
    ctx.globalAlpha = 1;
    ctx.fillText(text, x, y);
  };

  const flag = (id: number, what: "home" | "wanted") => {
    const at = toScreen(camera, islandById(art.world, id));
    drawFlag(ctx, at.x, at.y, what);
  };
  flag(game.home, "home");
  for (const { to } of game.trades) if (to !== null) flag(to, "wanted");

  ctx.fillStyle = INK;
  if (camera.zoom >= VIEW.zoom.islands && camera.zoom < VIEW.zoom.regions) {
    ctx.font = lettering(LABEL.island);
    const height = LABEL.island * look.text;
    for (const box of islands) {
      const { island, anchor } = box;
      if (box.distant) leader(ctx, toScreen(camera, island), box, true);
      write(island.name, box.x + anchor / 2, box.y + height / 3, island.region);
      if (anchor) drawHarbour(ctx, box.x - box.wide / 2 + anchor / 2, box.y, 1);
      const quest = questOn(game, island);
      if (quest) drawQuest(ctx, quest, box.x + box.wide / 2 + LABEL.quest, box.y - height / 2);
      ctx.fillStyle = INK;
    }
    return;
  }
  const harbours = new Set(game.world.ports.map((p) => p.island));
  if (camera.zoom >= VIEW.zoom.regions) {
    ctx.font = lettering(16);
    const drawn = new Set(game.world.landmarks.map((l) => l.island));
    for (const { island } of near) {
      if (drawn.has(island.id)) continue;
      const s = toScreen(camera, island);
      const y = s.y + coastRadius(island, Math.PI / 2) * camera.zoom + 8 + 16 * look.text;
      write(island.name, s.x, y, island.region);
      const wide = ctx.measureText(island.name).width;
      const quest = questOn(game, island);
      if (quest) drawQuest(ctx, quest, s.x + wide / 2 + LABEL.quest, y - 12 * look.text);
      ctx.fillStyle = INK;
      if (!harbours.has(island.id)) continue;
      ctx.fillRect(s.x - wide / 2, y + 5, wide, 1.2);
      drawHarbour(ctx, s.x - wide / 2 - 15, y - 5, 1);
    }
    return;
  }
  const held = new Set([...game.holdings.map((h) => h.island), ...owners.keys()]);
  for (const { island } of near) {
    // From this far out a flag says enough.
    if (!harbours.has(island.id) || held.has(island.id)) continue;
    const s = toScreen(camera, island);
    drawHarbour(ctx, s.x, s.y, 0.8);
  }
  ctx.fillStyle = INK;
  const hearsay = hearsayOf(game);
  const taken: Box[] = [...names];
  const charted = new Set(art.world.islands.filter((i) => i.seen).map((i) => i.region));
  for (const region of art.world.regions) {
    ctx.fillStyle = charted.has(region.id) ? INK : "rgb(43 58 66 / 75%)";
    const box = names[region.id];
    if (!box) continue;
    const { lines, size, x } = box;
    const top = firstLine(box);
    leader(ctx, toScreen(camera, region), box);
    ctx.font = lettering(LABEL.size, "italic", SERIF, size);
    lines.forEach((line, i) => {
      write(line, x, top + i * LABEL.line * size, region.id);
    });
    const said = hearsay.get(region.id);
    if (said) writeHearsay(ctx, said, box, taken, camera);
  }
}

/** Over the names of regions, the signs of whoever controls each. */
function drawHolders(
  ctx: CanvasRenderingContext2D,
  names: readonly SeaName[],
  theirs: readonly (readonly PowerId[])[],
  ours: readonly boolean[],
): void {
  const seals: Marked[] = [];
  for (const box of names) {
    const by = theirs[box.id] ?? [];
    const mine = ours[box.id] ? 1 : 0;
    const x = box.x - (by.length + mine - 1) * 8;
    const y = box.y - box.tall / 2 - LABEL.seal / 2;
    by.forEach((id, i) => {
      seals.push({ by: id, x: x + (i + mine) * 16, y });
    });
    if (!mine) continue;
    ctx.save();
    ctx.translate(x + 5, y + 8);
    ctx.scale(0.72, 0.72);
    drawPennant(ctx);
    ctx.restore();
  }
  drawSeals(ctx, seals, 0.85);
}

export function storeMark(camera: Camera, island: Island): Vec {
  const at = toScreen(camera, island);
  const x = Math.round(at.x + Math.max(5, Math.min(island.reach * camera.zoom * 0.45, 36)));
  const y = Math.round(at.y) - 7;
  return { x, y };
}

/** A small dockside gauge. A capped shelf earns a crossbar, even in monochrome. */
function drawStores(ctx: CanvasRenderingContext2D, { game, camera }: Scene): void {
  ctx.save();
  for (const id of [game.home, ...game.holdings.map((h) => h.island)]) {
    const island = game.world.islands.find((i) => i.id === id);
    if (!island?.seen || !inView(camera, island, island.reach)) continue;
    const depot = depotOn(game, id);
    if (!depot) continue;
    const share = fullness(depot);
    const { x, y } = storeMark(camera, island);
    ctx.fillStyle = PAPER;
    ctx.fillRect(x - 1, y - 1, 10, 17);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = INK;
    ctx.strokeRect(x, y, 8, 15);
    ctx.fillStyle = share === 1 ? RED : GLOW;
    ctx.fillRect(x + 1, y + 14, 6, -13 * share);
    if (share === 1) {
      ctx.fillStyle = INK;
      ctx.fillRect(x - 2, y - 2, 12, 3);
    }
  }
  for (const w of game.wrecks) {
    if (!inView(camera, w, 20 / camera.zoom)) continue;
    const { x, y } = toScreen(camera, w);
    ctx.strokeStyle = RED;
    ctx.fillStyle = PAPER;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 5, y - 5);
    ctx.lineTo(x + 5, y + 5);
    ctx.moveTo(x - 5, y + 5);
    ctx.lineTo(x + 5, y - 5);
    ctx.stroke();
  }
  ctx.restore();
}
