import { bestLoad, loadWeight } from "../../app/dealing";
import { SPOILS_WORDS } from "../../content/fight-words";
import { GOOD_IDS, GOODS, type Good, type Goods } from "../../content/goods";

interface Props {
  /** What the beaten ship has. */
  hold: Goods;
  /** The weight there is room for. */
  room: number;
  take: Partial<Goods>;
  onTake: (take: Partial<Goods>) => void;
}

/** What to bring away from a beaten ship, starting from the best that fits. */
export function Cargo({ hold, room, take, onTake }: Props) {
  const goods = GOOD_IDS.filter((g) => hold[g] > 0);
  if (goods.length === 0) return <p>{SPOILS_WORDS.empty}</p>;
  const used = loadWeight(take);
  const put = (good: Good, n: number) => onTake({ ...take, [good]: n });
  return (
    <section class="cargo" aria-label={SPOILS_WORDS.take}>
      <h3>
        {SPOILS_WORDS.take} <em data-testid="load">{SPOILS_WORDS.room(used, room)}</em>
        <button type="button" onClick={() => onTake(bestLoad(hold, room))}>
          {SPOILS_WORDS.best}
        </button>
        <button type="button" onClick={() => onTake({})}>
          {SPOILS_WORDS.none}
        </button>
      </h3>
      <ul>
        {goods.map((good) => {
          const n = take[good] ?? 0;
          const { name, weight } = GOODS[good];
          return (
            <li key={good}>
              <span>{name}</span>
              <button
                type="button"
                aria-label={`− ${name}`}
                disabled={n === 0}
                onClick={() => put(good, n - 1)}
              >
                −
              </button>
              <output data-testid={`take-${good}`}>
                {n} / {hold[good]}
              </output>
              <button
                type="button"
                aria-label={`+ ${name}`}
                disabled={n >= hold[good] || used + weight > room}
                onClick={() => put(good, n + 1)}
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
