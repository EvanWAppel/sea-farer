import { HELM_WORDS as W } from "../content/helm";
import { HUD } from "../content/text";

interface Props {
  heading: number;
  wind: number;
  arc: number;
  home: number | null;
  others: number[];
  trouble: boolean;
  stopped: boolean;
}

/** Wind points downwind. A sailing ship cannot sail into the painted sector opposite. */
function wedge(degrees: number) {
  const a = (degrees * Math.PI) / 180;
  const [x, y] = [37 * Math.sin(a), -37 * Math.cos(a)];
  return `M0 0 L${-x} ${y} A37 37 0 0 1 ${x} ${y} Z`;
}

const graduations = Array.from({ length: 72 }, (_, i) => i * 5);
const petals = Array.from({ length: 16 }, (_, i) => i * 22.5);

/** The brass rim, five-degree marks and folded points do not turn with the needle. */
export function Compass({ heading, wind, arc, home, others, trouble, stopped }: Props) {
  const label = HUD.compass(heading, home, others);
  return (
    <svg
      viewBox="-62 -62 124 124"
      role="img"
      aria-label={trouble ? `${label}. ${W.troubled}.` : label}
    >
      <circle r="59" class="bezel" />
      <circle r="56" class="dial" />
      <circle r="39" class="ring" />
      <g class="ticks">
        {graduations.map((a) => (
          <line
            key={a}
            y1="-55"
            y2={a % 45 === 0 ? -49 : a % 15 === 0 ? -51 : -53}
            transform={`rotate(${a})`}
          />
        ))}
      </g>
      <g class="rose">
        {petals.map((a, i) => {
          const r = i % 4 === 0 ? 36 : i % 2 === 0 ? 30 : 20;
          return (
            <g key={a} transform={`rotate(${a})`}>
              <path d={`M0 -${r} L-4 -10 L0 0 Z`} fill="currentColor" />
              <path d={`M0 -${r} L4 -10 L0 0 Z`} fill="none" stroke="currentColor" />
            </g>
          );
        })}
      </g>
      {W.directions.map((letter, i) => (
        <text key={letter} x={[0, 45, 0, -45][i]} y={[-45, 0, 45, 0][i]}>
          {letter}
        </text>
      ))}
      {arc > 0 && <path class="no-sail" d={wedge(arc)} transform={`rotate(${wind + 180})`} />}
      <g transform={`rotate(${wind})`} class="wind">
        <path d="M0 -39L7 -24L2 -27V36H-2V-27L-7 -24Z" />
      </g>
      <g transform={`rotate(${heading})`} class="heading">
        <g class="needle" data-stopped={stopped || undefined}>
          <path
            d="M0 -32L7 0L0 22L-7 0Z"
            fill="var(--ink)"
            stroke="var(--paper)"
            stroke-width="1.45"
          />
          <path d="M0 -32L7 0H-7Z" />
          <path d="M0 -32V22L-7 0Z" fill="white" opacity=".35" />
        </g>
      </g>
      <circle r="4.3" class="bezel" />
      <circle r="1.8" fill="var(--ink)" />
      {home !== null && <path class="to-home" d="M0 -50L5 -60H-5Z" transform={`rotate(${home})`} />}
      {others.map((to) => (
        <path
          key={to}
          class="to-trade"
          d="M0 -61L4 -55L0 -49L-4 -55Z"
          transform={`rotate(${to})`}
        />
      ))}
    </svg>
  );
}
