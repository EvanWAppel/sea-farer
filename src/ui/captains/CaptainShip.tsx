import { NO_SAIL } from "../../content/tuning";
import { trimOf } from "../../render/rigging";
import { vesselOf } from "../../render/vessels";
import { captainRoom } from "../../sim/captains";
import { cargoWeight } from "../../sim/cargo";
import type { Captain } from "../../sim/state";
import { BoatArt } from "../BoatArt";

/** A miniature of the ship on the chart, with her actual fittings and cargo. */
export function CaptainShip({ captain }: { captain: Captain }) {
  const { ship } = captain;
  const vessel = vesselOf(ship, "honest", cargoWeight(ship) / captainRoom(captain), ship.drive);
  return (
    <svg class="captain-ship" viewBox="-26 -26 52 52" aria-hidden="true">
      <circle r="25" fill="var(--paper)" stroke="currentColor" stroke-width=".8" />
      <circle r="22" fill="none" stroke="currentColor" stroke-width=".5" stroke-dasharray="1 2" />
      <path d="M-25 0h4M25 0h-4M0-25v4M0 25v-4" stroke="currentColor" />
      <BoatArt vessel={vessel} trim={trimOf(0, Math.PI / 2, NO_SAIL, 0)} perUnit={1} />
    </svg>
  );
}
