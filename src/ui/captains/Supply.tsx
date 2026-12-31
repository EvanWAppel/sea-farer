import type { PlaceReport } from "../../app/captains";
import { GOOD_IDS, GOODS, type Good } from "../../content/goods";
import { LOCAL_WORDS } from "../../content/reasonable";

interface LegProps {
  leg: "out" | "back";
  port: string;
  slots: number;
  goods: readonly (Good | "")[];
  change: (slot: number, good: Good | "") => void;
}

/** Each column names the port where this cargo goes aboard. */
export function CargoLeg({ leg, port, slots, goods, change }: LegProps) {
  return (
    <fieldset>
      <legend>
        <svg aria-hidden="true" width="20" height="12" viewBox="0 0 20 12">
          <path
            d="M1 6h17m-5-5 5 5-5 5"
            transform={leg === "back" ? "rotate(180 10 6)" : undefined}
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
          />
        </svg>
        {LOCAL_WORDS.legs[leg]}
        <strong>{port}</strong>
      </legend>
      {Array.from({ length: slots }, (_, i) => (
        <select
          key={i}
          aria-label={`${LOCAL_WORDS.legs[leg]} ${i + 1}`}
          value={goods[i] ?? ""}
          onChange={(e) => change(i, e.currentTarget.value as Good | "")}
        >
          <option value="">{LOCAL_WORDS.none}</option>
          {GOOD_IDS.map((g) => (
            <option key={g} value={g} disabled={goods.includes(g) && goods[i] !== g}>
              {GOODS[g].name}
            </option>
          ))}
        </select>
      ))}
    </fieldset>
  );
}

/** The same ports appear twice. Read what each can send on the left and needs on the right. */
export function PortOption({ place, end }: { place: PlaceReport; end: "from" | "to" }) {
  return (
    <>
      <strong>{place.name}</strong>
      <small class="sailing-time">{place.far}</small>
      <small>{end === "from" ? place.has : place.lacks}</small>
      {end === "to" && place.food && <small class="food-time">{place.food}</small>}
    </>
  );
}
