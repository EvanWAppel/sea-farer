import { RADIUS } from "../../src/content/tuning";
import { type Game, step } from "../../src/sim/game";
import { polar } from "../../src/sim/geometry";
import { type Region, regionAt } from "../../src/sim/world";

/** Sail one tick across the actual boundary on the radius through the chosen sea. */
export function approach(g: Game, r: Region, out = false) {
  atLine(g, r, out);
  return step(g, []);
}

export function atLine(g: Game, r: Region, out = false) {
  const angle = Math.atan2(r.y, r.x);
  let a = RADIUS.inner as number,
    b = RADIUS.deep as number;
  for (let n = 0; n < 40; n++) {
    const m = (a + b) / 2;
    if (regionAt(g.world, polar(angle, m)).ring === "deep") b = m;
    else a = m;
  }
  Object.assign(g.ship, polar(angle, out ? a - 0.1 : b + 0.1), {
    heading: out ? angle : Math.atan2(-r.y, -r.x),
    speed: 60,
    sail: 2,
    anchored: false,
  });
  g.region = regionAt(g.world, g.ship).id;
}
