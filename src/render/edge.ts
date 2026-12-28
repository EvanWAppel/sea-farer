import {
  BEASTS,
  ENGINE,
  HAZARDS,
  type HazardKind,
  HUSH,
  LIGHT,
  RELICS,
  type RelicKind,
  VISITOR,
  WAVE,
} from "../content/rim";
import { DAY_SECONDS, SITES, TICKS_PER_SECOND } from "../content/tuning";
import { dist, TAU, type Vec } from "../sim/geometry";
import { going } from "../sim/relics";
import { beamAt, crestOf, type Hazard, tideAt } from "../sim/rim";
import { isRich } from "../sim/sites";
import type { Beast, Game } from "../sim/state";
import { inView, toScreen } from "./camera";
import type { Scene } from "./chart";
import { FOAM, forShow, GLOW, INK, LAND, lettering, look, PAPER, RED, SERIF } from "./ink";
import { nameSizes } from "./names";

type Ctx = CanvasRenderingContext2D;

/** Below this many pixels across, a hazard is only a mark. */
const SMALL = 60;

/** The beasts there is any telling of: seen, or heard by an ear that is listening where they are. */
const told = ({ beasts, world }: Game): Beast[] =>
  beasts.filter((b) => b.known || going(world, "ear", b) !== null);

const only = (beasts: readonly Beast[], kind: Beast["kind"]) =>
  beasts.filter((b) => b.kind === kind);

// ---- In the water, in world units

/** Hazards, and whatever is under the surface. The land goes on top of them. */
export function drawEdgeWaters(ctx: Ctx, { camera, game }: Scene, time: number, px: number): void {
  ctx.lineCap = "round";
  for (const hazard of game.world.hazards) {
    if (!hazard.known || !inView(camera, hazard, hazard.reach)) continue;
    if (hazard.reach * 2 * camera.zoom < SMALL) continue;
    ctx.save();
    ctx.translate(hazard.x, hazard.y);
    WATERS[hazard.kind](ctx, hazard, time, px);
    ctx.restore();
  }
  const beasts = told(game);
  for (const hush of only(beasts, "hush"))
    if (inView(camera, hush, HUSH.reach)) drawHush(ctx, hush, px);
  for (const follower of only(beasts, "follower"))
    if (inView(camera, follower, 160)) drawFollower(ctx, follower, forShow(time));
  ctx.globalAlpha = 1;
}

const WATERS: Record<HazardKind, (ctx: Ctx, hazard: Hazard, time: number, px: number) => void> = {
  /** A long crest that goes nowhere, and how wide the water is that belongs to it. */
  wave(ctx, hazard, time, px) {
    const { reach } = hazard;
    ctx.rotate(crestOf(hazard));
    const crest = (off: number, height: number) => {
      ctx.beginPath();
      for (let s = -reach; s <= reach; s += 24) {
        // It is lower toward its ends.
        const tall = height * Math.cos((s / reach) * (Math.PI / 2));
        ctx.lineTo(
          s,
          off + tall * Math.sin(s / 34 + off) + tall * 0.4 * Math.sin(forShow(time) * 1.3 + s / 90),
        );
      }
      ctx.stroke();
    };
    ctx.strokeStyle = FOAM;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = Math.max(3 * px, 13);
    crest(0, 11);
    ctx.strokeStyle = INK;
    for (const [off, alpha] of [
      [-9, 0.75],
      [16, 0.4],
      [30, 0.25],
    ] as const) {
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 1.6 * px;
      crest(off, 11);
    }
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.2 * px;
    ctx.setLineDash([5 * px, 7 * px]);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-reach, (side * WAVE.wide) / 2);
      ctx.lineTo(reach, (side * WAVE.wide) / 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  },

  /** The beam, and an arrow along its reach to where it will be in a few seconds. */
  light(ctx, hazard, time, px) {
    const { reach } = hazard;
    const beam = beamAt(hazard, time);
    drawReachOf(ctx, reach, px);
    const wedge = (from: number, to: number) => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, reach, from, to);
      ctx.closePath();
    };
    ctx.fillStyle = GLOW;
    ctx.globalAlpha = 0.34;
    wedge(beam - LIGHT.half, beam + LIGHT.half);
    ctx.fill();
    ctx.strokeStyle = GLOW;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 1.5 * px;
    ctx.stroke();
    const SECONDS = 6;
    drawArrow(ctx, reach, beam + LIGHT.half, beam + LIGHT.half + (SECONDS / LIGHT.round) * TAU, px);
    drawLamp(ctx, px);
  },

  /** Arrows the way the water goes, as long as it is strong, and a dial that runs down to when it turns. */
  engine(ctx, hazard, time, px) {
    const { reach } = hazard;
    const tide = tideAt(hazard, time);
    drawReachOf(ctx, reach, px);
    const COUNT = 12;
    ctx.strokeStyle = GLOW;
    ctx.lineWidth = 2 * px;
    ctx.globalAlpha = 0.25 + 0.6 * Math.abs(tide);
    const way = Math.sign(tide);
    const long = reach * (0.06 + 0.16 * Math.abs(tide));
    ctx.beginPath();
    for (let i = 0; i < COUNT; i++) {
      const angle = (i / COUNT) * TAU;
      for (const share of i % 2 ? [0.62] : [0.4, 0.82]) {
        const [x, y] = [Math.cos(angle), Math.sin(angle)];
        const at = (along: number, aside: number) =>
          [x * along - y * aside, y * along + x * aside] as const;
        const middle = reach * share;
        const tip = middle + (way * long) / 2;
        const barb = tip - way * reach * 0.035;
        ctx.moveTo(...at(middle - (way * long) / 2, 0));
        ctx.lineTo(...at(tip, 0));
        ctx.moveTo(...at(barb, reach * 0.025));
        ctx.lineTo(...at(tip, 0));
        ctx.lineTo(...at(barb, -reach * 0.025));
      }
    }
    ctx.stroke();
    const half = ENGINE.round / 2;
    const left = 1 - ((time + hazard.phase * ENGINE.round) % half) / half;
    const dial = Math.max(12 * px, reach * 0.09);
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = PAPER;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3 * px;
    ctx.beginPath();
    ctx.arc(0, 0, dial, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = GLOW;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, dial * 0.8, -Math.PI / 2, -Math.PI / 2 + left * TAU);
    ctx.closePath();
    ctx.fill();
  },
};

/** How far a hazard reaches. */
function drawReachOf(ctx: Ctx, reach: number, px: number): void {
  ctx.strokeStyle = INK;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 1.2 * px;
  ctx.setLineDash([3 * px, 8 * px]);
  ctx.beginPath();
  ctx.arc(0, 0, reach, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawArrow(ctx: Ctx, reach: number, from: number, to: number, px: number): void {
  ctx.beginPath();
  ctx.arc(0, 0, reach, from, to);
  const at = (angle: number, r: number) => [Math.cos(angle) * r, Math.sin(angle) * r] as const;
  const back = to - (10 * px) / reach;
  ctx.moveTo(...at(back, reach - 6 * px));
  ctx.lineTo(...at(to, reach));
  ctx.lineTo(...at(back, reach + 6 * px));
  ctx.stroke();
}

function drawLamp(ctx: Ctx, px: number): void {
  const size = Math.max(7 * px, 26);
  ctx.globalAlpha = 1;
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4 * px;
  ctx.beginPath();
  for (let i = 0; i < 6; i++)
    ctx.lineTo(Math.cos((i / 6) * TAU) * size, Math.sin((i / 6) * TAU) * size);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = GLOW;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.45, 0, TAU);
  ctx.fill();
}

/** Paper showing through where there is no wind to draw. */
function drawHush(ctx: Ctx, { x, y, heading }: Beast, px: number): void {
  const pale = ctx.createRadialGradient(x, y, 0, x, y, HUSH.reach);
  pale.addColorStop(0, "rgb(239 228 201 / 62%)");
  pale.addColorStop(0.75, "rgb(239 228 201 / 42%)");
  pale.addColorStop(1, "rgb(239 228 201 / 0%)");
  ctx.globalAlpha = 1;
  ctx.fillStyle = pale;
  ctx.fillRect(x - HUSH.reach, y - HUSH.reach, HUSH.reach * 2, HUSH.reach * 2);
  ctx.save();
  ctx.translate(x, y);
  drawReachOf(ctx, HUSH.reach, px);
  // Where it is off to.
  ctx.rotate(heading);
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.moveTo(HUSH.reach + 8 * px, -8 * px);
  ctx.lineTo(HUSH.reach + 20 * px, 0);
  ctx.lineTo(HUSH.reach + 8 * px, 8 * px);
  ctx.stroke();
  ctx.restore();
}

/** Something large, a little way down. */
function drawFollower(ctx: Ctx, { x, y, heading }: Beast, time: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.fillStyle = INK;
  ctx.globalAlpha = 0.36;
  const sway = (at: number) => Math.sin(time * 1.6 - at / 32) * (at < 0 ? -at / 9 : 0);
  ctx.beginPath();
  ctx.moveTo(74, 0);
  ctx.quadraticCurveTo(48, -30, -10, -19 + sway(-10));
  ctx.quadraticCurveTo(-70, -9 + sway(-70), -118, -22 + sway(-118));
  ctx.quadraticCurveTo(-104, sway(-104), -118, 22 + sway(-118));
  ctx.quadraticCurveTo(-70, 9 + sway(-70), -10, 19 + sway(-10));
  ctx.quadraticCurveTo(48, 30, 74, 0);
  ctx.fill();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = GLOW;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(50, side * 10, 3.4, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ---- The island that isn't, in world units, over the sea and under the night

export function drawPassing(
  ctx: Ctx,
  { camera, game, ship }: Scene,
  time: number,
  px: number,
): void {
  for (const island of only(told(game), "visitor")) {
    if (!inView(camera, island, SITES.reach)) continue;
    const left = (island.until - game.tick) / TICKS_PER_SECOND / DAY_SECONDS;
    // It is less and less there toward dusk.
    const solid = 0.35 + 0.6 * Math.min(1, left / (VISITOR.warns * 2));
    const coast = (share: number) => {
      ctx.beginPath();
      for (let i = 0; i <= 32; i++) {
        const angle = (i / 32) * TAU;
        const bend =
          0.13 * Math.sin(3 * angle + island.id) + 0.07 * Math.sin(5 * angle + forShow(time) * 0.4);
        const r = VISITOR.size * share * (0.85 + bend);
        ctx.lineTo(island.x + Math.cos(angle) * r, island.y + Math.sin(angle) * r);
      }
      ctx.closePath();
    };
    ctx.globalAlpha = solid;
    ctx.fillStyle = LAND;
    coast(1);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2 * px;
    ctx.setLineDash([11 * px, 5 * px]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = solid * 0.4;
    ctx.lineWidth = px;
    for (const share of [0.7, 0.42]) {
      coast(share);
      ctx.stroke();
    }
    const inReach = dist(island, ship) <= SITES.reach;
    ctx.strokeStyle = inReach ? GLOW : INK;
    ctx.globalAlpha = inReach ? 0.9 : 0.3;
    ctx.lineWidth = 1.5 * px;
    ctx.setLineDash([7 * px, 7 * px]);
    ctx.beginPath();
    ctx.arc(island.x, island.y, SITES.reach, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
}

// ---- Marks and names, in screen pixels

/** Old machinery, its name and the hazards' and beasts', and a second ring around the rich sites. */
export function drawEdgeMarks(
  ctx: Ctx,
  { camera, game }: Scene,
  time: number,
  whole: boolean,
): void {
  const { world } = game;
  const size = whole ? 0.62 : Math.min(1.3, Math.max(0.6, camera.zoom * 2));
  const names: [string, Vec, number, string][] = [];
  const shows = (at: Vec) => inView(camera, at, 60 / camera.zoom);
  for (const site of world.sites) {
    if (!site.known || !isRich(site) || !shows(site)) continue;
    const at = toScreen(camera, site);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(at.x, at.y, 15.5 * Math.min(1.5, Math.max(0.42, camera.zoom * 2)), 0, TAU);
    ctx.stroke();
  }
  for (const { kind, known, reach, ...hazard } of world.hazards) {
    if (!known || !inView(camera, hazard, reach)) continue;
    const at = toScreen(camera, hazard);
    const isMark = reach * 2 * camera.zoom < SMALL;
    if (isMark) drawMark(ctx, at, size, RED, (to) => MARKS[kind](to, time));
    names.push([HAZARDS[kind].name, at, isMark ? 12 * size : 34, RED]);
    // Its middle is all crest, so the name goes at whichever end is lower.
    if (kind === "wave" && !isMark) {
      const lies = crestOf(hazard);
      at.x += Math.cos(lies) * reach * camera.zoom;
      at.y += Math.sin(lies) * reach * camera.zoom - 24;
    }
  }
  for (const relic of world.relics) {
    if (!relic.known || !shows(relic)) continue;
    const at = toScreen(camera, relic);
    drawMark(ctx, at, size, relic.until === null ? INK : GLOW, (to) => MARKS[relic.kind](to, time));
    names.push([RELICS[relic.kind].name, at, 13 * size, INK]);
  }
  for (const beast of told(game)) {
    if (!shows(beast)) continue;
    const at = toScreen(camera, beast);
    const below = beast.kind === "visitor" ? VISITOR.size * camera.zoom + 4 : whole ? 0 : 34;
    names.push([BEASTS[beast.kind].name, at, below, INK]);
  }
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.strokeStyle = PAPER;
  const sizes = whole ? nameSizes(ctx, world.regions, camera, game.region) : null;
  // Out at this distance some names have to go without. The regions' come first, then the hazards'.
  const taken: Box[] = whole
    ? world.regions.map((r) => {
        const size = sizes?.get(r.id) ?? 1;
        return around(toScreen(camera, r), 104 * size, 34 * size);
      })
    : [];
  for (const [text, at, below, colour] of names) {
    /** Where it would go, this large, if there is room for it. */
    const placed = (size: number): number | null => {
      ctx.font = lettering(whole ? 11 : 14, "italic", SERIF, size);
      const y = at.y + below + (whole ? 9 : 14) * size;
      const box = around({ x: at.x, y: y - 4 }, ctx.measureText(text).width, 12 * size);
      if (whole && taken.some((t) => meets(t, box))) return null;
      taken.push(box);
      return y;
    };
    const y = placed(look.text) ?? placed(1);
    if (y === null) continue;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 3.5;
    ctx.strokeText(text, at.x, y);
    ctx.globalAlpha = 1;
    ctx.fillStyle = colour;
    ctx.fillText(text, at.x, y);
  }
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const around = ({ x, y }: Vec, wide: number, high: number): Box => {
  return { left: x - wide / 2, right: x + wide / 2, top: y - high / 2, bottom: y + high / 2 };
};

const meets = (a: Box, b: Box): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** A mark for something old: six-sided, where the places to work are round. */
function drawMark(ctx: Ctx, at: Vec, size: number, colour: string, draw: (ctx: Ctx) => void): void {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.scale(size, size);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.4;
  ctx.fillStyle = colour === GLOW ? "#d6efe6" : "#fbf4e0";
  ctx.strokeStyle = colour;
  ctx.beginPath();
  for (let i = 0; i < 6; i++)
    ctx.lineTo(Math.cos((i / 6) * TAU) * 13, Math.sin((i / 6) * TAU) * 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  draw(ctx);
  ctx.restore();
}

/** Drawn about the origin in a space 20 units across, in whatever colour is set. */
const MARKS: Record<HazardKind | RelicKind, (ctx: Ctx, time: number) => void> = {
  wave: (ctx) => {
    for (const y of [-3, 3]) {
      ctx.beginPath();
      ctx.moveTo(-8, y + 2);
      ctx.quadraticCurveTo(-4, y - 6, 0, y + 2);
      ctx.quadraticCurveTo(4, y - 6, 8, y + 2);
      ctx.stroke();
    }
  },
  light: (ctx) => {
    ctx.beginPath();
    ctx.arc(-4, 3, 2.4, 0, TAU);
    ctx.moveTo(-1, 1);
    ctx.lineTo(7, -7);
    ctx.moveTo(-1, 4);
    ctx.lineTo(9, 0);
    ctx.stroke();
  },
  engine: (ctx) => {
    ctx.beginPath();
    for (const way of [0, 1, 2, 3]) {
      const [x, y] = [Math.cos((way / 4) * TAU), Math.sin((way / 4) * TAU)];
      ctx.moveTo(x * 3, y * 3);
      ctx.lineTo(x * 8.5, y * 8.5);
      ctx.moveTo(x * 6 - y * 2, y * 6 + x * 2);
      ctx.lineTo(x * 3, y * 3);
      ctx.lineTo(x * 6 + y * 2, y * 6 - x * 2);
    }
    ctx.stroke();
  },
  /** Water with a lid on. */
  stiller: (ctx) => {
    ctx.beginPath();
    ctx.moveTo(-7, -3);
    ctx.lineTo(7, -3);
    ctx.moveTo(-7, 3);
    ctx.lineTo(7, 3);
    ctx.moveTo(0, -8);
    ctx.lineTo(0, -3);
    ctx.moveTo(-3, -8);
    ctx.lineTo(3, -8);
    ctx.stroke();
  },
  bellows: (ctx) => {
    ctx.beginPath();
    ctx.moveTo(-8, -5);
    ctx.lineTo(3, -1);
    ctx.lineTo(8, -1);
    ctx.moveTo(-8, 5);
    ctx.lineTo(3, 1);
    ctx.lineTo(8, 1);
    ctx.moveTo(-8, -5);
    ctx.lineTo(-8, 5);
    ctx.moveTo(-4, -3.4);
    ctx.lineTo(-4, 3.4);
    ctx.moveTo(0, -2);
    ctx.lineTo(0, 2);
    ctx.stroke();
  },
  ear: (ctx) => {
    ctx.beginPath();
    ctx.arc(0, 0, 7, -2.2, 1.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-0.5, 0, 3.4, -2.2, 1.8);
    ctx.stroke();
  },
};
