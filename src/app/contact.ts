import { ARCADIA, CLARA } from "../content/arcadia";
import { type Answer, CLAIM_WORDS } from "../content/claiming";
import { CONTACTS, type Contact } from "../content/contacts";
import { CLAIMING } from "../content/empire-words";
import { CLAIM, STABILITY } from "../content/holdings";
import { greetingFor, type Welcome } from "../content/reception";
import { TALE_WORDS } from "../content/tales";
import { REFUSED } from "../content/text";
import { AFTER_FIRE, UR_CONTACTS, UR_GAMESH } from "../content/ur-gamesh";
import { PEOPLE_WORDS } from "../content/ur-people";
import { COURTESY } from "../content/ur-story";
import {
  barToAnswer,
  type ClaimCard,
  claimCards,
  compulsory,
  stillNeeds,
  storyOn,
} from "../sim/claiming";
import { holdingOn, portOn } from "../sim/holdings";
import type { Game } from "../sim/state";
import { ending } from "../sim/temples";
import { heronHere, rememberedGreeting } from "../sim/ur-people";
import { atCoast, islandById } from "../sim/world";
import { purse } from "./tales";
import { listed } from "./words";

/** A visit without a market or a settlement. No stores or harbour services come with it. */
export function visitHere(game: Game) {
  if (!game.ship.anchored) return null;
  const island = game.world.islands.find(
    (i) => game.world.regions[i.region]?.name === UR_GAMESH && atCoast(i, game.ship),
  );
  if (!island || portOn(game, island.id) || holdingOn(game, island.id)) return null;
  const person = contactOn(game, island.id);
  return person && { island, person };
}

export function contactOn(game: Game, island: number) {
  const { name } = islandById(game.world, island);
  if (island === game.home && name === ARCADIA)
    return game.memory.guest !== null && ending(game) === "burned"
      ? { ...CLARA, opening: PEOPLE_WORDS.garden }
      : CLARA;
  const contact = CONTACTS.find((c) => c.island === name);
  const local = UR_CONTACTS.find((c) => c.island === name);
  if (local && heronHere(game, island))
    return {
      ...local,
      name: PEOPLE_WORDS.heron,
      description: PEOPLE_WORDS.prices,
      portrait: "",
      line: PEOPLE_WORDS.prices,
    };
  const result = local && ending(game);
  const burned = game.claims.burned.includes(island);
  const line =
    (local && rememberedGreeting(game, island)) ||
    (local &&
      (result
        ? local[result]
        : burned
          ? local.afterFire
          : game.claims.burned.length && COURTESY[name]
            ? [greetingFor(local.name, moodOn(game, island)).line, COURTESY[name]].join(" ")
            : undefined));
  // Everybody laughs about it once, before getting down to business.
  const opening =
    burned &&
    !result &&
    !game.claims.problems.some((p) => p.island === island && (p.step !== 0 || p.claimed))
      ? AFTER_FIRE
      : undefined;
  const person = contact && line ? { ...contact, greeting: line, line, opening } : contact;
  return person ? afterForce(game, island, person) : null;
}

function afterForce(game: Game, island: number, person: Contact) {
  if (game.claims.forced.includes(island))
    return { ...person, hurt: storyOn(game.world, island)?.hurt ?? (true as const) };
  return person;
}

/** A speaker may be far from home. In particular the heron at Qarit isn't the guest at Clara's. */
export function faceForSpeaker(game: Game, speaker: string) {
  if (speaker === CLARA.name || speaker === PEOPLE_WORDS.step)
    return { person: CLARA, mood: "neutral" as const };
  const contact = CONTACTS.find((c) => c.name === speaker);
  if (!contact) return null;
  const island = game.world.islands.find((i) => i.name === contact.island);
  if (!island) throw Error(`Missing island for ${speaker}`);
  return { person: afterForce(game, island.id, contact), mood: reception(game, island.id) };
}

export function moodOn(game: Game, island: number): Welcome {
  if (island === game.home) return "warm";
  if (heronHere(game, island)) return "neutral";
  return reception(game, island);
}

function reception(game: Game, island: number): Welcome {
  if (game.memory.won.includes(island)) return "neutral";
  if (game.claims.forced.includes(island)) return "wary";
  const market = portOn(game, island);
  if (market)
    return market.goodwill < 0 ? "wary" : market.goodwill >= CLAIM.goodwill ? "warm" : "neutral";
  const local = holdingOn(game, island);
  if (!local) return "neutral";
  return local.stability < STABILITY.falls.grumbling
    ? "wary"
    : local.stability >= STABILITY.start.outpost
      ? "warm"
      : "neutral";
}

export const askAshore = (game: Game) =>
  game.ship.anchored &&
  claimCards(game).some(
    (c) =>
      (typeof c.step === "number" || compulsory(c.step)) &&
      (atCoast(islandById(game.world, c.island), game.ship) ||
        (typeof c.card.where === "object" && "island" in c.card.where)),
  );

export function answersFor(game: Game, { card, island, step }: ClaimCard) {
  const answers = card.choices.map((answer: Answer, choice) => {
    const { costs, says } = answer;
    const missing = stillNeeds(game, answer);
    const bar = barToAnswer(game, island, answer, step);
    const price = costs ? TALE_WORDS.costs(purse(costs.goods, costs.coin)) : "";
    const why = missing.length ? CLAIM_WORDS.needs(listed(missing)) : bar ? REFUSED[bar] : "";
    return {
      name: says,
      says: [price, why].filter(Boolean).join(" "),
      can: !bar,
      command: { type: "respond" as const, island, step, choice },
    };
  });
  if (compulsory(step)) return answers;
  return [...answers, { name: CLAIMING.leave, says: "", can: true, command: null }];
}
