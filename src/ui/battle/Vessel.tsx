import { useRef } from "preact/hooks";
import type { Shown } from "../../app/replay";
import { BOAT_ART } from "../../content/boat-art";
import { NO_SAIL } from "../../content/tuning";
import { angleOf } from "../../render/hexes";
import { hexSize, trimOf } from "../../render/rigging";
import type { Livery } from "../../render/vessels";
import { wrap } from "../../sim/geometry";
import { type Facing, type Hex, hexPoint } from "../../sim/hex";
import { BoatArt } from "../BoatArt";

const LIVERIES: Record<Shown["look"], Livery> = {
  player: "player",
  painted: "painted",
  trader: "honest",
  pirate: "pirate",
  warden: "honest",
};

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
  const { kind, hull, rig, gear, drive, laden, spent, look, out } = ship;
  const sail = out === "struck" ? 0 : 2;
  return (
    <g
      class={ghost ? "vessel ghost" : "vessel"}
      style={{
        transform: `translate(${x}px, ${y}px) rotate(${heading.current}rad) scale(${hexSize(kind)})`,
      }}
    >
      <BoatArt
        vessel={{
          kind,
          livery: LIVERIES[look],
          hull,
          rig,
          sail,
          gear,
          drive,
          laden,
          spent,
          struck: out !== null,
        }}
        trim={trimOf(angleOf(facing), angleOf(windTo), NO_SAIL, 0)}
        perUnit={BOAT_ART.battle}
      />
    </g>
  );
}
