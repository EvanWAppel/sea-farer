import type { PowerId } from "../../content/powers";
import { PAPER, POWER_INK } from "../../render/ink";
import { signPath } from "../../render/signs";

/** A power's sign on its colour, as it flies on the chart. Whoever it is, is always written beside it. */
export function Sign({ of }: { of: PowerId }) {
  return (
    <svg class="sign" viewBox="-8 -6.5 16 13" aria-hidden="true">
      <rect x="-8" y="-6.5" width="16" height="13" fill={POWER_INK[of]} />
      <path d={signPath(of)} stroke={PAPER} />
    </svg>
  );
}
