import {
  type Answer,
  type Conflict,
  type Problem,
  PURCHASE,
  SEA_CLAIMS,
  type Step,
  speechTurns,
} from "../content/claiming";
import { GOOD_IDS, GOODS } from "../content/goods";
import { VIEW } from "../content/powers";
import { UR_GAMESH } from "../content/ur-gamesh";
import { FIRE_LOG, LANDING, RITES, SEA_PERKS, VOICES } from "../content/ur-story";
import { depthAt, isWithin, watersOf } from "./depths";
import { standDownGatherers } from "./gatherers";
import { barToTaking, holdingOn, takeIsland } from "./holdings";
import { pay } from "./port";
import { landOf } from "./regions";
import { type Command, type Game, type GameEvent, type Holding, refuse, ticksIn } from "./state";
import { barToChoose } from "./tales";
import { burnTemple, hasTemple, seaPerk } from "./temples";
import { rememberAnswer, shoppingAfterForce } from "./ur-people";
import { atCoast, type Island, type World } from "./world";

const written = (world: World, region: number) =>
  SEA_CLAIMS.find((s) => s.sea === world.regions[region]?.name);

export function storyOn(world: World, island: number): Problem | Conflict | undefined {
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
      "aboard" in step
        ? sum
        : sum +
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
    if ("steps" in story) {
      const entry = progress(game, land.id);
      // Only the first claim can be payment for settling the problem. A later agreement costs coin.
      if (
        sea.sea === UR_GAMESH &&
        how === "agreement" &&
        (entry.claimed || entry.step !== null) &&
        !game.memory.bought.includes(land.id) &&
        !claims.forced.includes(land.id)
      )
        game.memory.bought.push(land.id);
      entry.claimed = true;
      // Nobody is waiting for the errand any more.
      if (
        entry.step !== null &&
        !story.keepAsking &&
        !(how === "force" && land.name === "Tell Ushmu")
      ) {
        const given = story.steps
          .flatMap((s) => ("aboard" in s ? [] : [s, ...(s.elsewhere ?? [])]))
          .flatMap((s) => s.choices.flatMap((a) => a.give ?? []));
        claims.things = claims.things.filter((t) => !given.includes(t));
      }
    }
    if (how === "force" && !claims.forced.includes(land.id)) {
      claims.forced.push(land.id);
      if (sea.sea === UR_GAMESH)
        game.memory.heard = game.memory.heard.filter((id) => id !== land.id);
    }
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

type Response = Extract<Command, { type: "respond" }>;
export type ClaimCard = Pick<Response, "island" | "step"> & { card: Step; host: number };

export function firstLanding({ ship, world, claims }: Game) {
  if (claims.burned.length || !ship.anchored) return;
  return world.islands.find((i) => world.regions[i.region]?.name === UR_GAMESH && atCoast(i, ship));
}

export const compulsory = (step: Response["step"]) => step === "welcome" || step === "altar";

/** All the asks that can be answered here, including errands for someone elsewhere. */
export function claimCards(game: Game): ClaimCard[] {
  const cards: ClaimCard[] = [];
  const { claims, world } = game;
  const first = firstLanding(game);
  if (first) {
    const step = claims.altar === null ? "welcome" : "altar";
    return [{ island: first.id, host: first.id, step, card: LANDING[step] }];
  }
  for (const land of world.islands) {
    if (!written(world, land.region)) continue;
    const island = land.id;
    const story = storyOn(world, island);
    if (!story) continue;
    if (!("steps" in story)) {
      if (claims.conflicts.some((c) => c.island === island && c.result === null)) {
        const step =
          hasTemple(world, island) && (claims.rites === "offer" || claims.rites === "victims")
            ? claims.rites
            : "conflict";
        cards.unshift({
          island,
          host: island,
          step,
          card: step === "conflict" ? story : RITES[step],
        });
      }
      continue;
    }
    const entry = claims.problems.find((p) => p.island === island);
    const shopping = shoppingAfterForce(game, land);
    if (entry?.step === null || (entry?.claimed && !story.keepAsking && !shopping)) continue;
    const step = entry?.step ?? 0;
    const main = story.steps[step];
    if (!main || "aboard" in main) continue;
    const card = [...(shopping ? [] : [main]), ...(main.elsewhere ?? [])].find(
      (c) =>
        ready(game, land, c, entry?.since ?? 0) &&
        !c.choices.every((a) => a.give?.every((t) => claims.things.includes(t))),
    );
    if (!card) continue;
    const { where } = card;
    const host =
      typeof where === "object" && "island" in where
        ? world.islands.find((i) => i.name === where.island)?.id
        : island;
    cards.push({ island, host: host ?? island, step, card });
  }
  // What isn't tied to an island waits until whoever is here has been heard.
  const last = ({ card: { where }, step }: ClaimCard) =>
    Number(
      typeof step === "number" && !!where && !(typeof where === "object" && "island" in where),
    );
  for (const entry of cards) {
    const { card } = entry;
    const turns = speechTurns(card.turns ?? [card.text]);
    if (turns.length > 1) entry.card = { ...card, turns };
  }
  return cards.sort((a, b) => last(a) - last(b));
}

/** What an answer asks for that the player hasn't got. A test game has it all from the start. */
export const stillNeeds = (game: Game, { take = [] }: Answer) =>
  game.testing ? [] : take.filter((t) => !game.claims.things.includes(t));

/** What the ruler decides hands the island over, and so does taking a passenger off it in the end. */
export function barToAnswer(
  game: Game,
  island: number,
  answer: Answer,
  step: Response["step"] = 0,
) {
  if (compulsory(step)) return null;
  if (typeof step !== "number") return barToTaking(game, island);
  if (stillNeeds(game, answer).length) return "short";
  const story = storyOn(game.world, island);
  const next =
    story && "steps" in story && answer.next !== undefined ? story.steps[answer.next] : undefined;
  if (
    (!next || "aboard" in next) &&
    !game.claims.problems.some((p) => p.island === island && p.claimed)
  ) {
    const bar = barToTaking(game, island);
    if (bar) return bar;
  }
  return game.testing ? null : barToChoose(game, answer);
}

/** The first press holds a reply. Only repeating that exact choice on Go on commits it. */
export function respond(game: Game, { island, step, choice }: Response): GameEvent[] {
  const here = claimCards(game).find((c) => c.island === island && c.step === step);
  if (!here || !Number.isInteger(choice)) return refuse("not-now");
  const { read } = game.memory;
  if (read && (read.island !== island || here.card.turns?.[read.turn + 1]))
    return refuse("not-now");

  const answer = here.card.choices[choice];
  if (!answer) return refuse("not-now");
  const { claims, world } = game;
  const bar = barToAnswer(game, island, answer, step);
  if (bar) return refuse(bar);
  game.memory.read = null;
  const { reply } = claims;
  if (reply) {
    if (reply.island !== island || reply.step !== step || reply.choice !== choice)
      return refuse("engaged");
    claims.reply = null;
  } else if (answer.after) {
    claims.reply = { island, step, choice };
    return [];
  }
  if (step === "welcome" || step === "altar") {
    if (step === "welcome" && choice === 1) {
      claims.altar = island;
      return [];
    }
    claims.altar = null;
    burnTemple(game, island);
    return [{ type: "claim-log", text: FIRE_LOG }];
  }
  if (typeof step !== "number") {
    const open = claims.conflicts.find((c) => c.island === island);
    if (!open) return refuse("not-now");
    if (hasTemple(world, island)) {
      if (step === "conflict") {
        claims.rites = "offer";
        return [];
      }
      if (step === "offer" && !answer.as) {
        claims.rites = "victims";
        return [];
      }
      claims.rites = step === "victims" ? (choice === 0 ? "travellers" : "prisoners") : null;
      if (answer.as === "burned")
        for (const i of world.islands) if (hasTemple(world, i.id)) burnTemple(game, i.id);
      const perk = SEA_PERKS[answer.as === "burned" ? "burned" : "kept"];
      for (const power of game.powers)
        power.view = Math.max(-VIEW.most, Math.min(VIEW.most, power.view + perk.view[power.id]));
    }
    open.result = answer.as ?? true;
    standDownGatherers(game);
    const perk = seaPerk(game);
    return [
      ...takeIsland(game, island, "agreement"),
      ...(perk ? [{ type: "claim-log" as const, text: `${perk.name}. ${perk.does}` }] : []),
    ];
  }

  pay(game, answer.costs?.goods ?? {});
  if (!game.testing) game.coin -= answer.costs?.coin ?? 0;
  const things = new Set(game.claims.things);
  for (const t of answer.take ?? []) things.delete(t);
  for (const t of answer.give ?? []) things.add(t);
  game.claims.things = [...things];
  const entry = progress(game, island);
  entry.step = answer.next ?? null;
  entry.since = game.tick;
  if (entry.step === null) rememberAnswer(game, island, step, choice);
  const events: GameEvent[] = answer.log ? [{ type: "claim-log", text: answer.log }] : [];
  if (entry.step === null && !entry.claimed && game.home !== island && !holdingOn(game, island))
    events.push(...takeIsland(game, island, "agreement"));
  return events;
}

/** Whoever was being carried got wet, and made their own way back. */
export function losePassengers(game: Game) {
  for (const p of game.claims.problems) {
    const story = storyOn(game.world, p.island);
    const step = story && "steps" in story && p.step !== null ? story.steps[p.step] : undefined;
    if (step && "aboard" in step) Object.assign(p, { step: 0, since: game.tick });
  }
}

/** Pirrig disembarks on the crossing, without waiting for the player to open Claim. */
export function passClaims(game: Game): GameEvent[] {
  const { claims, world, ship, tick } = game;
  const { rites } = claims;
  const events: GameEvent[] = [];
  if (rites === "travellers" || rites === "prisoners") {
    const days = ticksIn(VOICES.missingDays);
    if (tick % days === 0) {
      const lines = VOICES[rites];
      events.push({ type: "claim-log", text: lines[(tick / days - 1) % lines.length] as string });
    }
  }
  for (const p of claims.problems) {
    if (!p.step) continue;
    const story = storyOn(world, p.island);
    const passage = story && "steps" in story ? story.steps[p.step] : null;
    if (!passage || !("aboard" in passage)) continue;
    const shelf = watersOf(world).shelves[landOf(game, p.island).region];
    if (shelf && !isWithin(shelf, ship.x, ship.y)) {
      // Somebody has made a pact over the island since. The passenger stays until it's settled.
      if (!p.claimed && barToTaking(game, p.island)) continue;
      p.step = null;
      p.since = tick;
      events.push({ type: "claim-log", text: passage.away });
      if (!p.claimed) events.push(...takeIsland(game, p.island, "agreement"));
    } else {
      const age = tick - p.since,
        period = ticksIn(passage.shoutDays);
      if (age > 0 && age % period === 0)
        events.push({
          type: "claim-log",
          text: passage.aboard[(age / period - 1) % passage.aboard.length] as string,
        });
    }
  }
  return events;
}
