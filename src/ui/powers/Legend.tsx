import { LEGEND } from "../../content/power-words";
import { POWER_IDS, POWERS } from "../../content/powers";
import { RED } from "../../render/ink";
import { Sign } from "./Sign";

/** What the flags and lines on the whole chart mean. */
export function Legend() {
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
      <p>{LEGEND.region}</p>
      <p>{LEGEND.fleet}</p>
    </section>
  );
}
