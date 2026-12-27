import { useRef } from "preact/hooks";
import type { Shown } from "../../app/replay";
import { HULLS } from "../../content/hulls";
import { NO_SAIL, RIG } from "../../content/tuning";
import { angleOf } from "../../render/hexes";
import { CLOTH, DECK, INK, RED, RED_CLOTH } from "../../render/ink";
import {
  boomEnd,
  DECK_OVAL,
  HULL_LENGTH,
  HULL_PATH,
  MAST,
  STAFF,
  sailPath,
  trimOf,
} from "../../render/rigging";
import { wrap } from "../../sim/geometry";
import { type Facing, type Hex, hexPoint } from "../../sim/hex";

/** How much of a hex a skiff is long. */
const LENGTH = 0.82;

const LOOKS = {
  player: { hull: RED, sail: CLOTH },
  trader: { hull: INK, sail: CLOTH },
  pirate: { hull: RED, sail: RED_CLOTH },
} as const;

interface Props {
  ship: Shown;
  at: Hex;
  facing: Facing;
  windTo: Facing;
  /** Where it could be, rather than where it is. */
  ghost?: boolean;
}

/** The same boat as on the chart, on the battle map. It glides when it moves. */
export function Vessel({ ship, at, facing, windTo, ghost = false }: Props) {
  // Kept as a running total, so turning past east doesn't spin it the long way round.
  const heading = useRef(angleOf(facing));
  heading.current += wrap(angleOf(facing) - heading.current);
  const { x, y } = hexPoint(at);
  // Bigger ships are drawn bigger, but not so much that they don't fit their hex.
  const size = (LENGTH / HULL_LENGTH) * Math.sqrt(HULLS[ship.kind].radius / HULLS.skiff.radius);
  const trim = trimOf(angleOf(facing), angleOf(windTo), NO_SAIL, 0);
  const sail = ship.out === "struck" ? 0 : 2;
  const end = boomEnd(trim, sail);
  const { hull, sail: cloth } = LOOKS[ship.look];
  return (
    <g
      class={ghost ? "vessel ghost" : "vessel"}
      style={{
        transform: `translate(${x}px, ${y}px) rotate(${heading.current}rad) scale(${size})`,
      }}
      stroke={INK}
      stroke-width="1.5"
      stroke-linejoin="round"
    >
      <path d={HULL_PATH} fill={hull} />
      <ellipse
        cx={DECK_OVAL.x}
        cy={DECK_OVAL.y}
        rx={DECK_OVAL.rx}
        ry={DECK_OVAL.ry}
        fill={DECK}
        stroke="none"
      />
      <path d={sailPath(trim, sail, ship.rig / RIG.max, 0)} fill={cloth} />
      <line x1={MAST.x} y1={MAST.y} x2={end.x} y2={end.y} />
      {ship.look === "pirate" && ship.out === null && (
        <path
          d="M0 -2.2Q8 0 20 1Q8 3 0 2.2Z"
          fill={INK}
          stroke="none"
          transform={`translate(${STAFF.x} ${STAFF.y}) rotate(${(trim.toWind * 180) / Math.PI})`}
        />
      )}
      <circle cx={MAST.x} cy={MAST.y} r="1.8" fill={INK} stroke="none" />
    </g>
  );
}
