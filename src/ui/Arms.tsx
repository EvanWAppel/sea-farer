import { armsOf } from "../app/arms";
import type { Ship } from "../sim/sailing";

/** What a ship is armed and plated with, for wherever two are weighed up. */
export function Arms({ ship }: { ship: Pick<Ship, "gear"> }) {
  return (
    <p class="arms" data-testid="arms">
      {armsOf(ship)}
    </p>
  );
}
