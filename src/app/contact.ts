import { ARCADIA, CLARA } from "../content/arcadia";
import { BLOCKADE } from "../content/breaking-in";
import { type Answer, CLAIM_WORDS, SEA_CLAIMS } from "../content/claiming";
import { CONTACTS, type Contact } from "../content/contacts";
import { CLAIMING } from "../content/empire-words";
import { CLAIM, STABILITY } from "../content/holdings";
import { greetingFor, type Welcome } from "../content/reception";
import { beforeAsylum, committee, PILE } from "../content/seas/afterglow";
import { SEA as ASYLUM, attendants, empty, inside, turned } from "../content/seas/asylum-words";
import { SEA as FINDERS } from "../content/seas/finders-words";
import { porchFaces, purl, standingPurl } from "../content/seas/fixing-to-words";
import { skepticLabels } from "../content/seas/greenwood";
import { passer } from "../content/seas/inherent-vice-words";
import { admiral, emptyIce, TOWN, lines as townLines } from "../content/seas/mai-tai-words";
import { visitors } from "../content/seas/much-obliged-words";
import { callers, countess, painter, valet } from "../content/seas/over-my-dead-body-words";
import { SEA as PLEASURE, pleasureFace, TENDER } from "../content/seas/pleasure-words";
import { EDEN, SEA } from "../content/seas/reasonable";
import { quay, UNITED } from "../content/seas/the-united-words";
import { TALE_WORDS } from "../content/tales";
import { REFUSED } from "../content/text";
import { AFTER_FIRE, UR_CONTACTS } from "../content/ur-gamesh";
import { PEOPLE_WORDS } from "../content/ur-people";
import { COURTESY } from "../content/ur-story";
import {
  awayFromShip,
  barToAnswer,
  type ClaimCard,
  claimCards,
  compulsory,
  stillNeeds,
  storyOn,
} from "../sim/claiming";
import { holdingOn, portOn } from "../sim/holdings";
import { isShut } from "../sim/port";
import { localMemory, perksOf, resultOf, written } from "../sim/sea-memory";
import { visitTalk } from "../sim/sea-talk";
import { wariness } from "../sim/seas/afterglow";
import { submerged } from "../sim/seas/breathes-out";
import { inscription } from "../sim/seas/free-frunkle";
import { gone, membership } from "../sim/seas/guests";
import { friendly, local as townLine } from "../sim/seas/mai-tai-town";
import { report } from "../sim/seas/not-amused";
import { localLine, sulking } from "../sim/seas/reasonable";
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
    (i) =>
      i.id !== game.home &&
      atCoast(i, game.ship) &&
      written(game.world, i.region)?.contacts?.some((c) => c.island === i.name),
  );
  if (!island || holdingOn(game, island.id)) return null;
  if (
    portOn(game, island.id) &&
    !(written(game.world, island.region)?.visitWhenShut && isShut(game, island.id))
  )
    return null;
  const person = contactOn(game, island.id);
  return person && { island, person };
}

export function strangerGreeting(game: Game, island: number) {
  if (game.seas[SEA]?.facts.inscription !== "mine" || !game.player) return;
  const land = islandById(game.world, island);
  if (game.world.regions[land.region]?.name !== SEA) return EDEN.greeting(game.player);
}

export function topicsOn(game: Game, island: number, name: string) {
  const land = islandById(game.world, island);
  const topics = written(game.world, land.region)?.memories?.[name]?.topics ?? {};
  if (localMemory(game, island)?.replacement) return {};
  if (land.name !== PILE || !game.seas["The Asylum"]?.facts.house) return topics;
  return Object.fromEntries(
    Object.entries(topics).filter(([key]) => !Object.hasOwn(beforeAsylum, key)),
  );
}

export function contactOn(game: Game, island: number) {
  const { name, region } = islandById(game.world, island);
  const localWords = localLine(
    game,
    name,
    island === game.home ? CLARA.name : (CONTACTS.find((c) => c.island === name)?.name ?? ""),
  );
  const news = report(game, island);
  const absence =
    game.seas[TOWN]?.facts.forest &&
    (island === game.home || holdingOn(game, island)) &&
    game.world.regions[region]?.name !== TOWN &&
    townLines.absence;
  if (island === game.home && name === ARCADIA)
    return game.memory.guest !== null && ending(game) === "burned"
      ? {
          ...CLARA,
          ...localWords,
          opening: [news, absence, PEOPLE_WORDS.garden].filter(Boolean).join("\n"),
        }
      : {
          ...CLARA,
          ...localWords,
          ...((absence || news) && {
            opening: [news, absence, localWords?.opening].filter(Boolean).join("\n"),
          }),
        };
  const info = localMemory(game, island);
  if (info?.replacement)
    return info.contact.name === emptyIce.name ? { ...info.contact, ...emptyIce } : info.contact;
  const contact = info?.contact ?? CONTACTS.find((c) => c.island === name);
  const local = UR_CONTACTS.find((c) => c.island === name);
  if (local && heronHere(game, island))
    return {
      opening: news,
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
  const sea = written(game.world, region);
  const history = info?.history;
  const m = info?.m;
  const verdict = sea && history?.greetings?.[String(resultOf(game, sea))];
  const remembered =
    contact && m?.won.includes(island)
      ? (verdict ?? contact.greeting)
      : game.claims.forced.includes(island) && m?.heard.includes(island)
        ? (history?.grudge ?? history?.force?.[0])
        : verdict;
  if (!contact) return null;
  const intro =
    [strangerGreeting(game, island), opening, contact.opening, localWords?.opening]
      .filter(Boolean)
      .join("\n") || undefined;
  const perks = perksOf(game).map((p) => p.name);
  const label = perks.includes("Skeptic") && skepticLabels[contact.name];
  const visit = sea?.welcome?.(
    game,
    { ...contact, opening: intro, ...(remembered && { line: remembered }) },
    perks,
    island,
  );
  const scenery = visit?.opening ?? intro;
  const member = membership(game, name);
  const person = {
    ...contact,
    ...(line ? { greeting: line, line } : remembered ? { line: remembered } : {}),
    ...visit,
    ...(label && { description: label }),
    ...localWords,
    ...(sea?.sea === TOWN && townLine(game, name)),
    ...(member && { membership: member.mark }),
    ...(member?.sons && !verdict && { line: "" }),
    opening:
      [
        news,
        member?.scene,
        scenery,
        inscription(game, name, scenery),
        label,
        absence,
        game.inner.broken.includes(region) && BLOCKADE.remembered,
      ]
        .filter(Boolean)
        .join("\n") || undefined,
  };
  return afterForce(game, island, person);
}

function afterForce(game: Game, island: number, person: Contact) {
  // Ottoline's overturned chair already shows what happened.
  if (person.name === countess.name) return person;
  if (game.claims.forced.includes(island)) {
    // Only Twinge wears a sling after Tender falls.
    if (person.island === TENDER) return person;
    if (person.name === purl) return { ...person, ...standingPurl };
    const story = storyOn(game.world, island);
    const mark = written(game.world, islandById(game.world, island).region)?.peaceful
      ? (story && "steps" in story && story.mark) || "sleeve"
      : undefined;
    return { ...person, hurt: story?.hurt ?? (true as const), ...(mark ? { mark } : {}) };
  }
  return person;
}

const otherSpeakers = [attendants, inside, valet, painter, callers, ...visitors];

/** A speaker may be far from home. In particular the heron at Qarit isn't the guest at Clara's. */
export function faceForSpeaker(game: Game, speaker: string) {
  const visitor = [admiral, committee, passer].find((p) => p.name === speaker);
  if (visitor) return { person: visitor, mood: null };
  if (speaker === emptyIce.name && gone(game, "guest")) return { person: emptyIce, mood: null };
  if (speaker === CLARA.name || speaker === PEOPLE_WORDS.step)
    return { person: CLARA, mood: "neutral" as const };
  const contact = CONTACTS.find((c) => c.name === speaker);
  if (!contact) {
    const ward = game.seas[ASYLUM];
    if (speaker === empty.name && ward?.pressed && game.memory.active?.scene !== "aboard")
      return { person: ward.facts.keys ? turned : empty, mood: null };
    const other =
      otherSpeakers.find((p) => p.name === speaker) ??
      (game.world.regions[game.region]?.name === UNITED && quay.find((p) => p.name === speaker));
    if (other) return { person: other, mood: null };
    const person =
      porchFaces.find((face) => face.name === speaker) ??
      pleasureFace(speaker, !!game.seas[PLEASURE]?.facts.hurt);
    return person ? { person, mood: "neutral" as const } : null;
  }
  const island = game.world.islands.find((i) => i.name === contact.island);
  if (!island) throw Error(`Missing island for ${speaker}`);
  const person =
    speaker === countess.name || game.world.regions[island.region]?.name === FINDERS
      ? contactOn(game, island.id)
      : afterForce(game, island.id, { ...contact, ...submerged(game, speaker) });
  return person && { person, mood: reception(game, island.id) };
}

export function moodOn(game: Game, island: number): Welcome {
  const land = islandById(game.world, island);
  if (SEA_CLAIMS.some((s) => s.wary?.(game, island))) return "wary";
  if (game.world.regions[land.region]?.name === SEA) {
    if (sulking(game, land.name)) return "wary";
    if (
      !game.claims.forced.includes(island) &&
      [land.name, "blank"].includes(String(game.seas[SEA]?.facts.inscription))
    )
      return "warm";
  }
  if (island === game.home) return "warm";
  if (heronHere(game, island)) return "neutral";
  return reception(game, island);
}

function reception(game: Game, island: number): Welcome {
  if (localMemory(game, island)?.m?.won.includes(island)) return "neutral";
  if (game.claims.forced.includes(island)) return "wary";
  if (friendly(game, islandById(game.world, island).region) && !holdingOn(game, island))
    return "warm";
  const market = portOn(game, island);
  if (market) {
    const goodwill = market.goodwill - wariness(game, islandById(game.world, island).region);
    return goodwill < 0 ? "wary" : goodwill >= CLAIM.goodwill ? "warm" : "neutral";
  }
  const local = holdingOn(game, island);
  if (!local) return "neutral";
  return local.stability < STABILITY.falls.grumbling
    ? "wary"
    : local.stability >= STABILITY.start.outpost
      ? "warm"
      : "neutral";
}

export { welcomeBeforeClaim } from "../sim/sea-talk";

export const askAshore = (game: Game) =>
  !awayFromShip(game) &&
  game.ship.anchored &&
  visitTalk(game)?.kind !== "visit" &&
  claimCards(game).some(
    (c) =>
      !written(game.world, islandById(game.world, c.island).region)?.localTerms &&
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
      can: !bar && !missing.length,
      command: { type: "respond" as const, island, step, choice },
    };
  });
  if (compulsory(step) || card.locked) return answers;
  return [...answers, { name: CLAIMING.leave, says: "", can: true, command: null }];
}
