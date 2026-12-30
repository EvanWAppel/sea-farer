import { ANDESITE, LIGNITE } from "../content/contacts";
import { RUNOFF } from "../content/drawing";
import { coastRadius, type Island } from "../sim/world";
import { scatter } from "./scatter";

export const runoffAt = (land: Island) =>
  land.seen && (land.name === LIGNITE || land.name === ANDESITE);

/** Washes on the cached water layer, under the coastline, soundings and ships. */
export function drawRunoff(ctx: CanvasRenderingContext2D, island: Island) {
  for (const [index, [angle, length, width, bend]] of RUNOFF.drains.entries()) {
    const radius = coastRadius(island, angle);
    ctx.save();
    ctx.translate(island.x + Math.cos(angle) * radius, island.y + Math.sin(angle) * radius);
    ctx.rotate(angle);
    const centre = (t: number) => bend * (t + 0.42 * Math.sin(t * 8) + 0.09 * Math.sin(t * 17));
    const spread = (t: number) =>
      width * (1 - t) * (1 + 0.24 * Math.sin(t * 15 + index) + 0.08 * Math.sin(t * 32));
    // Uneven ribbons spread, split and disappear into open water.
    for (let n = 0; n < 22; n++) {
      const side = scatter(index, n, 41) * 2 - 1;
      const broad = n < 4;
      const colour = broad
        ? RUNOFF.silt
        : n % 7 === 0
          ? RUNOFF.sulphur
          : n % 2 === 0
            ? RUNOFF.coal
            : RUNOFF.sludge;
      const wash = ctx.createLinearGradient(0, 0, length, 0);
      wash.addColorStop(0, colour);
      wash.addColorStop(0.5, `${colour}99`);
      wash.addColorStop(1, `${colour}00`);
      ctx.fillStyle = wash;
      ctx.globalAlpha = broad ? 0.12 : 0.26;
      const size = broad ? 1.05 : 0.04 + scatter(index, n, 12) * 0.23;
      ctx.beginPath();
      for (const edge of [1, -1]) {
        for (let j = -10; j <= 72; j++) {
          const t = (edge === 1 ? j : 62 - j) / 72;
          const ripple = Math.sin(18 * t + n) * 0.13 + Math.sin(38 * t + n) * 0.04;
          const fork = side * width * t * (1 + Math.sin(t * 5 + n) * 0.65);
          ctx.lineTo(
            length * t,
            centre(t) + fork + spread(t) * (side * 0.62 + ripple + size * edge),
          );
        }
      }
      ctx.fill();
    }
    for (let n = 0; n < 84; n++) {
      const t = scatter(n, index, 8);
      const y = centre(t) + (scatter(n, index, 97) - 0.5) * (spread(t) * 2.6 + 30);
      ctx.globalAlpha = (1 - t) * 0.58;
      ctx.fillStyle = n % 3 ? RUNOFF.coal : RUNOFF.sulphur;
      ctx.beginPath();
      ctx.ellipse(t * length, y, 1 + scatter(n, index, 21) * 4, 1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
