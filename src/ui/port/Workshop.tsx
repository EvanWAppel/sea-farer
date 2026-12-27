import { doingWords, fittingDoes, haveWords, waits } from "../../app/ships";
import { daysUntil } from "../../app/words";
import { ASHORE } from "../../content/empire-words";
import { FITTING, SLOT_NAMES } from "../../content/fleet-words";
import { GOODS, RECIPE_IDS, RECIPES, type Recipe, type RecipeId } from "../../content/goods";
import { SLOTS, type Slot } from "../../content/hulls";
import { PORT } from "../../content/text";
import { fittingOf } from "../../sim/fittings";
import type { Game } from "../../sim/game";
import { depotHere } from "../../sim/holdings";
import { canAfford } from "../../sim/port";
import { Press } from "../Press";
import { Needs } from "./Needs";
import type { Section } from "./section";

/** What a recipe is for: goods, or somewhere aboard. */
function kindOf(id: RecipeId): Slot | "goods" {
  const { makes }: Recipe = RECIPES[id];
  return "gear" in makes ? fittingOf(makes.gear).slot : "goods";
}

const GROUPS = [
  { kind: "goods", name: FITTING.goods },
  ...SLOTS.map((slot) => ({ kind: slot, name: SLOT_NAMES[slot] })),
]
  .map((group) => ({ ...group, ids: RECIPE_IDS.filter((id) => kindOf(id) === group.kind) }))
  // Gadgets are found, not made.
  .filter(({ ids }) => ids.length > 0);

export function Workshop({ game, order }: Section) {
  const job = depotHere(game)?.job;
  return (
    <section aria-label={PORT.workshop} class="wide">
      {job && (
        <p class="job" data-testid="job">
          {PORT.making}: {RECIPES[job.recipe].name}.{" "}
          {job.left ? ASHORE.noRoom : PORT.ready(daysUntil(game, job.ready))}
        </p>
      )}
      <div class="kinds">
        {GROUPS.map(({ kind, name, ids }) => (
          <section key={kind} aria-label={name}>
            <h3>{name}</h3>
            <ul class="recipes">
              {ids.map((id) => (
                <RecipeLine key={id} id={id} game={game} order={order} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}

function RecipeLine({ id, game, order }: { id: RecipeId; game: Game; order: Section["order"] }) {
  const recipe: Recipe = RECIPES[id];
  const { makes } = recipe;
  const wait = "gear" in makes ? waits(game, makes.gear) : null;
  return (
    <li data-testid={`recipe-${id}`}>
      <div>
        <strong>{recipe.name}</strong> <small>{PORT.days(recipe.days)}</small>{" "}
        {"gear" in makes && <em>{haveWords(game, makes.gear)}</em>}
        <p>
          {recipe.about}{" "}
          {"good" in makes
            ? PORT.makes(makes.amount, GOODS[makes.good].name)
            : doingWords(fittingDoes(makes.gear, game.ship.kind))}
        </p>
        {wait && <p class="bar-to">{wait}</p>}
        <Needs game={game} needs={recipe.needs} />
      </div>
      <Press
        label={`${PORT.start}: ${recipe.name}`}
        can={depotHere(game)?.job == null && canAfford(game, recipe.needs)}
        onPress={() => order({ type: "craft", recipe: id })}
      >
        {PORT.start}
      </Press>
    </li>
  );
}
