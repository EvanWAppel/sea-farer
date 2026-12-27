import { CAPTAIN_LEGEND } from "../../content/captain-words";
import { LEGEND } from "../../content/power-words";
import { POWER_IDS, POWERS } from "../../content/powers";
import { INK, RED } from "../../render/ink";
import { Sign } from "./Sign";

/** What the flags and lines on the whole chart mean. */
export function Legend({ captains }: { captains: boolean }) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: it can scroll, so the keyboard has to reach it
    <section class="card legend" aria-label={LEGEND.title} tabIndex={0}>
      <h2>{LEGEND.title}</h2>
      <ul>
        <li>
          <svg class="sign" viewBox="-15 -21 16 13" aria-hidden="true">
            <path d="M0 -20 L-14 -20 L-10 -15.5 L-14 -11 L0 -11 Z" fill={RED} />
          </svg>
          {LEGEND.you}
        </li>
        {POWER_IDS.map((id) => (
          <li key={id}>
            <Sign of={id} />
            {POWERS[id].name}
          </li>
        ))}
      </ul>
      {captains && (
        <ul>
          <li>
            <svg class="sign" viewBox="-11 -12 23 23" aria-hidden="true">
              <path d="M1 -11 H11 L7.5 -5 L11 1 H1 Z" fill={RED} />
              <path d="M-10 4 H10 L6 10 H-6 Z M-1 -12 H1 V5 H-1 Z" fill={INK} />
            </svg>
            {CAPTAIN_LEGEND.captain}
          </li>
          <li>
            <svg class="sign" viewBox="0 0 24 10" aria-hidden="true">
              <path d="M0 5 H24 M4 1 V9 M12 1 V9 M20 1 V9" stroke={RED} />
            </svg>
            {CAPTAIN_LEGEND.route}
          </li>
        </ul>
      )}
      <p>{LEGEND.region}</p>
      <p>{LEGEND.fleet}</p>
    </section>
  );
}
