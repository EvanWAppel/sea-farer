import { GOODS } from "../../content/goods";
import { INDUSTRIES, LOCAL, LOCAL_WORDS, PRODUCTS, type Product } from "../../content/reasonable";
import type { Depot } from "../../sim/holdings";
import type { Section } from "./section";
import "./island-works.css";

/** The cut on each trade's seal, in the same order as its product in the ledger. */
const cut: Record<Product, string> = {
  provisions:
    "M7 25H26M11 25L14 12H19L22 25M16 25V21H18V25 M16 14L7 5L5 9L15 15M16 14L25 5L27 9L17 15 M16 14L9 21L7 18L16 14L23 21L26 18Z",
  timber:
    "M16 4L8 15L12 14L6 21L13 20L13 26H18L18 20L26 22L20 14L23 15Z M16 9V20M11 17L16 14M16 16L21 18",
  fibre:
    "M15 27Q17 18 12 9M15 24Q24 18 22 11M16 23Q9 23 7 17Q14 17 16 23M12 12Q3 11 9 6Q12 2 15 6Q20 10 12 12M22 13Q16 10 21 7Q25 6 26 10Q26 13 22 13",
  ore: "M5 25H27M8 25L13 6H20L25 25M11 10H23M10 16H22M14 6L22 16L9 24M19 6L10 16L24 24M6 13L13 4H22L25 9Z",
  coal: "M5 24H27L23 14Q16 9 9 14ZM8 17H24M13 24V21Q16 16 19 21V24M14 12Q10 8 16 6M18 11Q24 9 19 5",
};

export function IslandWorks({ game, order, depot }: Section & { depot: Depot }) {
  const works = game.industry.find((w) => w.island === depot.island);
  return (
    <section class="island-works" aria-label={LOCAL_WORDS.independent}>
      <h4>{LOCAL_WORDS.independent}</h4>
      <p>{LOCAL_WORDS.anywhere}</p>
      <ul>
        {PRODUCTS.map((good) => {
          const built = works?.collectors.some((c) => "good" in c && c.good === good);
          const full = depot.stores[good] >= depot.room;
          return (
            <li key={good} data-built={built || false}>
              <svg
                aria-hidden="true"
                viewBox="0 0 32 32"
                fill="none"
                stroke="currentColor"
                stroke-width="1.45"
                stroke-linejoin="round"
              >
                <circle cx="16" cy="16" r="15" stroke-width=".85" />
                <path d={cut[good]} />
              </svg>
              <strong>{INDUSTRIES[good]}</strong>
              <span>{LOCAL_WORDS.output(GOODS[good].name)}</span>
              {built ? (
                <em class={full ? "alarm" : ""}>{full ? LOCAL_WORDS.full : LOCAL_WORDS.working}</em>
              ) : (
                <button
                  type="button"
                  aria-disabled={game.coin < LOCAL.facility}
                  onClick={() => {
                    if (game.coin >= LOCAL.facility)
                      order({ type: "collector", island: depot.island, good });
                  }}
                >
                  {LOCAL_WORDS.facility(good)}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
