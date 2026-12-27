import { asPercent } from "../../app/orders";
import type { Scene } from "../../app/replay";
import { BATTLE } from "../../content/fight-words";
import type { Facing } from "../../sim/hex";

const degrees = (facing: Facing) => facing * 60;

/** Which way the wind and the current go, as arrows in the empty corners of the map. */
export function Weather({ wind, drift }: Pick<Scene, "wind" | "drift">) {
  return (
    <>
      <Arrow class="wind" to={wind.to} says={BATTLE.wind(asPercent(wind.strength))} />
      {drift && <Arrow class="current" to={drift.to} says={BATTLE.current(drift.every)} />}
    </>
  );
}

function Arrow({ class: name, to, says }: { class: string; to: Facing; says: string }) {
  return (
    <figure class={`weather ${name}`}>
      <svg viewBox="-30 -30 60 60" aria-hidden="true">
        <g transform={`rotate(${degrees(to)})`}>
          <path d="M-24 0H12M-24 -7H2M-24 7H2" class="shaft" />
          <path d="M26 0L9 -10L13 0L9 10Z" />
        </g>
      </svg>
      <figcaption>
        {says}
        <span class="unseen">, {BATTLE.facings[to]}</span>
      </figcaption>
    </figure>
  );
}

/** One tile of the moving water, in the units of the drawing below. */
const TILE = 160;

/** Short and straight for wind; long and lazy for current. */
const STROKES = {
  wind: "M14 26h24M104 62h30M52 118h26",
  current: "M10 90q14 -7 28 0t28 0M92 30q14 -7 28 0t28 0",
} as const;

/** Strokes sliding over the water the way the wind or the current goes. The browser moves the layer. */
export function Flow({ class: name, to }: { class: keyof typeof STROKES; to: Facing }) {
  const angle = (degrees(to) * Math.PI) / 180;
  const style = {
    "--dx": `${Math.cos(angle) * TILE}px`,
    "--dy": `${Math.sin(angle) * TILE}px`,
  } as Record<string, string>;
  const id = `flow-${name}`;
  return (
    <svg class={`flow ${name}`} style={style} aria-hidden="true">
      <defs>
        <pattern
          id={id}
          width={TILE}
          height={TILE}
          patternUnits="userSpaceOnUse"
          patternTransform={`rotate(${degrees(to)})`}
        >
          <path d={STROKES[name]} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
