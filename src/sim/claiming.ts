import {
  type Answer,
  type Button,
  type Conflict,
  type Problem,
  PURCHASE,
  SEA_CLAIMS,
  type Speech,
  type Step,
  speechTurns,
} from "../content/claiming";
import { GOOD_IDS, GOODS } from "../content/goods";
import { VIEW } from "../content/powers";
import { SLOW_TICKS } from "../content/tuning";
import { UR_GAMESH } from "../content/ur-gamesh";
import { FIRE_LOG, LANDING, RITES, SEA_PERKS, VOICES } from "../content/ur-story";
import { roomFor } from "./cargo";
import { depthAt, isWithin, watersOf } from "./depths";
import { standDownGatherers } from "./gatherers";
import { barToTaking, holdingOn, takeIsland } from "./holdings";
import { loseShip } from "./loss";
import { poolStores } from "./network";
import { pay } from "./port";
import { passQueues } from "./queue";
import { fightChallenge } from "./raids";
import { landOf } from "./regions";
import {
  challengeAt,
  conflictAt,
  localMemory,
  perksOf,
  remember,
  unfinished,
  written,
} from "./sea-memory";
import { seaTools } from "./sea-tools";
import { carrying, spend } from "./seas/things";
import { passHoldings } from "./stability";
import { type Command, type Game, type GameEvent, type Holding, refuse, ticksIn } from "./state";
import { barToChoose } from "./tales";
import { burnTemple, hasTemple } from "./temples";
import { rememberAnswer, shoppingAfterForce } from "./ur-people";
import { atCoast, type Island, regionAt, type World } from "./world";

export function storyOn(world: World, island: number): Problem | Conflict | undefined {
  const land = landOf({ world }, island);
  const sea = written(world, land.region);
  // A host with its own problem can be bought or taken before the decision.
  return (
    sea?.problems.find((p) => p.island === land.name) ??
    (!sea?.all && sea?.conflict?.island === land.name ? sea.conflict : undefined)
  );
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
  if (!story && !sea.onClaim && !sea.conflict) return;
  const m = remember(game, sea);
  const pending = unfinished(game, land.id);
  if (story) {
    if ("steps" in story) {
      const entry = progress(game, land.id);
      // Only the first claim can be payment for settling the problem. A later agreement costs coin.
      if (
        !pending &&
        how !== "force" &&
        (entry.step !== null ||
          (entry.claimed && !localMemory(game, land.id)?.history?.boughtOnlyWhileOpen)) &&
        !m.bought.includes(land.id) &&
        !claims.forced.includes(land.id)
      )
        m.bought.push(land.id);
      // Only the first claim closes the errand. Later gifts may be for making amends.
      if (
        !pending &&
        !entry.claimed &&
        entry.step !== null &&
        !story.keepAsking &&
        !(how === "force" && land.name === "Tell Ushmu")
      ) {
        const given = story.steps
          .flatMap((s) => ("aboard" in s ? [] : [s, ...(s.elsewhere ?? [])]))
          .flatMap((s) => [s.pickup, ...s.choices.flatMap((a) => a.give ?? [])]);
        claims.things = claims.things.filter((t) => !given.includes(t));
      }
      // Ownership is immediate. The problem's claim flag closes local errands and awards gifts.
      entry.claimed = !pending;
    }
    if (how === "force" && !claims.forced.includes(land.id)) {
      claims.forced.push(land.id);
      m.heard = m.heard.filter((id) => id !== land.id);
    }
  }
  if (how === "force" && story && "force" in story && story.force?.as) {
    const conflict = claims.conflicts.find((c) => c.island === land.id);
    if (conflict?.result === null) {
      conflict.result = story.force.as;
      m.settled = game.tick;
    }
  }
  if (!pending) sea.onClaim?.(game, land.id, seaTools());
  if (!sea.conflict) return;
  const islands = world.islands.filter((i) => i.region === land.region);
  const ruler = islands.find((i) => i.name === sea.conflict?.island);
  if (!ruler) return;
  if (
    islands.every((i) => (!sea.all && i === ruler) || i.id === game.home || holdingOn(game, i.id))
  ) {
    const open = claims.conflicts.some((c) => c.island === ruler.id);
    if (!open) claims.conflicts.push({ island: ruler.id, result: null });
    const { invitation } = sea.conflict;
    if (typeof invitation === "function") return invitation(game);
    if (!open) return invitation;
  }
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
export type ClaimCard = Pick<Response, "island" | "step"> & {
  card: Step;
  host: number;
  button?: Button;
};

export function firstLanding({ ship, world, claims }: Game) {
  if (claims.burned.length || !ship.anchored) return;
  return world.islands.find((i) => world.regions[i.region]?.name === UR_GAMESH && atCoast(i, ship));
}

export const compulsory = (step: Response["step"]) => step === "welcome" || step === "altar";

export const awayFromShip = (game: Game) => SEA_CLAIMS.find((s) => s.away?.(game));

/** All the asks that can be answered here, including errands for someone elsewhere. */
export function claimCards(game: Game): ClaimCard[] {
  const cards: ClaimCard[] = [];
  if (game.battle) return cards;
  const away = awayFromShip(game);
  if (away) {
    const activity = away.activities?.(game, seaTools(), undefined)[0];
    const island = activity && worldIsland(game, activity.island, away.sea);
    if (island && activity)
      return [{ island: island.id, host: island.id, step: -1, card: activity.card }];
  }
  const { claims, world } = game;
  const shore = game.ship.anchored ? world.islands.find((i) => atCoast(i, game.ship)) : undefined;
  const first = firstLanding(game);
  if (first) {
    const step = claims.altar === null ? "welcome" : "altar";
    const button = written(world, first.region)?.button;
    const card = LANDING[step];
    if (step === "altar" && button?.at === step)
      return [
        { island: first.id, host: first.id, step, button, card: { ...card, choices: [button] } },
      ];
    return [{ island: first.id, host: first.id, step, card }];
  }
  for (const land of world.islands) {
    const sea = written(world, land.region);
    if (!sea) continue;
    const island = land.id;
    const story = storyOn(world, island);
    const conflict = conflictAt(world, land);
    if (conflict && (!conflict.where || ready(game, land, conflict, 0))) {
      if (claims.conflicts.some((c) => c.island === island && c.result === null)) {
        const step =
          hasTemple(world, island) && (claims.rites === "offer" || claims.rites === "victims")
            ? claims.rites
            : "conflict";
        const duel = challengeAt(game, island);
        if (duel) {
          if (regionAt(world, game.ship).id === land.region)
            cards.unshift({
              island,
              host: island,
              step,
              card: {
                text: duel.text,
                hideButton: true,
                choices: [{ says: duel.says, act: fightChallenge }],
              },
            });
          continue;
        }
        const card: Step | undefined =
          step !== "conflict"
            ? RITES[step]
            : conflict.prepare
              ? conflict.prepare(
                  game,
                  conflict,
                  perksOf(game).map((p) => p.name),
                  shore?.name,
                  seaTools(),
                )
              : conflict;
        if (card && (!card.where || ready(game, land, card, 0))) {
          const where = card.where;
          const host =
            typeof where === "object" && "island" in where
              ? world.islands.find((i) => i.name === where.island)?.id
              : island;
          cards.unshift({ island, host: host ?? island, step, card });
        }
      }
    }
    if (!story || !("steps" in story)) continue;
    const entry = claims.problems.find((p) => p.island === island);
    const shopping = shoppingAfterForce(game, land);
    const pending = entry && unfinished(game, island);
    if (
      entry?.step === null ||
      (pending ? pending.waiting : entry?.claimed && !story.keepAsking && !shopping)
    )
      continue;
    const step = entry?.step ?? 0;
    if (sea.canOffer && !sea.canOffer(game, island, step, seaTools())) continue;
    const main =
      !pending && entry?.claimed && step === 0 && story.afterClaim
        ? story.afterClaim
        : story.steps[step];
    if (!main || "aboard" in main) continue;
    const original = [...(shopping ? [] : [main]), ...(main.elsewhere ?? [])].find(
      (c) =>
        ready(game, land, c, entry?.since ?? 0) &&
        ((pending && c === main) ||
          !c.choices.every((a) => a.give?.every((t) => claims.things.includes(t)))),
    );
    if (!original) continue;
    let card = original.instead?.(game, island, seaTools()) ?? original;
    if (pending) {
      const price = (a: Answer) => {
        const next = a.next === undefined ? undefined : story.steps[a.next];
        if (a.act || a.load || (next && !("aboard" in next))) return a;
        return { ...a, costs: { ...a.costs, coin: (a.costs?.coin ?? 0) + pending.coin } };
      };
      card = {
        ...card,
        text: [pending.text, card.text].join("\n"),
        ...(card.turns && { turns: [pending.text, ...card.turns] }),
        choices: [price(card.choices[0]), ...card.choices.slice(1).map(price)],
      };
    }
    const { where } = card;
    const host =
      typeof where === "object" && "island" in where
        ? world.islands.find((i) => i.name === where.island)?.id
        : island;
    cards.push({ island, host: host ?? island, step, card });
  }
  // One cursor per island. Optional business can continue after the claim.
  for (const sea of SEA_CLAIMS) {
    for (const { island: name, card, replace } of sea.activities?.(game, seaTools(), shore) ?? []) {
      const land = worldIsland(game, name, sea.sea);
      if (!land) continue;
      const entry = cards.find((c) => c.island === land.id);
      if (entry)
        entry.card = replace
          ? card
          : { ...entry.card, choices: [...entry.card.choices, ...card.choices] };
      else cards.push({ island: land.id, host: land.id, step: -1, card });
    }
  }
  const business = shore && written(world, shore.region)?.business;
  if (shore && business) {
    const main = cards.find((c) => c.island === shore.id);
    if (!main || typeof main.step === "number" || main.step === "conflict") {
      const card = business(game, shore.name, main?.card);
      if (card && main) main.card = card;
      else if (card) cards.push({ island: shore.id, host: shore.id, step: 0, card });
    }
  }
  // What isn't tied to an island waits until whoever is here has been heard.
  const last = ({ card: { where }, step }: ClaimCard) =>
    Number(
      typeof step === "number" && !!where && !(typeof where === "object" && "island" in where),
    );
  for (const entry of cards) {
    const land = landOf(game, entry.island);
    const sea = written(world, land.region);
    // Optional items follow the ordinary answer. Keep the index stable
    // through a saved reply, spending only when the player accepts it.
    const [firstChoice, ...extra] = entry.card.choices;
    if (extra.some((a) => a.use && !carrying(game, a.use)))
      entry.card = {
        ...entry.card,
        choices: [firstChoice, ...extra.filter((a) => !a.use || carrying(game, a.use))],
      };
    const button = sea?.button;
    const at = button?.at;
    const turns = speechTurns(entry.card.turns ?? [entry.card.text]);
    if (
      sea &&
      button &&
      !entry.card.hideButton &&
      (at === entry.step ||
        (typeof at === "object" && at.island === land.name && at.step === entry.step))
    ) {
      const m = game.seas[sea.sea];
      if (
        !m?.seen ||
        (button.untilWon && m.settled === null) ||
        // Older saves spent the single-turn button as soon as its page opened.
        (turns.length === 1 && game.memory.read?.island === land.id && !m.pressed) ||
        claims.reply?.island === land.id
      ) {
        const after = button.reply?.(game);
        entry.button = after === undefined ? button : { ...button, after };
        entry.card = { ...entry.card, choices: [...entry.card.choices, entry.button] };
      }
    }
    // Keep the same button object in both places. Its identity controls one-off effects.
    function withReply(answer: Answer): Answer {
      if (
        answer.after ||
        answer.load ||
        answer.defer === "challenge" ||
        (answer === entry.button && entry.button.result === "kills")
      )
        return answer;
      const perk =
        entry.step === "conflict" && !answer.act && !answer.defer && answer.as
          ? sea?.perks?.[answer.as]
          : undefined;
      const after = answer.log || (perk && [perk.name, perk.does].join(". "));
      if (!after) return answer;
      if (answer === entry.button) {
        entry.button = { ...entry.button, after };
        return entry.button;
      }
      return { ...answer, after };
    }
    const [head, ...rest] = entry.card.choices;
    const card: Step = { ...entry.card, choices: [withReply(head), ...rest.map(withReply)] };
    entry.card = card;
    if (
      turns.length > 1 ||
      entry.button ||
      card.pickup ||
      game.memory.facts.pastGreeting === entry.island
    )
      entry.card = { ...card, turns };
  }
  return cards.sort((a, b) => last(a) - last(b));
}

function worldIsland(game: Game, name: string | number, sea: string) {
  return typeof name === "number"
    ? landOf(game, name)
    : game.world.islands.find((i) => i.name === name && game.world.regions[i.region]?.name === sea);
}

export function readRequest(game: Game, { card, island }: ClaimCard) {
  if (!card.pickup || game.claims.things.includes(card.pickup)) return;
  const sea = written(game.world, landOf(game, island).region);
  if (sea) remember(game, sea);
  progress(game, island);
  game.claims.things.push(card.pickup);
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
  const blocked = answer.bar?.(game);
  if (blocked) return blocked;
  if (answer.load) {
    const { coin, amount, good } = answer.load;
    return game.coin < coin ? "no-coin" : roomFor(game, good) < amount ? "hold-full" : null;
  }
  if (compulsory(step)) return null;
  if (answer.act) return answer.costs ? barToChoose(game, answer) : null;
  if (typeof step !== "number" && answer.costs && !game.testing) {
    const bar = barToChoose(game, answer);
    if (bar) return bar;
  }
  if (
    answer.defer === "challenge" &&
    regionAt(game.world, game.ship).id !== landOf(game, island).region
  )
    return "not-now";
  if (typeof step !== "number")
    return holdingOn(game, island) || game.home === island ? null : barToTaking(game, island);
  if (game.home === island) return null;
  if (stillNeeds(game, answer).length) return "short";
  const story = storyOn(game.world, island);
  const next =
    story && "steps" in story && answer.next !== undefined ? story.steps[answer.next] : undefined;
  if (
    (!next || "aboard" in next) &&
    !holdingOn(game, island) &&
    !game.claims.problems.some((p) => p.island === island && p.claimed)
  ) {
    const bar = barToTaking(game, island);
    if (bar) return bar;
  }
  return game.testing ? null : barToChoose(game, answer);
}

function solved(game: Game, entry: Game["claims"]["problems"][number], answer?: Answer) {
  const { island } = entry;
  if (unfinished(game, island)) {
    const holding = holdingOn(game, island);
    if (holding?.link != null) poolStores(game, holding);
    entry.claimed = true;
    written(game.world, landOf(game, island).region)?.onClaim?.(game, island, seaTools());
  }
  for (const observer of SEA_CLAIMS) observer.onSolved?.(game, island, seaTools(), answer);
}

/** Words get a page, and so does a picture that nothing else shows. */
export function hasReply(answer: Answer | NonNullable<Speech["answers"]>[number]) {
  if ("label" in answer) return answer.reply.length > 0 || !!answer.picture;
  return !!answer.after || !!answer.pictureOnly;
}

/** The first press holds a reply. Only repeating that exact choice on Go on commits it. */
export function respond(game: Game, { island, step, choice }: Response): GameEvent[] {
  const here = claimCards(game).find((c) => c.island === island && c.step === step);
  if (!here || !Number.isInteger(choice)) return refuse("not-now");
  const { read } = game.memory;
  if (here.card.skip && !read && !game.claims.reply) return refuse("not-now");
  if (read && (read.island !== island || here.card.turns?.[read.turn + 1]))
    return refuse("not-now");

  const answer = here.card.choices[choice];
  if (!answer) return refuse("not-now");
  const { claims, world } = game;
  const land = landOf(game, island);
  const sea = written(world, land.region);
  if (!sea) return refuse("not-now");
  const bar = barToAnswer(game, island, answer, step);
  if (bar) return refuse(bar);
  game.memory.read = null;
  delete game.memory.facts.pastGreeting;
  const { reply } = claims;
  if (reply) {
    if (reply.island !== island || reply.step !== step || reply.choice !== choice)
      return refuse("engaged");
    claims.reply = null;
  } else if (hasReply(answer)) {
    claims.reply = { island, step, choice };
    return [];
  }
  const memory = remember(game, sea);
  if (here.button) {
    memory.seen = true;
    if (answer === here.button) {
      memory.pressed = true;
      const events: GameEvent[] = answer.log ? [{ type: "claim-log", text: answer.log }] : [];
      if (here.button.result === "kills") {
        loseShip(game, sea.sea);
        return [...events, { type: "sunk" }];
      }
      if (here.button.result === "refused") return events;
      if (!answer.as && step !== "altar")
        return [...events, ...(sea.onAnswer?.(game, { island, step, choice }, seaTools()) ?? [])];
    }
  }
  if (answer.use) spend(game, answer.use);
  if (answer.act) {
    if (answer.costs) {
      pay(game, answer.costs.goods ?? {});
      game.coin -= answer.costs.coin ?? 0;
    }
    return answer.act(game, island, seaTools());
  }
  if (answer.load) {
    const { coin, amount, good } = answer.load;
    game.coin -= coin;
    game.ship.hold[good] += amount;
    return [{ type: "bought", good, amount, coin }];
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
    if (answer.costs && !game.testing) {
      pay(game, answer.costs.goods ?? {});
      game.coin -= answer.costs.coin ?? 0;
    }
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
    if (answer.defer) return sea.onAnswer?.(game, { island, step, choice }, seaTools()) ?? [];
    const story = storyOn(world, island);
    if (!sea.all && story && "steps" in story && !holdingOn(game, island))
      progress(game, island).step = null;
    open.result = answer.as ?? true;
    memory.settled = game.tick;
    if (hasTemple(world, island)) standDownGatherers(game);
    const perk = sea.perks?.[String(open.result)];
    return [
      ...(sea.all || holdingOn(game, island) ? [] : takeIsland(game, island, "agreement")),
      ...(sea.onAnswer?.(game, { island, step, choice }, seaTools()) ?? []),
      ...(answer.log ? [{ type: "claim-log" as const, text: answer.log }] : []),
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
  if (entry.step === null) {
    solved(game, entry, answer);
    if (hasTemple(world, island)) rememberAnswer(game, island, step, choice);
    else memory.answers[island] = answer.remember ?? choice;
  }
  const events: GameEvent[] = answer.log ? [{ type: "claim-log", text: answer.log }] : [];
  if (answer.morning) {
    const morning = game.tick - (game.tick % ticksIn(1)) + ticksIn(1);
    while (game.tick < morning) {
      game.tick++;
      if (game.tick % SLOW_TICKS === 0) events.push(...passHoldings(game, SLOW_TICKS / ticksIn(1)));
      events.push(...passQueues(game));
    }
    events.push(...passClaims(game));
  }
  events.push(...(sea.onAnswer?.(game, { island, step, choice }, seaTools()) ?? []));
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
  for (const sea of SEA_CLAIMS) {
    if (!game.seas[sea.sea] && sea.beforeLanding !== "global") {
      if (world.regions[game.region]?.name !== sea.sea) continue;
      if (sea.beforeLanding === "remember") remember(game, sea);
      else if (sea.beforeLanding !== "unrecorded") continue;
    }
    if (sea.onTick) events.push(...sea.onTick(game, seaTools()));
  }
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
      if (!p.claimed && !holdingOn(game, p.island) && barToTaking(game, p.island)) continue;
      p.step = null;
      p.since = tick;
      solved(game, p);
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
