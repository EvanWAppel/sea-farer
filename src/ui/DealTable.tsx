import { useRef } from "preact/hooks";
import type { Row } from "../app/dealing";
import { GOODS, type Good } from "../content/goods";
import { MARKET } from "../content/text";

interface Words {
  good: string;
  theirs: string;
  yours: string;
  buy: string;
  sell: string;
  cheap: string;
  dear: string;
  /** Instead of a price, when there is none to be had, or none will be taken. */
  none: string;
  unwanted: string;
  broke: string;
  full: string;
  poor: (coin: number) => string;
  /** What the buttons for one, and for as many as possible, say. */
  one: (coin: number) => string;
  most: (n: number, coin: number) => string;
}

interface Props {
  rows: readonly Row[];
  words: Words;
  onDeal: (way: "buy" | "sell", good: Good, amount: number) => void;
}

/** Goods with a price both ways: one at a time, or as many as coin and room allow. */
export function DealTable({ rows, words, onDeal }: Props) {
  return (
    <table class="deals">
      <thead>
        <tr>
          <th scope="col">{words.good}</th>
          <th scope="col">{words.theirs}</th>
          <th scope="col">{words.buy}</th>
          <th scope="col">{words.yours}</th>
          <th scope="col">{words.sell}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.good}>
            <th scope="row">
              {GOODS[row.good].name}
              {(row.mark || row.news) && " "}
              {row.mark && <em class={row.mark}>{words[row.mark]}</em>}
              {row.news && <em class={row.news === "up" ? "dear" : "cheap"}>{MARKET[row.news]}</em>}
            </th>
            <td data-testid={`theirs-${row.good}`}>{row.theirs}</td>
            <td>
              <Deal way="buy" row={row} words={words} onDeal={onDeal} />
            </td>
            <td data-testid={`yours-${row.good}`}>{row.yours}</td>
            <td>
              <Deal way="sell" row={row} words={words} onDeal={onDeal} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Deal(props: { way: "buy" | "sell"; row: Row; words: Words; onDeal: Props["onDeal"] }) {
  const { way, row, words, onDeal } = props;
  const [one, all, most] =
    way === "buy"
      ? [row.buys, row.buyAll, row.mostToBuy]
      : [row.sells, row.sellAll, row.mostToSell];
  const name = GOODS[row.good].name;
  const single = useRef<HTMLButtonElement>(null);
  const refusal = way === "sell" ? row.wont && words[row.wont] : lackWords(row, words);
  return (
    <span class="deal" data-empty={(way === "sell" && row.yours === 0) || undefined}>
      <button
        type="button"
        ref={single}
        // Not disabled, which would drop the keyboard's place: the reason is worth reading.
        aria-disabled={most === 0}
        aria-label={`${words[way]} 1 ${name}, ${refusal ?? one}`}
        onClick={() => most > 0 && onDeal(way, row.good, 1)}
      >
        {refusal ?? (one > 0 ? words.one(one) : words.unwanted)}
      </button>
      {most > 1 && (
        <button
          type="button"
          aria-label={`${words[way]} ${most} ${name}, ${all}`}
          onClick={() => {
            // This button goes once there is no more to be had. The other one stays.
            single.current?.focus();
            onDeal(way, row.good, most);
          }}
        >
          {words.most(most, all)}
        </button>
      )}
    </span>
  );
}

function lackWords({ cant, buys }: Row, words: Words): string | null {
  return cant && (cant === "poor" ? words.poor(buys) : words[cant]);
}
