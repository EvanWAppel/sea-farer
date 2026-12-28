import type { Works } from "../../app/works";
import { AT_WORKS } from "../../content/hub-words";
import { arrowPath, ringOf } from "../../render/hexes";
import { type Hex, hexPoint } from "../../sim/hex";

/** Rings that go round whether or not anybody works on it: how far out, how many teeth, and which way. */
const RINGS = [
  { r: 0.55, teeth: 5, back: false },
  { r: 0.8, teeth: 8, back: true },
  { r: 1.38, teeth: 14, back: false },
].map(({ r, teeth, back }) => ({ d: ringOf(r, teeth, 0.62).join(""), back }));

/** The machine: old, and lit from inside. A ring of it fills in as the work is done. */
export function Machine({ at, works }: { at: Hex; works: Pick<Works, "done" | "needs"> }) {
  const { x, y } = hexPoint(at);
  return (
    <g class="machine" data-testid="machine" transform={`translate(${x} ${y})`}>
      <radialGradient id="machine-light">
        <stop class="near" offset="0.5" />
        <stop class="far" offset="1" />
      </radialGradient>
      <circle class="light" r="2.1" fill="url(#machine-light)" />
      <circle class="body" r="1.48" />
      {RINGS.map(({ d, back }) => (
        <path key={d} class="teeth" data-back={back} d={d} />
      ))}
      {ringOf(1.1, works.needs, 0.8).map((d, i) => (
        <path key={d} class="part" data-done={i < works.done} d={d} />
      ))}
      <circle class="heart" r="0.3" />
    </g>
  );
}

/** Where it would move everybody if nobody went anywhere. Faint until it is about to. */
export const Pushes = ({ works }: { works: Works }) => (
  <g class="pushes" data-soon={works.isSoon}>
    {works.moves.map(({ who, from, to }) => (
      <path key={who} data-push={who} d={arrowPath(from, to)} />
    ))}
  </g>
);

/** The same in words, beside the map. */
export const WorksState = ({ works }: { works: Works }) => (
  <p class="works-state" data-testid="works">
    <strong>{AT_WORKS.machine}</strong>
    <span>{works.progress}</span>
    {works.pushes && <span data-soon={works.isSoon}>{works.pushes}</span>}
  </p>
);
