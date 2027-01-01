import {
  type Answer,
  type Conflict,
  type Problem,
  PURCHASE,
  SEA_CLAIMS,
  type Step,
} from "../content/claiming";
import { GOOD_IDS, GOODS } from "../content/goods";
import { depthAt, isWithin, watersOf } from "./depths";
import { barToTaking, holdingOn, takeIsland } from "./holdings";
import { pay } from "./port";
import { landOf } from "./regions";
import { type Command, type Game, type GameEvent, type Holding, refuse, ticksIn } from "./state";
import { barToChoose } from "./tales";
import { atCoast, type Island, type World } from "./world";

const written = (world: World, region: number) =>
  SEA_CLAIMS.find((s) => s.sea === world.regions[region]?.name);

export function storyOn(world: World, island: number): Problem | Conflict | undefined {
  if (!SEA_CLAIMS.length) return;
  const land = landOf({ world }, island);
  const sea = written(world, land.region);
  return sea?.conflict?.island === land.name
    ? sea.conflict
    : sea?.problems.find((p) => p.island === land.name);
}

/** Price the dearest answer at each step, including the ordinary value of its goods. */
export function purchasePrice(game: Game, island: number) {
  const story = storyOn(game.world, island);
  const steps = story && "steps" in story ? story.steps : [];
  const total = steps.reduce(
    (sum, step) =>
      sum +
      Math.max(
        ...step.choices.map(
          ({ costs }) =>
            (costs?.coin ?? 0) +
            GOOD_IDS.reduce((n, g) => n + GOODS[g].value * (costs?.goods?.[g] ?? 0), 0),
        ),
      ),
    0,
  );
  return Math.max(PURCHASE.least, PURCHASE.timesCost * total);
}

function progress(game: Game, island: number) {
  let entry = game.claims.problems.find((p) => p.island === island);
  if (!entry) {
    entry = { island, step: 0, since: game.tick, claimed: false };
    game.claims.problems.push(entry);
  }
  return entry;
}

/** Called only once the island is held, including after battle and ordinary unwritten claims. */
export function recordClaim(game: Game, land: Island, how: Holding["how"]) {
  const { world, claims } = game;
  const sea = written(world, land.region);
  if (!sea) return;
  const story = storyOn(world, land.id);
  if (story) {
    if ("steps" in story) progress(game, land.id).claimed = true;
    if (how === "force" && !claims.forced.includes(land.id)) claims.forced.push(land.id);
  }
  if (!sea.conflict) return;
  const islands = world.islands.filter((i) => i.region === land.region);
  const ruler = islands.find((i) => i.name === sea.conflict?.island);
  if (!ruler || claims.conflicts.some((c) => c.island === ruler.id)) return;
  if (islands.every((i) => i === ruler || i.id === game.home || holdingOn(game, i.id)))
    claims.conflicts.push({ island: ruler.id, result: null });
}

function ready(game: Game, land: Island, step: Step, since: number) {
  if (game.tick - since < ticksIn(step.days ?? 0)) return false;
  const { world, ship } = game;
  const { where } = step;
  if (where === "anywhere") return true;
  if (where === "deep") return depthAt(world, ship) === "deep";
  if (where && "sea" in where)
    return watersOf(world).shelves.some(
      (s) => world.regions[s.region]?.name === where.sea && isWithin(s, ship.x, ship.y),
    );
  const at = where ? world.islands.find((i) => i.name === where.island) : land;
  return !!at && ship.anchored && atCoast(at, ship);
}

export type ClaimCard = { island: number } & (
  | { step: number; card: Step }
  | { step: "conflict"; card: Conflict }
);

/** All the asks that can be answered here, including errands for someone elsewhere. */
export function claimCards(game: Game): ClaimCard[] {
  const cards: ClaimCard[] = [];
  if (!SEA_CLAIMS.length) return cards;
  for (const land of game.world.islands) {
    const island = land.id;
    const story = storyOn(game.world, island);
    if (!story) continue;
    if (!("steps" in story)) {
      if (game.claims.conflicts.some((c) => c.island === island && c.result === null))
        cards.push({ island, step: "conflict", card: story });
      continue;
    }
    const entry = game.claims.problems.find((p) => p.island === island);
    if (entry?.step === null || (entry?.claimed && !story.keepAsking)) continue;
    const step = entry?.step ?? 0;
    const card = story.steps[step];
    if (card && ready(game, land, card, entry?.since ?? 0)) cards.push({ island, step, card });
  }
  return cards;
}

export function barToAnswer(game: Game, island: number, answer: Answer) {
  if (answer.take?.some((t) => !game.claims.things.includes(t))) return "short";
  if (
    answer.next === undefined &&
    !game.claims.problems.some((p) => p.island === island && p.claimed)
  ) {
    const bar = barToTaking(game, island);
    if (bar) return bar;
  }
  return game.testing ? null : barToChoose(game, answer);
}

export function respond(
  game: Game,
  { island, step, choice }: Extract<Command, { type: "respond" }>,
): GameEvent[] {
  const here = claimCards(game).find((c) => c.island === island && c.step === step);
  if (!here || !Number.isInteger(choice)) return refuse("not-now");
  if (here.step === "conflict") {
    const answer = here.card.choices[choice];
    const open = game.claims.conflicts.find((c) => c.island === island);
    if (!answer || !open) return refuse("not-now");
    open.result = answer.as ?? true;
    return takeIsland(game, island, "agreement");
  }
  const answer = here.card.choices[choice];
  if (!answer) return refuse("not-now");
  const bar = barToAnswer(game, island, answer);
  if (bar) return refuse(bar);
  pay(game, answer.costs?.goods ?? {});
  if (!game.testing) game.coin -= answer.costs?.coin ?? 0;
  const things = new Set(game.claims.things);
  for (const t of answer.take ?? []) things.delete(t);
  for (const t of answer.give ?? []) things.add(t);
  game.claims.things = [...things];
  const entry = progress(game, island);
  entry.step = answer.next ?? null;
  entry.since = game.tick;
  if (entry.step !== null || entry.claimed || game.home === island || holdingOn(game, island))
    return [];
  return takeIsland(game, island, "agreement");
}
