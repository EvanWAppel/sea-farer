import type { Trim } from "../render/rigging";
import { marksOf, penAt, shows, toneOf, type Vessel } from "../render/vessels";

interface Props {
  vessel: Vessel;
  trim: Trim;
  /** About how many pixels one unit of the drawing is, which says how thick the lines are and what is left out. */
  perUnit: number;
}

/** A boat as the chart draws it, standing still, for a picture that is part of the page. */
export function BoatArt({ vessel, trim, perUnit }: Props) {
  const { still, moving } = marksOf(vessel, trim, 0, perUnit);
  const pen = penAt(perUnit);
  return (
    <g stroke-linejoin="round" stroke-linecap="round">
      {[...still.flat(), ...moving].map((mark, i) =>
        shows(mark, perUnit) ? (
          <path
            key={i}
            d={mark.d}
            fill={mark.fill ? toneOf(mark.fill, vessel.livery) : "none"}
            stroke={mark.stroke ? toneOf(mark.stroke, vessel.livery) : "none"}
            stroke-width={mark.wide ?? pen * (mark.pen ?? 1)}
            opacity={mark.alpha}
          />
        ) : null,
      )}
    </g>
  );
}
