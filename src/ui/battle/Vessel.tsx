import { useRef } from "preact/hooks";
import type { Shown } from "../../app/replay";
import { NO_SAIL, RIG } from "../../content/tuning";
import { angleOf } from "../../render/hexes";
import { CLOTH, DECK, INK, RED, RED_CLOTH } from "../../render/ink";
import { boomEnd, HULL_ART, hexSize, STAFF, sailPath, trimOf } from "../../render/rigging";
import { wrap } from "../../sim/geometry";
import { type Facing, type Hex, hexPoint } from "../../sim/hex";

/** Asked for each time, as the colours can change. */
const looks = () => ({
  player: { hull: RED, sail: CLOTH },
  trader: { hull: INK, sail: CLOTH },
  pirate: { hull: RED, sail: RED_CLOTH },
  warden: { hull: INK, sail: CLOTH },
});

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
  const size = hexSize(ship.kind);
  const { path, deck, lines, masts } = HULL_ART[ship.kind];
  const trim = trimOf(angleOf(facing), angleOf(windTo), NO_SAIL, 0);
  const sail = ship.out === "struck" ? 0 : 2;
  const { hull, sail: cloth } = looks()[ship.look];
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
      <path d={path} fill={hull} />
      <ellipse cx={deck.x} cy={deck.y} rx={deck.rx} ry={deck.ry} fill={DECK} stroke="none" />
      {lines && <path d={lines} fill="none" />}
      {masts.map((mast) => {
        const end = boomEnd(trim, sail, mast);
        return (
          <g key={mast.x}>
            <path d={sailPath(trim, sail, ship.rig / RIG.max, 0, mast)} fill={cloth} />
            <line x1={mast.x} y1={mast.y} x2={end.x} y2={end.y} />
          </g>
        );
      })}
      {ship.look === "pirate" && ship.out === null && (
        <path
          d="M0 -2.2Q8 0 20 1Q8 3 0 2.2Z"
          fill={INK}
          stroke="none"
          transform={`translate(${STAFF.x} ${STAFF.y}) rotate(${(trim.toWind * 180) / Math.PI})`}
        />
      )}
      {masts.map(({ x, y }) => (
        <circle key={x} cx={x} cy={y} r="1.8" fill={INK} stroke="none" />
      ))}
    </g>
  );
}
