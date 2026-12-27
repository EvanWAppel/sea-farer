import { daysUntil } from "../../app/words";
import {
  GOODS,
  type Good,
  RECIPE_IDS,
  RECIPES,
  type Recipe,
  type RecipeId,
} from "../../content/goods";
import { PORT } from "../../content/text";
import type { Game } from "../../sim/game";
import { depotHere } from "../../sim/holdings";
import { canAfford, isFitted, toHand } from "../../sim/port";
import type { Section } from "./section";

export function Workshop({ game, order }: Section) {
  const job = depotHere(game)?.job;
  return (
    <section aria-label={PORT.workshop}>
      <h3>{PORT.workshop}</h3>
      {job && (
        <p class="job" data-testid="job">
          {PORT.making}: {RECIPES[job.recipe].name}. {PORT.ready(daysUntil(game, job.ready))}
        </p>
      )}
      <ul class="recipes">
        {RECIPE_IDS.map((id) => (
          <RecipeLine key={id} id={id} game={game} order={order} />
        ))}
      </ul>
    </section>
  );
}

function RecipeLine({ id, game, order }: { id: RecipeId; game: Game; order: Section["order"] }) {
  const recipe: Recipe = RECIPES[id];
  const fitted = isFitted(game, id);
  const needs = Object.entries(recipe.needs) as [Good, number][];
  return (
    <li>
      <div>
        <strong>{recipe.name}</strong> <small>{PORT.days(recipe.days)}</small>
        <p>
          {recipe.about}{" "}
          {"good" in recipe.makes && PORT.makes(recipe.makes.amount, GOODS[recipe.makes.good].name)}
        </p>
        {!fitted && (
          <p class="needs">
            {PORT.needs}{" "}
            {needs.map(([good, n]) => (
              <span key={good} class={toHand(game, good) < n ? "alarm" : ""}>
                {GOODS[good].name} {toHand(game, good)}/{n}
              </span>
            ))}
          </p>
        )}
      </div>
      {fitted ? (
        <em>{PORT.fitted}</em>
      ) : (
        <button
          type="button"
          aria-label={`${PORT.start}: ${recipe.name}`}
          disabled={depotHere(game)?.job != null || !canAfford(game, recipe.needs)}
          onClick={() => order({ type: "craft", recipe: id })}
        >
          {PORT.start}
        </button>
      )}
    </li>
  );
}
