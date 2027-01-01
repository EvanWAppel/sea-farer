import { NEON } from "../content/neon";
import { EDGE, MARKET } from "../content/seas/bleeding-edge";
import { TAU } from "../sim/geometry";
import type { Watched } from "../sim/neon";
import { graffiti } from "../sim/seas/free-frunkle";
import type { Game } from "../sim/state";
import { coastRadius } from "../sim/world";
import { type Camera, inView, toScreen } from "./camera";
import { look } from "./ink";

const { width, height, post, inset, glow } = NEON;

/** Protect empty shores too, even with only a corner of the board on screen. */
export function neonView(cam: Camera): Watched | undefined {
  if (cam.zoom < NEON.zoom) return;
  return {
    x: cam.x,
    y: cam.y,
    halfWidth: (cam.width / 2 + (width / 2 + glow) * look.text) / cam.zoom,
    halfHeight: (cam.height / 2 + (post + height + glow) * look.text) / cam.zoom,
  };
}

/** Stand on the north shore, clear of the flag and name. Read only a whole sign. */
export function drawNeon(ctx: CanvasRenderingContext2D, game: Game, cam: Camera): boolean {
  if (cam.zoom < NEON.zoom) return false;
  let read = false;
  // Even at the largest text setting, it must be possible to bring the whole line into view.
  const scale = Math.min(look.text, cam.width / (width + 2 * glow));
  const w = width / 2;
  const h = height / 2;
  const margin = ((Math.max(w, post + height) + glow) * scale) / cam.zoom;
  for (const island of game.world.islands) {
    const market = game.world.regions[island.region]?.name === MARKET;
    if (
      !island.seen ||
      !(market ? island.name === "Flicker" : game.neon.islands.includes(island.id))
    )
      continue;
    if (!inView(cam, island, island.reach + margin)) continue;
    const at = toScreen(cam, island);
    const north = Math.max(
      ...island.coast.map((r, i) => -r * Math.sin((i * TAU) / island.coast.length)),
    );
    const x = at.x;
    const y = at.y - north * cam.zoom - (post + h) * scale;
    if (
      x >= w * scale &&
      x <= cam.width - w * scale &&
      y >= h * scale &&
      y <= cam.height - h * scale
    )
      read = true;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = NEON.board;
    const foot = at.y - coastRadius(island, -Math.PI / 2) * cam.zoom;
    ctx.fillRect(-inset / 2, h, inset, (foot - y) / scale - h);
    ctx.fillRect(-w, -h, width, height);
    ctx.shadowColor = NEON.tube;
    ctx.shadowBlur = glow;
    ctx.strokeStyle = NEON.tube;
    ctx.lineWidth = inset / 2;
    ctx.strokeRect(-w + inset, -h + inset, width - 2 * inset, height - 2 * inset);
    ctx.fillStyle = NEON.pink;
    ctx.font = `bold ${NEON.text}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(NEON.sign, 0, 0, width - 4 * inset);
    if (market) {
      const lines = graffiti(game, EDGE.graffiti);
      const back = (at.y + island.reach * cam.zoom - y) / scale + post + h;
      ctx.fillStyle = NEON.board;
      ctx.fillRect(-w, back - h, width, height * lines.length);
      for (const [row, sign] of lines.entries()) {
        const step = (width - 4 * inset) / sign.length;
        const colours = row ? EDGE.replyLetters : EDGE.letters;
        let n = 0;
        for (const [i, letter] of [...sign].entries()) {
          if (letter === " ") continue;
          ctx.fillStyle = colours[n++] ?? NEON.pink;
          ctx.fillText(letter, (i - (sign.length - 1) / 2) * step, back + row * height, step);
        }
      }
    }
    ctx.restore();
  }
  return read;
}
