import { SEA_CLAIMS, type SeaClaims, type Speech } from "../content/claiming";
import { CONTACTS } from "../content/contacts";
import { UR_GAMESH } from "../content/ur-gamesh";
import { PEOPLE_TIME, PEOPLE_WORDS as W } from "../content/ur-people";
import { isWithin, watersOf } from "./depths";
import { pay } from "./port";
import { landOf } from "./regions";
import { challenge } from "./sea-battle";
import { remember, resultOf, seaMemory, written } from "./sea-memory";
import { type Game, ticksIn } from "./state";
import { barToChoose } from "./tales";
import { atCoast } from "./world";

export type SeaScene = "aboard" | "ashore" | "amends" | "visit" | "message";
type Kind = "why" | "letter" | "reply" | "first" | "force" | "bought" | "second" | "amends";
interface Talk {
  sea: SeaClaims;
  speaker: string;
  kind: Kind | "visit" | "landing" | "message";
  speech: Speech;
  island?: number;
}
export function mail(g: Game, sea: SeaClaims, kind: "why" | "letter" | "reply"): Talk | undefined {
  const set = sea.people?.[String(resultOf(g, sea))];
  const m = seaMemory(g, sea.sea);
  if (!set || !m) return;
  const source = kind === "reply" ? { lines: set.replies[m.letter ?? -1] ?? [] } : set[kind];
  const speaker = source.speaker ?? (kind === "why" ? W.cook : W.clara);
  const lines = source.lines.map((l) => l.replace("[character name]", () => g.player ?? W.captain));
  return { sea, kind, speaker, speech: { ...source, lines } };
}
function away(g: Game, name: string) {
  const region = g.world.regions.find((r) => r.name === name);
  const shelf = region && watersOf(g.world).shelves[region.id];
  return !!shelf && !isWithin(shelf, g.ship.x, g.ship.y);
}
export function noteDeparture(g: Game) {
  for (const sea of SEA_CLAIMS) {
    const m = seaMemory(g, sea.sea);
    if (sea.sea !== UR_GAMESH && m?.settled != null && !m.left && away(g, sea.sea)) m.left = true;
  }
}
export function aboard(g: Game) {
  for (const sea of SEA_CLAIMS) {
    const m = seaMemory(g, sea.sea);
    if (!sea.people || sea.sea === UR_GAMESH || !m || m.replied || m.settled === null) continue;
    const kind =
      m.reason === null
        ? "why"
        : m.letter === null
          ? m.left || away(g, sea.sea)
            ? "letter"
            : null
          : g.tick - (m.sent ?? g.tick) >= ticksIn(PEOPLE_TIME.replyDays) ||
              !away(g, g.world.regions[landOf(g, g.home).region]?.name ?? "")
            ? "reply"
            : null;
    if (kind) {
      const talk = mail(g, sea, kind);
      if (talk) return talk;
    }
  }
}
export function localMemory(g: Game, id: number) {
  const land = landOf(g, id),
    sea = written(g.world, land.region);
  const contact = CONTACTS.find((c) => c.island === land.name);
  if (!sea || !contact) return;
  return { sea, contact, history: sea.memories?.[contact.name], m: seaMemory(g, sea.sea) };
}
function ashore(g: Game, offer: boolean): Talk | undefined {
  const land = g.ship.anchored && g.world.islands.find((i) => atCoast(i, g.ship));
  if (!land) return;
  const island = land.id;
  const sea = written(g.world, land.region);
  if (!sea || sea.sea === UR_GAMESH) return;
  const m = seaMemory(g, sea.sea);
  if (!offer && sea.first && !m?.arrived)
    return {
      sea,
      island,
      speaker: sea.first.speaker ?? W.captain,
      speech: sea.first,
      kind: "first",
    };
  const landing = !offer && sea.landing?.(g, island);
  if (landing)
    return { sea, island, kind: "landing", speaker: landing.speaker ?? W.captain, speech: landing };
  const local = localMemory(g, island);
  if (!m || !local?.history) return;
  const { contact, history } = local;
  const base = { sea, island, speaker: contact.name };
  const forced = g.claims.forced.includes(island) && !m.won.includes(island);
  if (offer) {
    if (
      forced &&
      history.amends &&
      (!history.force || m.heard.includes(island)) &&
      !barToChoose(g, history.amends)
    )
      return { ...base, kind: "amends", speech: history.amends };
    return;
  }
  if (!m.heard.includes(island)) {
    if (forced && history.force)
      return { ...base, kind: "force", speech: { lines: history.force } };
    if (m.bought.includes(island) && history.bought)
      return { ...base, kind: "bought", speech: { lines: [history.bought] } };
  }
  const end = resultOf(g, sea);
  const second = end && history.second?.[String(end)];
  if (
    !forced &&
    second &&
    !m.second.includes(island) &&
    g.claims.conflicts.some((c) => c.result && landOf(g, c.island).region !== land.region)
  ) {
    const answer = m.answers[island];
    const recall = answer === undefined ? undefined : history.answers?.[answer];
    return {
      ...base,
      kind: "second",
      speech: recall ? { ...second, lines: [...second.lines, recall] } : second,
    };
  }
}
export function specialMessage(g: Game): Talk | undefined {
  for (const sea of SEA_CLAIMS) {
    const speech = sea.message?.(g);
    if (speech) return { sea, kind: "message", speaker: speech.speaker ?? W.captain, speech };
  }
}
export function visitTalk(g: Game) {
  const land = g.ship.anchored && g.world.islands.find((i) => atCoast(i, g.ship));
  if (!land) return;
  const sea = written(g.world, land.region);
  const speech = sea?.visit?.(g, land.id);
  if (sea && speech)
    return {
      sea,
      kind: "visit" as const,
      island: land.id,
      speaker: speech.speaker ?? W.captain,
      speech,
    };
}
export function talkFor(g: Game, scene: SeaScene): Talk | undefined {
  if (scene === "visit") return visitTalk(g);
  if (scene === "message") return specialMessage(g);
  return scene === "aboard" ? aboard(g) : ashore(g, scene === "amends");
}
export function amendsLabel(g: Game) {
  const talk = ashore(g, true);
  if (talk) return talk.sea.memories?.[talk.speaker]?.amends?.label;
}
export function finishTalk(g: Game, scene: SeaScene, choice: number | null) {
  const talk = talkFor(g, scene);
  if (!talk) throw Error("missing conversation");
  const { sea, kind, island, speaker } = talk;
  const m = remember(g, sea);
  switch (kind) {
    case "message":
      return sea.replyToMessage?.(g, choice, challenge);
    case "landing":
    case "visit":
      break;
    case "why":
      m.reason = choice;
      break;
    case "letter":
      m.letter = choice;
      m.sent = g.tick;
      break;
    case "reply":
      m.replied = true;
      break;
    case "first":
      m.arrived = true;
      break;
    default: {
      if (island === undefined) throw Error("missing island");
      if (kind === "amends") {
        const cost = sea.memories?.[speaker]?.amends?.costs;
        pay(g, cost?.goods ?? {});
        g.coin -= cost?.coin ?? 0;
        if (!m.heard.includes(island)) m.heard.push(island);
        m.won.push(island);
      } else if (kind === "second") m.second.push(island);
      else m.heard.push(island);
    }
  }
  sea.onTalk?.(g, kind, island, choice);
}
