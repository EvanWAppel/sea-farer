import { ARCADIA, CLARA } from "../content/arcadia";
import { type Answer, CLAIM_WORDS } from "../content/claiming";
import { CONTACTS } from "../content/contacts";
import { CLAIMING } from "../content/empire-words";
import { CLAIM, STABILITY } from "../content/holdings";
import type { Welcome } from "../content/reception";
import { TALE_WORDS } from "../content/tales";
import { REFUSED } from "../content/text";
import { barToAnswer, type ClaimCard, claimCards, storyOn } from "../sim/claiming";
import { holdingOn, portOn } from "../sim/holdings";
import type { Game } from "../sim/state";
import { atCoast, islandById } from "../sim/world";
import { purse } from "./tales";
import { listed } from "./words";

export function contactOn(game: Game, island: number) {
  const { name } = islandById(game.world, island);
  if (island === game.home && name === ARCADIA) return CLARA;
  const person = CONTACTS.find((c) => c.island === name);
  if (person && game.claims.forced.includes(island))
    return { ...person, hurt: storyOn(game.world, island)?.hurt ?? (true as const) };
  return person ?? null;
}

export function moodOn(game: Game, island: number): Welcome {
  if (island === game.home) return "warm";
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
      c.step !== "conflict" &&
      (atCoast(islandById(game.world, c.island), game.ship) ||
        (typeof c.card.where === "object" && "island" in c.card.where)),
  );

export function answersFor(game: Game, { card, island, step }: ClaimCard) {
  const answers = card.choices.map((answer: Answer, choice) => {
    const { costs, take, says } = answer;
    const missing = take?.filter((t) => !game.claims.things.includes(t));
    const bar = step === "conflict" ? null : barToAnswer(game, island, answer);
    const price = costs ? TALE_WORDS.costs(purse(costs.goods, costs.coin)) : "";
    const why = missing?.length ? CLAIM_WORDS.needs(listed(missing)) : bar ? REFUSED[bar] : "";
    return {
      name: says,
      says: [price, why].filter(Boolean).join(" "),
      can: !bar,
      command: { type: "respond" as const, island, step, choice },
    };
  });
  return [...answers, { name: CLAIMING.leave, says: "", can: true, command: null }];
}
