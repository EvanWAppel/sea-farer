import { canAdd, loadWeight } from "../../app/dealing";
import { SPOILS_WORDS } from "../../content/fight-words";
import { GOOD_IDS, GOODS, type Good, type Goods } from "../../content/goods";

import type { Ship } from "../../sim/sailing";

interface Props {
  ship: Ship;
  title: string;
  /** Said when there is nothing to move. */
  empty: string;
  /** What there is in the ship being left behind. */
  hold: Goods;
  /** The weight there is room for. */
  room: number;
  take: Partial<Goods>;
  /** What the best that fits would be. */
  best: Partial<Goods>;
  onTake: (take: Partial<Goods>) => void;
}

/** Which goods to move from one hold to the other, starting from the best that fits. */
export function Cargo({ title, empty, hold, room, take, best, onTake, ship }: Props) {
  const goods = GOOD_IDS.filter((g) => hold[g] > 0);
  if (goods.length === 0) return <p>{empty}</p>;
  const used = loadWeight(take, ship);
  const put = (good: Good, n: number) => onTake({ ...take, [good]: n });
  return (
    <section class="cargo" aria-label={title}>
      <h3>
        {title} <em data-testid="load">{SPOILS_WORDS.room(used, room)}</em>
        <button type="button" onClick={() => onTake(best)}>
          {SPOILS_WORDS.best}
        </button>
        <button type="button" onClick={() => onTake({})}>
          {SPOILS_WORDS.none}
        </button>
      </h3>
      <ul>
        {goods.map((good) => {
          const n = take[good] ?? 0;
          const { name } = GOODS[good];
          return (
            <li key={good}>
              <span>{name}</span>
              <button
                type="button"
                aria-label={`− ${name}`}
                // Not disabled, which would drop the keyboard's place.
                aria-disabled={n === 0}
                onClick={() => n > 0 && put(good, n - 1)}
              >
                −
              </button>
              <output data-testid={`take-${good}`}>
                {n} / {hold[good]}
              </output>
              <button
                type="button"
                aria-label={`+ ${name}`}
                aria-disabled={!canAdd(take, good, hold, room, ship)}
                onClick={() => canAdd(take, good, hold, room, ship) && put(good, n + 1)}
              >
                +
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
